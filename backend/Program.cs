using System.Net.Mail;
using Npgsql;
using backend.Data;
using backend.Endpoints;
using backend.Services;
using Microsoft.EntityFrameworkCore;
using backend.Models;
using Microsoft.AspNetCore.Identity;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container
builder.Services.AddOpenApi();
builder.Services.AddHttpClient();
builder.Services.AddScoped<PasswordHasher<User>>();
builder.Services.AddScoped<ScriptureCacheService>();

builder.Services.AddDbContext<IndwellDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("IndwellDatabase")
    )
);

builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "IndwellAuth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.ExpireTimeSpan = TimeSpan.FromDays(30);
        options.SlidingExpiration = true;
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

builder.Services.AddAuthorization();

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy
            .WithOrigins("https://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

var app = builder.Build();

// Development tools
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();
app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();

// A custom header prevents cross-origin HTML forms from changing authentication.
// Cross-origin JavaScript must pass the explicit CORS allowlist above.
app.Use(async (context, next) =>
{
    // Protect authentication and preference settings from unwanted requests
    if ((context.Request.Path.StartsWithSegments("/api/auth") ||
         context.Request.Path.StartsWithSegments("/api/reminder-preferences") ||
         context.Request.Path.StartsWithSegments("/api/quiet-hours") ||
         context.Request.Path.StartsWithSegments("/api/weekly-commitments") ||
         context.Request.Path.StartsWithSegments("/api/one-time-commitments") ||
         context.Request.Path.StartsWithSegments("/api/time-zone") ||
         context.Request.Path.StartsWithSegments("/api/verse-folders") ||
         context.Request.Path.StartsWithSegments("/api/saved-passages")) &&
        context.Request.Method != "GET" &&
        context.Request.Headers["X-Indwell-Request"] != "1")
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return;
    }

    // Prevent authentication responses from being cached
    if (context.Request.Path.StartsWithSegments("/api/auth"))
        context.Response.Headers.CacheControl = "no-store";

    await next();
});


// Authentication endpoints
app.MapGet("/api/auth/me", async (HttpContext context, IndwellDbContext db) =>
{
    if (!int.TryParse(context.User.FindFirstValue(ClaimTypes.NameIdentifier), out var id))
        return Results.Unauthorized();
    var user = await db.Users.FindAsync(id);
    if (user is null)
    {
        await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Results.Unauthorized();
    }
    return Results.Ok(Profile(user));
}).RequireAuthorization();

app.MapPost("/api/auth/register", async (
    RegisterRequest request, IndwellDbContext db,
    PasswordHasher<User> hasher, HttpContext context) =>
{
    var email = (request.Email ?? "").Trim().ToLowerInvariant();
    if (email.Length > 254 || !MailAddress.TryCreate(email, out var address) || address.Address != email)
        return Results.BadRequest(new { message = "Enter a valid email address." });
    if (string.IsNullOrWhiteSpace(request.Password) || request.Password.Length < 8 || request.Password.Length > 128)
        return Results.BadRequest(new { message = "Use a password between 8 and 128 characters." });
    if (await db.Users.AnyAsync(u => u.Email.ToLower() == email))
        return Results.Conflict(new { message = "An account with this email already exists." });
    var user = new User { Email = email, PreferredTranslation = "NIV" };
    user.PasswordHash = hasher.HashPassword(user, request.Password);
    db.Users.Add(user);
    try { await db.SaveChangesAsync(); }
    catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
    {
        return Results.Conflict(new { message = "An account with this email already exists." });
    }
    await SignIn(context, user);
    return Results.Ok(Profile(user));
});

app.MapPost("/api/auth/login", async (
    RegisterRequest request, IndwellDbContext db,
    PasswordHasher<User> hasher, HttpContext context) =>
{
    var email = (request.Email ?? "").Trim().ToLowerInvariant();
    if (string.IsNullOrEmpty(request.Password) || request.Password.Length > 128)
        return Results.Json(new { message = "Invalid email or password." }, statusCode: 401);
    var user = await db.Users.FirstOrDefaultAsync(u => u.Email.ToLower() == email);
    if (user is null)
        return Results.Json(new { message = "Invalid email or password." }, statusCode: 401);
    var result = hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
    if (result == PasswordVerificationResult.Failed)
        return Results.Json(new { message = "Invalid email or password." }, statusCode: 401);
    if (result == PasswordVerificationResult.SuccessRehashNeeded)
    {
        user.PasswordHash = hasher.HashPassword(user, request.Password);
        await db.SaveChangesAsync();
    }
    await SignIn(context, user);
    return Results.Ok(Profile(user));
});

app.MapPost("/api/auth/logout", async (HttpContext context) =>
{
    await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    return Results.NoContent();
});

// Paging endpoints
app.MapGet("/api/bible/search", async (
    string q,
    int offset,
    string? translation,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration) =>
{
    var apiKey = configuration["ApiBible:ApiKey"];

    var client = httpClientFactory.CreateClient();

    client.DefaultRequestHeaders.Add("api-key", apiKey);

    var bibleId = GetBibleId(translation ?? "NIV");

    if (bibleId is null)
        return Results.BadRequest(new { message = "Unsupported Bible translation." });

    var url =
        $"https://api.scripture.api.bible/v1/bibles/{bibleId}/search" +
        $"?query={Uri.EscapeDataString(q)}&limit=10&offset={offset}";

    var response = await client.GetAsync(url);

    var content = await response.Content.ReadAsStringAsync();

    return Results.Content(
        content,
        "application/json"
    );
});

app.MapGet("/api/bible/chapter", async (
    string chapterId,
    string? translation,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration) =>
{
    var apiKey = configuration["ApiBible:ApiKey"];

    var client = httpClientFactory.CreateClient();
    client.DefaultRequestHeaders.Add("api-key", apiKey);

    var bibleId = GetBibleId(translation ?? "NIV");

    if (bibleId is null)
        return Results.BadRequest(new { message = "Unsupported Bible translation." });

    var url =
        $"https://api.scripture.api.bible/v1/bibles/{bibleId}/chapters/{chapterId}" +
        "?content-type=html&include-notes=false&include-titles=true&include-chapter-numbers=false&include-verse-numbers=true";

    var response = await client.GetAsync(url);
    var content = await response.Content.ReadAsStringAsync();

    return Results.Content(content, "application/json");
});

app.MapPut("/api/auth/translation", async (
    TranslationRequest request,
    HttpContext context,
    IndwellDbContext db) =>
{
    if (!int.TryParse(
        context.User.FindFirstValue(ClaimTypes.NameIdentifier),
        out var userId))
        return Results.Unauthorized();

    if (string.IsNullOrWhiteSpace(request.Translation))
        return Results.BadRequest(new { message = "Invalid translation." });

    var translation = request.Translation.Trim().ToUpperInvariant();

    if (translation is not ("NIV" or "NLT" or "NASB"))
        return Results.BadRequest(new { message = "Invalid translation." });

    var user = await db.Users.FindAsync(userId);

    if (user is null)
        return Results.Unauthorized();

    user.PreferredTranslation = translation;

    await db.SaveChangesAsync();

    return Results.Ok(Profile(user));
}).RequireAuthorization();

app.MapPut("/api/auth/last-read", async (
    LastReadPassageRequest request,
    HttpContext context,
    IndwellDbContext db) =>
{
    if (!int.TryParse(
        context.User.FindFirstValue(ClaimTypes.NameIdentifier),
        out var userId))
    {
        return Results.Unauthorized();
    }

    if (string.IsNullOrWhiteSpace(request.Book) ||
        request.Chapter < 1)
    {
        return Results.BadRequest(new
        {
            message = "Invalid Bible passage."
        });
    }

    var user = await db.Users.FindAsync(userId);

    if (user is null)
        return Results.Unauthorized();

    user.LastReadBook = request.Book.Trim().ToUpperInvariant();
    user.LastReadChapter = request.Chapter;

    await db.SaveChangesAsync();

    return Results.Ok(Profile(user));
}).RequireAuthorization();

app.MapReminderEndpoints();
app.MapQuietHoursEndpoints();
app.MapWeeklyCommitmentEndpoints();
app.MapOneTimeCommitmentEndpoints();
app.MapTimeZoneEndpoints();
app.MapVerseFolderEndpoints();
app.MapSavedPassageEndpoints();
app.MapMemorizationEndpoints();
app.Run();
static object Profile(User user) => new
{
    user.Id,
    user.Email,
    user.PreferredTranslation,
    user.TimeZoneId,
    user.LastReadBook,
    user.LastReadChapter
};

static Task SignIn(HttpContext context, User user)
{
    var identity = new ClaimsIdentity(new[]
    {
        new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new Claim(ClaimTypes.Email, user.Email)
    }, CookieAuthenticationDefaults.AuthenticationScheme);
    return context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme,
        new ClaimsPrincipal(identity), new AuthenticationProperties { IsPersistent = true });
}

static string? GetBibleId(string translation)
{
    return translation.ToUpperInvariant() switch
    {
        "NIV" => "78a9f6124f344018-01",
        "NLT" => "d6e14a625393b4da-01",
        "NASB" => "a761ca71e0b3ddcf-01",
        _ => null
    };
}

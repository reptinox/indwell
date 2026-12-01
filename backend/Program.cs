using backend.Data;
using backend.Endpoints;
using backend.Services;
using Microsoft.EntityFrameworkCore;
using backend.Models;
using Microsoft.AspNetCore.Identity;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;

var builder = WebApplication.CreateBuilder(args);

// Application services and persistence
builder.Services.AddOpenApi();
builder.Services.AddHttpClient();
builder.Services.AddHttpClient<EmailService>();
builder.Services.AddScoped<PasswordHasher<User>>();
builder.Services.AddScoped<ScriptureCacheService>();
builder.Services.AddHostedService<DemoCleanupService>();

builder.Services.AddDbContext<IndwellDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("IndwellDatabase")
    )
);

// Store the shared key ring in PostgreSQL so auth cookies survive restarts.
builder.Services.AddDataProtection()
    .SetApplicationName("Indwell")
    .PersistKeysToDbContext<IndwellDbContext>();

builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "IndwellAuth";
        // Allow credentialed requests across sites over HTTPS while keeping the cookie out of JavaScript.
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.None;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.ExpireTimeSpan = TimeSpan.FromDays(30);
        options.SlidingExpiration = true;
        // Check account existence and demo expiry even when the cookie itself is still valid.
        options.Events.OnValidatePrincipal = async context =>
        {
            var userIdClaim = context.Principal?
                .FindFirstValue(ClaimTypes.NameIdentifier);

            if (!int.TryParse(userIdClaim, out var userId))
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync();
                return;
            }

            var db = context.HttpContext.RequestServices
                .GetRequiredService<IndwellDbContext>();

            var user = await db.Users
                .AsNoTracking()
                .FirstOrDefaultAsync(u => u.Id == userId);

            if (user is null ||
                (user.IsDemo &&
                user.DemoExpiresAt <= DateTime.UtcNow))
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync();
            }
        };
        // The React client handles navigation after receiving an API status code.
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


// Limit credentialed CORS requests to configured frontend origins.
var frontendOrigins = builder.Configuration
    .GetSection("Frontend:AllowedOrigins")
    .Get<string[]>() ?? [];

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy
            .WithOrigins(frontendOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

// Apply per-IP limits to selected auth endpoints and reject excess requests immediately.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode =
        StatusCodes.Status429TooManyRequests;

    options.AddPolicy("registration", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString()
                ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromHours(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.AddPolicy("resend-verification", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString()
                ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromHours(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.AddPolicy("verify-email", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString()
                ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(10),
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.AddPolicy("demo", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString()
                ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromHours(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));

    options.AddPolicy("login", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: context.Connection.RemoteIpAddress?.ToString()
                ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(10),
                QueueLimit = 0,
                AutoReplenishment = true
            }));
});

var app = builder.Build();

// HTTP pipeline
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();
app.UseCors("Frontend");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

// Require a custom header on the listed non-GET routes. HTML forms cannot send it,
// and cross-origin scripts must pass the CORS preflight.
app.Use(async (context, next) =>
{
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

// Proxy Scripture search and chapter requests so the provider key stays on the server.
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
    if (!response.IsSuccessStatusCode)
    {
        return Results.Problem(
            "Unable to retrieve Scripture right now.",
            statusCode: StatusCodes.Status502BadGateway);
    }
    var content = await response.Content.ReadAsStringAsync();
    return Results.Content(content, "application/json");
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
    if (!response.IsSuccessStatusCode)
    {
        return Results.Problem(
            "Unable to retrieve Scripture right now.",
            statusCode: StatusCodes.Status502BadGateway);
    }
    var content = await response.Content.ReadAsStringAsync();
    return Results.Content(content, "application/json");
});

// Profile preferences return the updated profile for the frontend auth context.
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

app.MapAuthEndpoints();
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

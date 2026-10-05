var builder = WebApplication.CreateBuilder(args);

// Add services to the container
builder.Services.AddOpenApi();
builder.Services.AddHttpClient();

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy
            .WithOrigins("http://localhost:5173")
            .AllowAnyHeader()
            .AllowAnyMethod();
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


// Indwell API endpoints

app.MapGet("/api/test", () =>
{
    return new
    {
        message = "Indwell backend is working!"
    };
});

app.MapGet("/api/bible/test", (IConfiguration configuration) =>
{
    var apiKey = configuration["ApiBible:ApiKey"];

    return new
    {
        apiKeyConfigured = !string.IsNullOrEmpty(apiKey)
    };
});

app.MapGet("/api/bible/search-test", async (
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration) =>
{
    var apiKey = configuration["ApiBible:ApiKey"];

    var client = httpClientFactory.CreateClient();

    client.DefaultRequestHeaders.Add("api-key", apiKey);

    var response = await client.GetAsync(
        "https://api.scripture.api.bible/v1/bibles"
    );

    var content = await response.Content.ReadAsStringAsync();

    return Results.Content(
        content,
        "application/json"
    );
});

app.MapGet("/api/bible/search", async (
    string q,
    int offset,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration) =>
{
    var apiKey = configuration["ApiBible:ApiKey"];

    var client = httpClientFactory.CreateClient();

    client.DefaultRequestHeaders.Add("api-key", apiKey);

    var bibleId = "78a9f6124f344018-01"; // NIV 2011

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
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration) =>
{
    var apiKey = configuration["ApiBible:ApiKey"];

    var client = httpClientFactory.CreateClient();
    client.DefaultRequestHeaders.Add("api-key", apiKey);

    // NIV 2011
    var bibleId = "78a9f6124f344018-01";

    var url =
        $"https://api.scripture.api.bible/v1/bibles/{bibleId}/chapters/{chapterId}" +
        "?content-type=html&include-notes=false&include-titles=true&include-chapter-numbers=false&include-verse-numbers=true";

    var response = await client.GetAsync(url);
    var content = await response.Content.ReadAsStringAsync();

    return Results.Content(content, "application/json");
});


app.Run();
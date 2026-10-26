using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text.Json;
using backend.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Npgsql;

// Uses an isolated temporary database, never the application's database tables.
var root = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "../../../../../"));
var config = new ConfigurationBuilder().AddUserSecrets<IndwellDbContext>().AddEnvironmentVariables().Build();
var connectionString = config.GetConnectionString("IndwellDatabase")
    ?? throw new Exception("Configure ConnectionStrings:IndwellDatabase in backend user secrets first.");
var database = "indwell_auth_test_" + Guid.NewGuid().ToString("N");
var adminSettings = new NpgsqlConnectionStringBuilder(connectionString) { Database = "postgres", Pooling = false };
await using var admin = new NpgsqlConnection(adminSettings.ConnectionString);
await admin.OpenAsync();
await using (var create = new NpgsqlCommand($"CREATE DATABASE \"{database}\"", admin)) await create.ExecuteNonQueryAsync();
Process? server = null;
try
{
    var settings = new NpgsqlConnectionStringBuilder(connectionString) { Database = database };
    await using (var db = new IndwellDbContext(new DbContextOptionsBuilder<IndwellDbContext>().UseNpgsql(settings.ConnectionString).Options))
        await db.Database.MigrateAsync();
    var listener = new TcpListener(IPAddress.Loopback, 0);
    listener.Start();
    var port = ((IPEndPoint)listener.LocalEndpoint).Port;
    listener.Stop();
    var url = $"https://localhost:{port}";
    var start = new ProcessStartInfo("dotnet") { WorkingDirectory = Path.Combine(root, "backend"), UseShellExecute = false,
        RedirectStandardOutput = true, RedirectStandardError = true, CreateNoWindow = true };
    start.ArgumentList.Add(Path.Combine(root, "backend/bin/Debug/net10.0/backend.dll"));
    start.Environment["ASPNETCORE_URLS"] = url;
    start.Environment["ASPNETCORE_ENVIRONMENT"] = "Development";
    start.Environment["ConnectionStrings__IndwellDatabase"] = settings.ConnectionString;
    server = Process.Start(start) ?? throw new Exception("Unable to start backend.");
    server.OutputDataReceived += (_, _) => { };
    server.ErrorDataReceived += (_, _) => { };
    server.BeginOutputReadLine();
    server.BeginErrorReadLine();
    var cookies = new CookieContainer();
    using var client = new HttpClient(new HttpClientHandler {
        CookieContainer = cookies, AllowAutoRedirect = false,
        // Local development certificate only; never used by application code.
        ServerCertificateCustomValidationCallback = HttpClientHandler.DangerousAcceptAnyServerCertificateValidator
    }) { BaseAddress = new Uri(url), Timeout = TimeSpan.FromSeconds(10) };
    for (var attempt = 0; ; attempt++)
    {
        try { await client.GetAsync("/api/auth/me"); break; }
        catch (HttpRequestException) when (attempt < 40 && !server.HasExited) { await Task.Delay(250); }
    }
    async Task<HttpResponseMessage> Post(string path, object? body = null, bool header = true)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/" + path) { Content = JsonContent.Create(body ?? new { }) };
        if (header) request.Headers.Add("X-Indwell-Request", "1");
        return await client.SendAsync(request);
    }
    void Check(bool condition, string name)
    {
        if (!condition) throw new Exception("FAILED: " + name);
        Console.WriteLine("PASS: " + name);
    }
    Check((await client.GetAsync("/api/auth/me")).StatusCode == HttpStatusCode.Unauthorized, "anonymous session returns 401 without redirect");
    Check((await Post("register", new { email = "bad", password = "short" })).StatusCode == HttpStatusCode.BadRequest, "invalid registration rejected");
    Check((await Post("register", new { email = "test@example.com", password = "short" })).StatusCode == HttpStatusCode.BadRequest, "short password rejected");
    Check((await Post("register", new { email = "test@example.com", password = "test-password-123" }, false)).StatusCode == HttpStatusCode.Forbidden, "missing CSRF header rejected");
    var register = await Post("register", new { email = " Test@Example.com ", password = "test-password-123" });
    Check(register.IsSuccessStatusCode, "registration succeeds");
    var cookie = register.Headers.GetValues("Set-Cookie").Single(value => value.StartsWith("IndwellAuth="));
    Check(cookie.Contains("httponly", StringComparison.OrdinalIgnoreCase) && cookie.Contains("secure", StringComparison.OrdinalIgnoreCase)
        && cookie.Contains("samesite=lax", StringComparison.OrdinalIgnoreCase) && cookie.Contains("expires=", StringComparison.OrdinalIgnoreCase), "cookie is secure, HttpOnly, SameSite Lax, and persistent");
    var profile = await client.GetFromJsonAsync<JsonElement>("/api/auth/me");
    var userId = profile.GetProperty("id").GetInt32();
    Check(profile.GetProperty("email").GetString() == "test@example.com", "signup signs in and normalizes email");
    Check((await Post("register", new { email = "TEST@example.com", password = "test-password-123" })).StatusCode == HttpStatusCode.Conflict, "duplicate case-insensitive registration rejected");
    Check((await Post("logout")).StatusCode == HttpStatusCode.NoContent, "logout succeeds");
    Check((await client.GetAsync("/api/auth/me")).StatusCode == HttpStatusCode.Unauthorized, "logout removes session");
    Check((await Post("login", new { email = "test@example.com", password = "wrong" })).StatusCode == HttpStatusCode.Unauthorized, "incorrect password rejected");
    Check((await Post("login", new { email = "TEST@example.com", password = "test-password-123" })).IsSuccessStatusCode, "existing account can log in");
    Check((await client.GetFromJsonAsync<JsonElement>("/api/auth/me")).GetProperty("id").GetInt32() == userId, "login restores same persistent user");
    using var freshClient = new HttpClient(new HttpClientHandler { CookieContainer = cookies,
        ServerCertificateCustomValidationCallback = HttpClientHandler.DangerousAcceptAnyServerCertificateValidator }) { BaseAddress = new Uri(url) };
    Check((await freshClient.GetAsync("/api/auth/me")).IsSuccessStatusCode, "new client with persisted cookie restores session");
    await using (var db = new IndwellDbContext(new DbContextOptionsBuilder<IndwellDbContext>().UseNpgsql(settings.ConnectionString).Options))
    {
        var user = await db.Users.SingleAsync();
        Check(user.PasswordHash != "test-password-123", "database stores a password hash");
        db.Users.Add(new backend.Models.User { Email = user.Email, PasswordHash = user.PasswordHash });
        try { await db.SaveChangesAsync(); throw new Exception("FAILED: unique email index"); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        { Console.WriteLine("PASS: database enforces unique email"); }
    }
}
finally
{
    if (server is { HasExited: false }) { server.Kill(true); await server.WaitForExitAsync(); }
    server?.Dispose();
    NpgsqlConnection.ClearAllPools();
    await using var drop = new NpgsqlCommand($"DROP DATABASE \"{database}\" WITH (FORCE)", admin);
    await drop.ExecuteNonQueryAsync();
}

using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace backend.Services;

public class EmailService(
    HttpClient httpClient,
    IConfiguration configuration)
{
    public async Task SendVerificationEmail(
        string email,
        string token)
    {
        var apiKey = configuration["Resend:ApiKey"]
            ?? throw new InvalidOperationException(
                "Resend API key is missing.");

        var frontendUrl = configuration["FrontendUrl"]
            ?? "https://localhost:5173";

        // The email opens the frontend, which submits the token to the verification endpoint.
        var verificationUrl =
            $"{frontendUrl.TrimEnd('/')}/verify-email?token={Uri.EscapeDataString(token)}";

        using var request = new HttpRequestMessage(
            HttpMethod.Post,
            "https://api.resend.com/emails");

        request.Headers.Authorization =
            new AuthenticationHeaderValue("Bearer", apiKey);

        request.Content = JsonContent.Create(new
        {
            from = "Indwell <verify@indwellmemory.com>",
            to = new[] { email },
            subject = "Verify your Indwell email",
            text = $"""
                Welcome to Indwell!

                Verify your email by opening this link:

                {verificationUrl}

                This link expires in 24 hours.

                If you didn't sign up for Indwell, you can ignore this email.
                """
        });

        using var response = await httpClient.SendAsync(request);
        response.EnsureSuccessStatusCode();
    }
}
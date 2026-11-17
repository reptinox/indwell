namespace backend.Models;

public class PendingRegistration
{
    public int Id { get; set; }

    public string Email { get; set; } = "";

    public string PasswordHash { get; set; } = "";

    public DateTime LastEmailSentAt { get; set; }

    public List<EmailVerificationToken> Tokens { get; set; } = new();
}
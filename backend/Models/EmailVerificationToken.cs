
namespace backend.Models;

public class EmailVerificationToken
{
    public int Id { get; set; }
    public int PendingRegistrationId { get; set; }
    public PendingRegistration PendingRegistration { get; set; } = null!;
    public string TokenHash { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
}

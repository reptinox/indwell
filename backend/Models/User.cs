namespace backend.Models;

public class User
{
    public int Id { get; set; }

    public string Email { get; set; } = "";

    public string PasswordHash { get; set; } = "";

    public string PreferredTranslation { get; set; } = "NIV";

    public string? LastReadBook { get; set; }

    public int? LastReadChapter { get; set; }

    public string? TimeZoneId { get; set; }

    public bool IsDemo { get; set; } = false;

    public DateTime? DemoExpiresAt { get; set; }
}
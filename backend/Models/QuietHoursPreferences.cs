namespace Indwell.Models;

public class QuietHoursPreferences
{
    public int Id { get; set; }

    public int UserId { get; set; }

    // Times stored in 24-hour HH:mm format.
    public string StartTime { get; set; } = "22:00";

    public string EndTime { get; set; } = "07:00";
}

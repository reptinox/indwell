using System.ComponentModel.DataAnnotations;

namespace Indwell.Models;

public class WeeklyCommitment
{
    public int Id { get; set; }
    public int UserId { get; set; }

    [MaxLength(100)]
    public string Name { get; set; } = "";

    // Selected weekdays, stored as JSON.
    // Example: [1,3,5] = Monday, Wednesday, Friday.
    public string DaysOfWeekJson { get; set; } = "[]";

    // Times stored in 24-hour HH:mm format.
    public string StartTime { get; set; } = "09:00";
    public string EndTime { get; set; } = "10:00";
}
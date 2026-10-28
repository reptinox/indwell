
using System.ComponentModel.DataAnnotations;

namespace Indwell.Models;

public class ReminderPreferences
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public bool Enabled { get; set; } = false;

    [MaxLength(20)]
    public string Mode { get; set; } = "specific";

    // JSON array of time strings, such as ["08:00","19:00"].
    public string SpecificTimesJson { get; set; } = "[\"08:00\"]";

    public int RemindersPerDay { get; set; } = 2;
}

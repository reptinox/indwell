
using System.ComponentModel.DataAnnotations;

namespace Indwell.Models;

public class OneTimeCommitment
{
    public int Id { get; set; }
    public int UserId { get; set; }

    [MaxLength(100)]
    public string Name { get; set; } = "";

    // The specific date of this commitment.
    public DateOnly Date { get; set; }

    // Times stored in 24-hour HH:mm format.
    public string StartTime { get; set; } = "09:00";
    public string EndTime { get; set; } = "10:00";

    public string TimeZoneId { get; set; } = "UTC";
}

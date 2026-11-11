namespace Indwell.Models;

public class MemorizationProgress
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public int SavedPassageId { get; set; }

    public string Status { get; set; } = "learning";

    public int SuccessfulDays { get; set; } = 0;

    public DateTime? LastSuccessfulTestAt { get; set; }

    public DateTime? NextReviewAt { get; set; }

    public int ReviewStage { get; set; } = 0;

    public bool NeedsRefreshing { get; set; } = false;
}

using System.Security.Claims;
using backend.Data;
using Indwell.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Endpoints;

public static class MemorizationEndpoints
{
    // Days between reviews after mastery, capped at the final interval.
    private static readonly int[] ReviewIntervals = { 3, 7, 14, 30, 60 };
    public static void MapMemorizationEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/memorization")
            .RequireAuthorization();

        // Get all memorization progress for the signed-in user.
        group.MapGet("", async (
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var progress = await db.MemorizationProgresses
                .AsNoTracking()
                .Where(p => p.UserId == userId.Value)
                .OrderBy(p => p.Id)
                .ToListAsync();

            return Results.Ok(progress);
        });

        // Get progress for a specific saved passage.
        group.MapGet("{passageId:int}", async (
            int passageId,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var progress = await db.MemorizationProgresses
                .AsNoTracking()
                .FirstOrDefaultAsync(p =>
                    p.UserId == userId.Value &&
                    p.SavedPassageId == passageId);

            return progress is null
                ? Results.NotFound()
                : Results.Ok(progress);
        });

        // Start memorizing a saved passage.
        group.MapPost("{passageId:int}/start", async (
            int passageId,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            // Only allow memorization of passages owned by this user.
            var passageExists = await db.SavedPassages
                .AnyAsync(p =>
                    p.Id == passageId &&
                    p.UserId == userId.Value);

            if (!passageExists)
                return Results.NotFound();

            // Keep existing progress if memorization has already started.
            var existing = await db.MemorizationProgresses
                .FirstOrDefaultAsync(p =>
                    p.UserId == userId.Value &&
                    p.SavedPassageId == passageId);

            if (existing is not null)
                return Results.Ok(existing);

            var progress = new MemorizationProgress
            {
                UserId = userId.Value,
                SavedPassageId = passageId,
                Status = "learning",
                SuccessfulDays = 0,
                ReviewStage = 0,
                NeedsRefreshing = false
            };

            db.MemorizationProgresses.Add(progress);
            await db.SaveChangesAsync();

            return Results.Created(
                $"/api/memorization/{passageId}",
                progress);
        });

        // Save a completed memorization test.
        group.MapPost("{passageId:int}/test", async (
            int passageId,
            TestResultRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            if (request.TotalWords <= 0 ||
                request.CorrectWords < 0 ||
                request.CorrectWords > request.TotalWords)
            {
                return Results.BadRequest("Invalid test result.");
            }

            var passageExists = await db.SavedPassages.AnyAsync(p =>
                p.Id == passageId && p.UserId == userId.Value);

            if (!passageExists)
                return Results.NotFound();

            var progress = await db.MemorizationProgresses
                .FirstOrDefaultAsync(p =>
                    p.UserId == userId.Value &&
                    p.SavedPassageId == passageId);

            if (progress is null)
                return Results.NotFound("Start memorizing this passage first.");

            var account = await db.Users
                .AsNoTracking()
                .FirstAsync(u => u.Id == userId.Value);

            TimeZoneInfo timeZone;

            try
            {
                timeZone = TimeZoneInfo.FindSystemTimeZoneById(
                    account.TimeZoneId ?? "UTC");
            }
            catch (TimeZoneNotFoundException)
            {
                timeZone = TimeZoneInfo.Utc;
            }
            catch (InvalidTimeZoneException)
            {
                timeZone = TimeZoneInfo.Utc;
            }

            var now = DateTime.UtcNow;

            // Use the account's calendar day for mastery credit and UTC for review deadlines.
            var today = DateOnly.FromDateTime(
                TimeZoneInfo.ConvertTimeFromUtc(now, timeZone));

            DateOnly? lastSuccessfulDate =
                progress.LastSuccessfulTestAt is null
                    ? null
                    : DateOnly.FromDateTime(
                        TimeZoneInfo.ConvertTimeFromUtc(
                            DateTime.SpecifyKind(
                                progress.LastSuccessfulTestAt.Value,
                                DateTimeKind.Utc),
                            timeZone));

            // The browser scores the words. Apply the pass threshold to the rounded percentage.
            var accuracy = Math.Round(
                (double)request.CorrectWords / request.TotalWords * 100,
                2);

            var passed = accuracy >= 90;

            if (progress.Status != "mastered")
            {
                // Mastery requires passing tests on five distinct local dates.
                if (passed &&
                    (lastSuccessfulDate is null ||
                    today > lastSuccessfulDate.Value))
                {
                    progress.SuccessfulDays++;
                    progress.LastSuccessfulTestAt = now;
                }

                progress.Status = progress.SuccessfulDays switch
                {
                    >= 5 => "mastered",
                    >= 1 => "practicing",
                    _ => "learning"
                };

                // Schedule the first review when mastery is reached.
                if (progress.Status == "mastered")
                {
                    progress.ReviewStage = 0;
                    progress.NextReviewAt = now.AddDays(ReviewIntervals[0]);
                    progress.NeedsRefreshing = false;
                }
            }
            else
            {
                // A mastered passage only advances when its review is due.
                var reviewDue = progress.NeedsRefreshing ||
                    (progress.NextReviewAt.HasValue &&
                    progress.NextReviewAt.Value <= now);

                if (reviewDue)
                {
                    if (passed)
                    {
                        // Advance to the next review interval.
                        progress.ReviewStage = Math.Min(
                            progress.ReviewStage + 1,
                            ReviewIntervals.Length - 1);

                        progress.NextReviewAt =
                            now.AddDays(ReviewIntervals[progress.ReviewStage]);

                        progress.NeedsRefreshing = false;
                    }
                    else
                    {
                        // Keep the passage due for review.
                        progress.NeedsRefreshing = true;
                    }
                }
            }


            await db.SaveChangesAsync();

            return Results.Ok(new
            {
                accuracy,
                passed,
                progress.Status,
                progress.SuccessfulDays,
                progress.NextReviewAt
            });
        });
    }

    private static int? GetUserId(ClaimsPrincipal user)
    {
        var claim = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(claim, out var id) ? id : null;
    }

    public record TestResultRequest(int CorrectWords, int TotalWords);
}

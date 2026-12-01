
using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using backend.Data;
using Indwell.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Endpoints;

public static class WeeklyCommitmentEndpoints
{
    public static void MapWeeklyCommitmentEndpoints(
        this WebApplication app)
    {
        var group = app.MapGroup("/api/weekly-commitments")
            .RequireAuthorization();

        // Get all weekly commitments for the signed-in user.
        group.MapGet("", async (
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var commitments = await db.WeeklyCommitments
                .AsNoTracking()
                .Where(c => c.UserId == userId.Value)
                .OrderBy(c => c.StartTime)
                .ToListAsync();

            return Results.Ok(commitments.Select(ToResponse));
        });

        // Create a new weekly commitment.
        group.MapPost("", async (
            WeeklyCommitmentRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            if (!IsValid(request))
                return Results.BadRequest(
                    new { message = "Invalid weekly commitment." });

            if (!await db.Users.AnyAsync(u => u.Id == userId.Value))
                return Results.Unauthorized();

            var commitment = new WeeklyCommitment
            {
                UserId = userId.Value,
                Name = request.Name.Trim(),
                DaysOfWeekJson = JsonSerializer.Serialize(
                    request.DaysOfWeek.Distinct().Order().ToArray()),
                StartTime = request.StartTime,
                EndTime = request.EndTime
            };

            db.WeeklyCommitments.Add(commitment);
            await db.SaveChangesAsync();

            return Results.Created(
                $"/api/weekly-commitments/{commitment.Id}",
                ToResponse(commitment));
        });

        // Update one of the signed-in user's commitments.
        group.MapPut("{id:int}", async (
            int id,
            WeeklyCommitmentRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            if (!IsValid(request))
                return Results.BadRequest(
                    new { message = "Invalid weekly commitment." });

            var commitment = await db.WeeklyCommitments
                .FirstOrDefaultAsync(c =>
                    c.Id == id && c.UserId == userId.Value);

            if (commitment is null) return Results.NotFound();

            commitment.Name = request.Name.Trim();
            commitment.DaysOfWeekJson = JsonSerializer.Serialize(
                request.DaysOfWeek.Distinct().Order().ToArray());
            commitment.StartTime = request.StartTime;
            commitment.EndTime = request.EndTime;

            await db.SaveChangesAsync();

            return Results.Ok(ToResponse(commitment));
        });

        // Delete one of the signed-in user's commitments.
        group.MapDelete("{id:int}", async (
            int id,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var commitment = await db.WeeklyCommitments
                .FirstOrDefaultAsync(c =>
                    c.Id == id && c.UserId == userId.Value);

            if (commitment is null) return Results.NotFound();

            db.WeeklyCommitments.Remove(commitment);
            await db.SaveChangesAsync();

            return Results.NoContent();
        });
    }

    private static int? GetUserId(ClaimsPrincipal user)
    {
        var claim = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(claim, out var id) ? id : null;
    }

    private static bool IsValid(WeeklyCommitmentRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) ||
            request.Name.Trim().Length > 100)
            return false;

        // Use the same Sunday = 0 weekday numbering as the schedule UI.
        if (request.DaysOfWeek is null ||
            request.DaysOfWeek.Length == 0 ||
            request.DaysOfWeek.Any(day => day < 0 || day > 6))
            return false;

        const string pattern = @"^([01]\d|2[0-3]):[0-5]\d$";

        if (request.StartTime is null ||
            request.EndTime is null ||
            !Regex.IsMatch(request.StartTime, pattern) ||
            !Regex.IsMatch(request.EndTime, pattern))
            return false;

        // Weekly commitments must start and end on the same day.
        if (string.CompareOrdinal(
            request.StartTime, request.EndTime) >= 0)
            return false;

        return true;
    }

    private static WeeklyCommitmentResponse ToResponse(
        WeeklyCommitment commitment)
    {
        return new WeeklyCommitmentResponse(
            commitment.Id,
            commitment.Name,
            JsonSerializer.Deserialize<int[]>(
                commitment.DaysOfWeekJson) ?? [],
            commitment.StartTime,
            commitment.EndTime
        );
    }
}

public record WeeklyCommitmentRequest(
    string Name,
    int[] DaysOfWeek,
    string StartTime,
    string EndTime
);

public record WeeklyCommitmentResponse(
    int Id,
    string Name,
    int[] DaysOfWeek,
    string StartTime,
    string EndTime
);

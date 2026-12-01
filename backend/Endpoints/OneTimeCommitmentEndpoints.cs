
using System.Security.Claims;
using System.Text.RegularExpressions;
using backend.Data;
using Indwell.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Endpoints;

public static class OneTimeCommitmentEndpoints
{
    public static void MapOneTimeCommitmentEndpoints(
        this WebApplication app)
    {
        var group = app.MapGroup("/api/one-time-commitments")
            .RequireAuthorization();


        // Prune expired commitments when the user's schedule is loaded.
        group.MapGet("", async (
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var commitments = await db.OneTimeCommitments
                .Where(c => c.UserId == userId.Value)
                .OrderBy(c => c.Date)
                .ThenBy(c => c.StartTime)
                .ToListAsync();

            var now = DateTimeOffset.UtcNow;

            var expired = commitments
                .Where(c => GetEndTimeUtc(
                    c.Date,
                    c.EndTime,
                    c.TimeZoneId) <= now)
                .ToList();

            if (expired.Count > 0)
            {
                db.OneTimeCommitments.RemoveRange(expired);
                await db.SaveChangesAsync();
            }

            var active = commitments
                .Except(expired)
                .ToList();

            return Results.Ok(active.Select(ToResponse));
        });


        // Create a commitment.
        group.MapPost("", async (
            OneTimeCommitmentRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            if (!IsValid(request))
                return Results.BadRequest(
                    new { message = "Invalid one-time commitment." });

            var currentUser = await db.Users
                .FirstOrDefaultAsync(u => u.Id == userId.Value);

            if (currentUser is null)
                return Results.Unauthorized();

            if (string.IsNullOrWhiteSpace(currentUser.TimeZoneId))
                return Results.BadRequest(new
                {
                    message = "Please set your time zone before creating a commitment."
                });

            if (HasInvalidTime(
                request.Date,
                request.StartTime,
                request.EndTime,
                currentUser.TimeZoneId))
            {
                return Results.BadRequest(new
                {
                    message = "This time does not exist because of daylight saving time."
                });
            }

            if (IsPastEndTime(
                request.Date,
                request.EndTime,
                currentUser.TimeZoneId))
            {
                return Results.BadRequest(new
                {
                    message = "A commitment cannot end in the past."
                });
            }

            // Preserve the creation time zone so later profile changes do not shift expiry.
            var commitment = new OneTimeCommitment
            {
                UserId = userId.Value,
                Name = request.Name.Trim(),
                Date = request.Date,
                StartTime = request.StartTime,
                EndTime = request.EndTime,
                TimeZoneId = currentUser.TimeZoneId
            };

            db.OneTimeCommitments.Add(commitment);
            await db.SaveChangesAsync();

            return Results.Created(
                $"/api/one-time-commitments/{commitment.Id}",
                ToResponse(commitment));
        });

        // Update an existing commitment.
        group.MapPut("{id:int}", async (
            int id,
            OneTimeCommitmentRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            if (!IsValid(request))
                return Results.BadRequest(
                    new { message = "Invalid one-time commitment." });

            var commitment = await db.OneTimeCommitments
                .FirstOrDefaultAsync(c =>
                    c.Id == id && c.UserId == userId.Value);

            if (commitment is null) return Results.NotFound();

            // Edits still use the time zone stored on the commitment.
            if (HasInvalidTime(
                request.Date,
                request.StartTime,
                request.EndTime,
                commitment.TimeZoneId))
            {
                return Results.BadRequest(new
                {
                    message = "This time does not exist because of daylight saving time."
                });
            }

            if (IsPastEndTime(
                request.Date,
                request.EndTime,
                commitment.TimeZoneId))
            {
                return Results.BadRequest(new
                {
                    message = "A commitment cannot end in the past."
                });
            }

            commitment.Name = request.Name.Trim();
            commitment.Date = request.Date;
            commitment.StartTime = request.StartTime;
            commitment.EndTime = request.EndTime;

            await db.SaveChangesAsync();

            return Results.Ok(ToResponse(commitment));
        });

        // Delete a commitment.
        group.MapDelete("{id:int}", async (
            int id,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var commitment = await db.OneTimeCommitments
                .FirstOrDefaultAsync(c =>
                    c.Id == id && c.UserId == userId.Value);

            if (commitment is null) return Results.NotFound();

            db.OneTimeCommitments.Remove(commitment);
            await db.SaveChangesAsync();

            return Results.NoContent();
        });
    }

    private static int? GetUserId(ClaimsPrincipal user)
    {
        var claim = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(claim, out var id) ? id : null;
    }

    private static bool IsValid(OneTimeCommitmentRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) ||
            request.Name.Trim().Length > 100)
            return false;

        if (request.Date == default)
            return false;

        const string pattern = @"^([01]\d|2[0-3]):[0-5]\d$";

        if (request.StartTime is null ||
            request.EndTime is null ||
            !Regex.IsMatch(request.StartTime, pattern) ||
            !Regex.IsMatch(request.EndTime, pattern))
            return false;

        if (string.CompareOrdinal(
            request.StartTime, request.EndTime) >= 0)
            return false;

        return true;
    }

    private static DateTimeOffset GetEndTimeUtc(
        DateOnly date,
        string endTime,
        string timeZoneId)
    {
        var timeZone = TimeZoneInfo.FindSystemTimeZoneById(timeZoneId);

        var localEnd = date.ToDateTime(
            TimeOnly.ParseExact(endTime, "HH:mm"),
            DateTimeKind.Unspecified
        );

        // During spring daylight saving time, some local times don't exist.
        if (timeZone.IsInvalidTime(localEnd))
            throw new ArgumentException(
                "This time does not exist because of daylight saving time.");

        // During fall daylight saving time, some local times occur twice.
        // Choose the later occurrence so the commitment doesn't end early.
        if (timeZone.IsAmbiguousTime(localEnd))
        {
            var offsets = timeZone.GetAmbiguousTimeOffsets(localEnd);
            var laterOffset = offsets.Min();

            return new DateTimeOffset(localEnd, laterOffset)
                .ToUniversalTime();
        }

        var utcEnd = TimeZoneInfo.ConvertTimeToUtc(localEnd, timeZone);

        return new DateTimeOffset(utcEnd);
    }

    private static bool HasInvalidTime(
        DateOnly date,
        string startTime,
        string endTime,
        string timeZoneId)
    {
        var timeZone = TimeZoneInfo.FindSystemTimeZoneById(timeZoneId);

        var start = date.ToDateTime(
            TimeOnly.ParseExact(startTime, "HH:mm"),
            DateTimeKind.Unspecified
        );

        var end = date.ToDateTime(
            TimeOnly.ParseExact(endTime, "HH:mm"),
            DateTimeKind.Unspecified
        );

        return timeZone.IsInvalidTime(start) ||
            timeZone.IsInvalidTime(end);
    }

    private static bool IsPastEndTime(
        DateOnly date,
        string endTime,
        string timeZoneId)
    {
        return GetEndTimeUtc(date, endTime, timeZoneId)
            <= DateTimeOffset.UtcNow;
    }

    private static bool IsExpired(OneTimeCommitment commitment)
    {
        return GetEndTimeUtc(
            commitment.Date,
            commitment.EndTime,
            commitment.TimeZoneId
        ) <= DateTimeOffset.UtcNow;
    }

    private static OneTimeCommitmentResponse ToResponse(
        OneTimeCommitment commitment)
    {
        return new OneTimeCommitmentResponse(
            commitment.Id,
            commitment.Name,
            commitment.Date,
            commitment.StartTime,
            commitment.EndTime,
            commitment.TimeZoneId
        );
    }
}

public record OneTimeCommitmentRequest(
    string Name,
    DateOnly Date,
    string StartTime,
    string EndTime
);

public record OneTimeCommitmentResponse(
    int Id,
    string Name,
    DateOnly Date,
    string StartTime,
    string EndTime,
    string TimeZoneId
);
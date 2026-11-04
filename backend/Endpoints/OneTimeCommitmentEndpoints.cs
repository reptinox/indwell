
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

        // Get all one-time commitments for the current user.
        group.MapGet("", async (
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var commitments = await db.OneTimeCommitments
                .AsNoTracking()
                .Where(c => c.UserId == userId.Value)
                .OrderBy(c => c.Date)
                .ThenBy(c => c.StartTime)
                .ToListAsync();

            return Results.Ok(commitments.Select(ToResponse));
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

            if (!await db.Users.AnyAsync(u => u.Id == userId.Value))
                return Results.Unauthorized();

            var commitment = new OneTimeCommitment
            {
                UserId = userId.Value,
                Name = request.Name.Trim(),
                Date = request.Date,
                StartTime = request.StartTime,
                EndTime = request.EndTime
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

    private static OneTimeCommitmentResponse ToResponse(
        OneTimeCommitment commitment)
    {
        return new OneTimeCommitmentResponse(
            commitment.Id,
            commitment.Name,
            commitment.Date,
            commitment.StartTime,
            commitment.EndTime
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
    string EndTime
);
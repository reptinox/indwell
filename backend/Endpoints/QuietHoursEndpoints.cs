
using System.Security.Claims;
using System.Text.RegularExpressions;
using backend.Data;
using Indwell.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Endpoints;

public static class QuietHoursEndpoints
{
    public static void MapQuietHoursEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/quiet-hours")
            .RequireAuthorization();

        // Load the signed-in user's quiet hours.
        group.MapGet("", async (
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);

            if (userId is null)
                return Results.Unauthorized();

            var preferences = await db.QuietHoursPreferences
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.UserId == userId.Value);

            if (preferences is null)
            {
                return Results.Ok(new QuietHoursRequest(
                    "22:00",
                    "07:00"
                ));
            }

            return Results.Ok(ToResponse(preferences));
        });

        // Save the signed-in user's quiet hours.
        group.MapPut("", async (
            QuietHoursRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);

            if (userId is null)
                return Results.Unauthorized();

            if (!IsValid(request))
                return Results.BadRequest(
                    new { message = "Invalid quiet hours." }
                );

            // Check that the account still exists.
            if (!await db.Users.AnyAsync(u => u.Id == userId.Value))
                return Results.Unauthorized();

            var preferences = await db.QuietHoursPreferences
                .FirstOrDefaultAsync(p => p.UserId == userId.Value);

            if (preferences is null)
            {
                preferences = new QuietHoursPreferences
                {
                    UserId = userId.Value
                };

                db.QuietHoursPreferences.Add(preferences);
            }

            preferences.StartTime = request.StartTime;
            preferences.EndTime = request.EndTime;

            await db.SaveChangesAsync();

            return Results.Ok(ToResponse(preferences));
        });
    }

    private static int? GetUserId(ClaimsPrincipal user)
    {
        var claim = user.FindFirstValue(ClaimTypes.NameIdentifier);

        return int.TryParse(claim, out var id) ? id : null;
    }

    private static bool IsValid(QuietHoursRequest request)
    {
        if (request.StartTime is null || request.EndTime is null)
            return false;

        // Validate 24-hour clock format. An overnight window can end before it starts.
        const string pattern = @"^([01]\d|2[0-3]):[0-5]\d$";

        if (!Regex.IsMatch(request.StartTime, pattern) ||
            !Regex.IsMatch(request.EndTime, pattern))
            return false;

        // Start and end must be different.
        if (request.StartTime == request.EndTime)
            return false;

        return true;
    }

    private static QuietHoursRequest ToResponse(
        QuietHoursPreferences preferences)
    {
        return new QuietHoursRequest(
            preferences.StartTime,
            preferences.EndTime
        );
    }
}

public record QuietHoursRequest(
    string StartTime,
    string EndTime
);

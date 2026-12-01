
using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using backend.Data;
using Indwell.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Endpoints;

public static class ReminderEndpoints
{
    public static void MapReminderEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/reminder-preferences")
            .RequireAuthorization();

        // Load the signed-in user's preferences.
        group.MapGet("", async (
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);

            if (userId is null)
                return Results.Unauthorized();

            var preferences = await db.ReminderPreferences
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.UserId == userId.Value);

            if (preferences is null)
            {
                return Results.Ok(new ReminderPreferencesRequest(
                    false,
                    "specific",
                    new List<string> { "08:00" },
                    2
                ));
            }

            return Results.Ok(ToResponse(preferences));
        });

        // Save the signed-in user's preferences.
        group.MapPut("", async (
            ReminderPreferencesRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);

            if (userId is null)
                return Results.Unauthorized();

            if (!IsValid(request))
                return Results.BadRequest(
                    new { message = "Invalid reminder preferences." }
                );

            // Check that the account still exists.
            if (!await db.Users.AnyAsync(u => u.Id == userId.Value))
                return Results.Unauthorized();

            var preferences = await db.ReminderPreferences
                .FirstOrDefaultAsync(p => p.UserId == userId.Value);

            if (preferences is null)
            {
                preferences = new ReminderPreferences
                {
                    UserId = userId.Value
                };

                db.ReminderPreferences.Add(preferences);
            }

            preferences.Enabled = request.Enabled;
            preferences.Mode = request.Mode;
            preferences.SpecificTimesJson =
                JsonSerializer.Serialize(request.SpecificTimes);
            preferences.RemindersPerDay = request.RemindersPerDay;

            await db.SaveChangesAsync();

            return Results.Ok(ToResponse(preferences));
        });
    }

    private static int? GetUserId(ClaimsPrincipal user)
    {
        var claim = user.FindFirstValue(ClaimTypes.NameIdentifier);

        return int.TryParse(claim, out var id) ? id : null;
    }

    private static bool IsValid(ReminderPreferencesRequest request)
    {
        if (request.Mode is not ("specific" or "flexible"))
            return false;

        if (request.RemindersPerDay is < 1 or > 4)
            return false;

        if (request.SpecificTimes is null ||
            request.SpecificTimes.Count > 96)
            return false;

        if (request.SpecificTimes.Distinct().Count() !=
            request.SpecificTimes.Count)
            return false;

        if (request.SpecificTimes.Any(time =>
            time is null ||
            !Regex.IsMatch(
                time,
                @"^([01]\d|2[0-3]):[0-5]\d$")))
            return false;

        // Keep both modes' settings when switching modes or turning reminders off.
        if (request.Enabled &&
            request.Mode == "specific" &&
            request.SpecificTimes.Count == 0)
            return false;

        return true;
    }

    private static ReminderPreferencesRequest ToResponse(
        ReminderPreferences preferences)
    {
        return new ReminderPreferencesRequest(
            preferences.Enabled,
            preferences.Mode,
            JsonSerializer.Deserialize<List<string>>(
                preferences.SpecificTimesJson
            ) ?? new List<string>(),
            preferences.RemindersPerDay
        );
    }
}

using System.Security.Claims;
using backend.Data;
using Microsoft.EntityFrameworkCore;

namespace backend.Endpoints;

public static class TimeZoneEndpoints
{
    public static void MapTimeZoneEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/time-zone")
            .RequireAuthorization();

        // Get the signed-in user's saved time zone.
        group.MapGet("", async (
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null)
                return Results.Unauthorized();

            var timeZoneId = await db.Users
                .AsNoTracking()
                .Where(u => u.Id == userId.Value)
                .Select(u => u.TimeZoneId)
                .FirstOrDefaultAsync();

            return Results.Ok(new { timeZoneId });
        });
        
        // Initialize the user's time zone only if one is not saved.
        group.MapPost("/initialize", async (
            TimeZoneRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null)
                return Results.Unauthorized();

            if (string.IsNullOrWhiteSpace(request.TimeZoneId))
                return Results.BadRequest(new
                {
                    message = "Please provide a time zone."
                });

            try
            {
                TimeZoneInfo.FindSystemTimeZoneById(request.TimeZoneId);
            }
            catch (TimeZoneNotFoundException)
            {
                return Results.BadRequest(new
                {
                    message = "Invalid time zone."
                });
            }
            catch (InvalidTimeZoneException)
            {
                return Results.BadRequest(new
                {
                    message = "Invalid time zone."
                });
            }

            // Atomic conditional update:
            // only initialize if the saved value is still null.
            await db.Users
                .Where(u =>
                    u.Id == userId.Value &&
                    u.TimeZoneId == null)
                .ExecuteUpdateAsync(setters =>
                    setters.SetProperty(
                        u => u.TimeZoneId,
                        request.TimeZoneId
                    ));

            // Read the actual saved value, including when
            // another request initialized it first.
            var account = await db.Users
                .AsNoTracking()
                .Where(u => u.Id == userId.Value)
                .Select(u => new { u.TimeZoneId })
                .FirstOrDefaultAsync();

            if (account is null)
                return Results.Unauthorized();

            return Results.Ok(new
            {
                timeZoneId = account.TimeZoneId
            });
        });

        // Save the signed-in user's time zone.
        group.MapPut("", async (
            TimeZoneRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null)
                return Results.Unauthorized();

            if (string.IsNullOrWhiteSpace(request.TimeZoneId))
                return Results.BadRequest(
                    new { message = "Please provide a time zone." });

            // Ensure the supplied time zone is recognized.
            try
            {
                TimeZoneInfo.FindSystemTimeZoneById(request.TimeZoneId);
            }
            catch (TimeZoneNotFoundException)
            {
                return Results.BadRequest(
                    new { message = "Invalid time zone." });
            }
            catch (InvalidTimeZoneException)
            {
                return Results.BadRequest(
                    new { message = "Invalid time zone." });
            }

            var account = await db.Users
                .FirstOrDefaultAsync(u => u.Id == userId.Value);

            if (account is null)
                return Results.Unauthorized();

            account.TimeZoneId = request.TimeZoneId;

            await db.SaveChangesAsync();

            return Results.Ok(new
            {
                timeZoneId = account.TimeZoneId
            });
        });
    }

    private static int? GetUserId(ClaimsPrincipal user)
    {
        var claim = user.FindFirstValue(ClaimTypes.NameIdentifier);

        return int.TryParse(claim, out var id)
            ? id
            : null;
    }
}

public record TimeZoneRequest(string TimeZoneId);
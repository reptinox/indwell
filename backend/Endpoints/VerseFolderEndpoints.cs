using System.Security.Claims;
using backend.Data;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Endpoints;

public static class VerseFolderEndpoints
{
    private static readonly HashSet<string> AllowedColors =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "#79927C", // Sage
            "#709DA5", // Ocean
            "#829CC1", // Blue
            "#A194C4", // Lavender
            "#C58E9D", // Rose
            "#BD8976", // Terracotta
            "#C5A064", // Amber
            "#87986D", // Moss
            "#5F9C91", // Teal
            "#8B959B"  // Slate
        };

    private static VerseFolderResponse ToResponse(VerseFolder folder)
    {
        return new VerseFolderResponse(
            folder.Id,
            folder.Name,
            folder.Color
        );
    }

    public static void MapVerseFolderEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/verse-folders")
            .RequireAuthorization();

        // Get all folders for the signed-in user
        group.MapGet("", async (
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null)
                return Results.Unauthorized();

            var folders = await db.VerseFolders
                .AsNoTracking()
                .Where(f => f.UserId == userId.Value)
                .OrderBy(f => f.Name)
                .Select(f => new VerseFolderResponse(
                    f.Id,
                    f.Name,
                    f.Color
                ))
                .ToListAsync();

            return Results.Ok(folders);
        });

        // Create a folder
        group.MapPost("", async (
            VerseFolderRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null)
                return Results.Unauthorized();

            var name = request.Name?.Trim();

            if (string.IsNullOrWhiteSpace(name) || name.Length > 100)
                return Results.BadRequest(new
                {
                    message = "Folder name must be between 1 and 100 characters."
                });

            var color = NormalizeColor(request.Color);

            if (color is null)
                return Results.BadRequest(new
                {
                    message = "Please select a valid folder color."
                });

            var folder = new VerseFolder
            {
                UserId = userId.Value,
                Name = name,
                Color = color
            };

            db.VerseFolders.Add(folder);
            await db.SaveChangesAsync();

            return Results.Created(
                $"/api/verse-folders/{folder.Id}",
                new
                {
                    folder.Id,
                    folder.Name,
                    folder.Color
                });
        });

        // Rename or recolor a folder
        group.MapPut("{id:int}", async (
            int id,
            VerseFolderRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null)
                return Results.Unauthorized();

            var name = request.Name?.Trim();

            if (string.IsNullOrWhiteSpace(name) || name.Length > 100)
                return Results.BadRequest(new
                {
                    message = "Folder name must be between 1 and 100 characters."
                });

            var color = NormalizeColor(request.Color);

            if (color is null)
                return Results.BadRequest(new
                {
                    message = "Please select a valid folder color."
                });

            var folder = await db.VerseFolders
                .FirstOrDefaultAsync(f =>
                    f.Id == id && f.UserId == userId.Value);

            if (folder is null)
                return Results.NotFound();

            folder.Name = name;
            folder.Color = color;

            await db.SaveChangesAsync();

            return Results.Ok(new
            {
                folder.Id,
                folder.Name,
                folder.Color
            });
        });

        // Delete a folder, preserving its saved passages
        group.MapDelete("{id:int}", async (
            int id,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null)
                return Results.Unauthorized();

            var folder = await db.VerseFolders
                .FirstOrDefaultAsync(f =>
                    f.Id == id && f.UserId == userId.Value);

            if (folder is null)
                return Results.NotFound();

            db.VerseFolders.Remove(folder);
            await db.SaveChangesAsync();

            return Results.NoContent();
        });
    }

    private static int? GetUserId(ClaimsPrincipal user)
    {
        var claim = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(claim, out var id) ? id : null;
    }

    private static string? NormalizeColor(string? color)
    {
        if (string.IsNullOrWhiteSpace(color))
            return null;

        var normalized = color.Trim().ToUpperInvariant();

        return AllowedColors.Contains(normalized)
            ? normalized
            : null;
    }
}

public record VerseFolderRequest(string? Name, string? Color);

public record VerseFolderResponse(
    int Id,
    string Name,
    string Color
);
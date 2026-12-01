
using System.Security.Claims;
using backend.Data;
using backend.Models;
using Microsoft.EntityFrameworkCore;
using backend.Services;

namespace backend.Endpoints;

public static class SavedPassageEndpoints
{
    public static void MapSavedPassageEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/saved-passages")
            .RequireAuthorization();

        // Get all saved passages for the signed-in user.
        group.MapGet("", async (
            ClaimsPrincipal user,
            IndwellDbContext db,
            ScriptureCacheService scriptureCache) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var passages = await db.SavedPassages
                .AsNoTracking()
                .Where(p => p.UserId == userId.Value)
                .OrderBy(p => p.Book)
                .ThenBy(p => p.StartChapter)
                .ThenBy(p => p.StartVerse)
                .Select(p => new SavedPassageResponse(
                    p.Id,
                    p.Book,
                    p.StartChapter,
                    p.StartVerse,
                    p.EndChapter,
                    p.EndVerse,
                    p.Translation,
                    db.SavedPassageFolders
                        .Where(pf =>
                            pf.UserId == userId.Value &&
                            pf.SavedPassageId == p.Id)
                        .Select(pf => pf.VerseFolderId)
                        .ToList()
                ))
                .ToListAsync();

            // Saved passages store references. Resolve the text through the shared cache on read.
            var results = new List<object>();

            foreach (var passage in passages)
            {
                var text = await scriptureCache.GetPassageTextAsync(
                    passage.Book,
                    passage.StartChapter,
                    passage.StartVerse,
                    passage.EndChapter,
                    passage.EndVerse,
                    passage.Translation
                );

                results.Add(new
                {
                    passage.Id,
                    passage.Book,
                    passage.StartChapter,
                    passage.StartVerse,
                    passage.EndChapter,
                    passage.EndVerse,
                    passage.Translation,
                    passage.FolderIds,
                    Text = text
                });
            }

            return Results.Ok(results);
        });

        // Save a passage or add folders to an existing passage.
        group.MapPost("", async (
            SavePassageRequest request,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            if (!IsValid(request))
                return Results.BadRequest(new
                {
                    message = "Invalid Scripture reference or translation."
                });

            var folderIds = request.FolderIds?.Distinct().ToArray()
                ?? Array.Empty<int>();

            // Reject the request up front if any folder is missing or owned by another user.
            var validFolderCount = await db.VerseFolders
                .CountAsync(f =>
                    f.UserId == userId.Value &&
                    folderIds.Contains(f.Id));

            if (validFolderCount != folderIds.Length)
                return Results.BadRequest(new
                {
                    message = "One or more selected folders are invalid."
                });

            var book = request.Book!.Trim();
            var translation = request.Translation!.Trim().ToUpperInvariant();

            var passage = await db.SavedPassages
                .FirstOrDefaultAsync(p =>
                    p.UserId == userId.Value &&
                    p.Book == book &&
                    p.StartChapter == request.StartChapter &&
                    p.StartVerse == request.StartVerse &&
                    p.EndChapter == request.EndChapter &&
                    p.EndVerse == request.EndVerse &&
                    p.Translation == translation);

            var created = false;

            if (passage is null)
            {
                passage = new SavedPassage
                {
                    UserId = userId.Value,
                    Book = book,
                    StartChapter = request.StartChapter,
                    StartVerse = request.StartVerse,
                    EndChapter = request.EndChapter,
                    EndVerse = request.EndVerse,
                    Translation = translation
                };

                db.SavedPassages.Add(passage);
                await db.SaveChangesAsync();
                created = true;
            }

            // Saving a known passage adds missing links and keeps its existing folders.
            var existingFolderIds = await db.SavedPassageFolders
                .Where(pf =>
                    pf.UserId == userId.Value &&
                    pf.SavedPassageId == passage.Id)
                .Select(pf => pf.VerseFolderId)
                .ToListAsync();

            var newAssignments = folderIds
                .Except(existingFolderIds)
                .Select(folderId => new SavedPassageFolder
                {
                    UserId = userId.Value,
                    SavedPassageId = passage.Id,
                    VerseFolderId = folderId
                })
                .ToList();

            if (newAssignments.Count > 0)
            {
                db.SavedPassageFolders.AddRange(newAssignments);
                await db.SaveChangesAsync();
            }

            var response = await ToResponse(db, userId.Value, passage);

            return created
                ? Results.Created(
                    $"/api/saved-passages/{passage.Id}", response)
                : Results.Ok(response);
        });

        // Add a passage to a folder.
        group.MapPost("{id:int}/folders/{folderId:int}", async (
            int id,
            int folderId,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var passageExists = await db.SavedPassages
                .AnyAsync(p => p.Id == id && p.UserId == userId.Value);

            var folderExists = await db.VerseFolders
                .AnyAsync(f => f.Id == folderId && f.UserId == userId.Value);

            if (!passageExists || !folderExists)
                return Results.NotFound();

            var alreadyAssigned = await db.SavedPassageFolders
                .AnyAsync(pf =>
                    pf.UserId == userId.Value &&
                    pf.SavedPassageId == id &&
                    pf.VerseFolderId == folderId);

            if (!alreadyAssigned)
            {
                db.SavedPassageFolders.Add(new SavedPassageFolder
                {
                    UserId = userId.Value,
                    SavedPassageId = id,
                    VerseFolderId = folderId
                });

                await db.SaveChangesAsync();
            }

            return Results.NoContent();
        });

        // Remove a passage from a folder, but keep it in All Verses.
        group.MapDelete("{id:int}/folders/{folderId:int}", async (
            int id,
            int folderId,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var assignment = await db.SavedPassageFolders
                .FirstOrDefaultAsync(pf =>
                    pf.UserId == userId.Value &&
                    pf.SavedPassageId == id &&
                    pf.VerseFolderId == folderId);

            if (assignment is null)
                return Results.NotFound();

            db.SavedPassageFolders.Remove(assignment);
            await db.SaveChangesAsync();

            return Results.NoContent();
        });

        // Deleting a passage also removes its folder links and memorization progress.
        group.MapDelete("{id:int}", async (
            int id,
            ClaimsPrincipal user,
            IndwellDbContext db) =>
        {
            var userId = GetUserId(user);
            if (userId is null) return Results.Unauthorized();

            var passage = await db.SavedPassages
                .FirstOrDefaultAsync(p =>
                    p.Id == id && p.UserId == userId.Value);

            if (passage is null)
                return Results.NotFound();

            db.SavedPassages.Remove(passage);
            await db.SaveChangesAsync();

            return Results.NoContent();
        });
    }

    private static int? GetUserId(ClaimsPrincipal user)
    {
        var claim = user.FindFirstValue(ClaimTypes.NameIdentifier);
        return int.TryParse(claim, out var id) ? id : null;
    }

    // Validate the reference shape and ordering before it is used to fetch Scripture.
    private static bool IsValid(SavePassageRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Book) ||
            request.Book.Trim().Length > 100)
            return false;

        if (request.StartChapter < 1 ||
            request.EndChapter < 1 ||
            request.StartVerse < 1 ||
            request.EndVerse < 1)
            return false;

        if (request.EndChapter < request.StartChapter)
            return false;

        if (request.StartChapter == request.EndChapter &&
            request.EndVerse < request.StartVerse)
            return false;

        if (string.IsNullOrWhiteSpace(request.Translation))
            return false;

        var translation = request.Translation.Trim().ToUpperInvariant();

        if (translation is not ("NIV" or "NLT" or "NASB"))
            return false;

        if (request.FolderIds?.Any(id => id <= 0) == true)
            return false;

        return true;
    }

    private static async Task<SavedPassageResponse> ToResponse(
        IndwellDbContext db,
        int userId,
        SavedPassage passage)
    {
        var folderIds = await db.SavedPassageFolders
            .Where(pf =>
                pf.UserId == userId &&
                pf.SavedPassageId == passage.Id)
            .Select(pf => pf.VerseFolderId)
            .ToListAsync();

        return new SavedPassageResponse(
            passage.Id,
            passage.Book,
            passage.StartChapter,
            passage.StartVerse,
            passage.EndChapter,
            passage.EndVerse,
            passage.Translation,
            folderIds
        );
    }
}

public record SavePassageRequest(
    string? Book,
    int StartChapter,
    int StartVerse,
    int EndChapter,
    int EndVerse,
    string? Translation,
    List<int>? FolderIds
);

public record SavedPassageResponse(
    int Id,
    string Book,
    int StartChapter,
    int StartVerse,
    int EndChapter,
    int EndVerse,
    string Translation,
    List<int> FolderIds
);

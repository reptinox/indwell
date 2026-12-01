
using System.Text.Json;
using backend.Data;
using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Services;

public class ScriptureCacheService(
    IndwellDbContext db,
    IHttpClientFactory httpClientFactory,
    IConfiguration configuration)
{
    private static readonly TimeSpan CacheLifetime =
        TimeSpan.FromDays(14);

    // Share passage text across accounts by reference and translation, refreshing stale entries on read.
    public async Task<string?> GetPassageTextAsync(
        string book,
        int startChapter,
        int startVerse,
        int endChapter,
        int endVerse,
        string translation)
    {
        translation = translation.Trim().ToUpperInvariant();
        book = book.Trim().ToUpperInvariant();

        var cached = await db.ScriptureCaches.FirstOrDefaultAsync(c =>
            c.Book == book &&
            c.StartChapter == startChapter &&
            c.StartVerse == startVerse &&
            c.EndChapter == endChapter &&
            c.EndVerse == endVerse &&
            c.Translation == translation);

        if (cached != null &&
            cached.FetchedAt > DateTime.UtcNow - CacheLifetime)
        {
            return cached.Text;
        }

        var bibleId = GetBibleId(translation);
        if (bibleId is null)
            return null;

        var apiKey = configuration["ApiBible:ApiKey"];
        if (string.IsNullOrWhiteSpace(apiKey))
            return null;

        var passageId =
            $"{book}.{startChapter}.{startVerse}-{book}.{endChapter}.{endVerse}";

        var client = httpClientFactory.CreateClient();
        client.DefaultRequestHeaders.Add("api-key", apiKey);

        // Request plain verse text so headings and numbers do not become recall prompts.
        var url =
            $"https://api.scripture.api.bible/v1/bibles/{bibleId}/passages/{passageId}" +
            "?content-type=text&include-notes=false&include-titles=false" +
            "&include-chapter-numbers=false&include-verse-numbers=false";

        var response = await client.GetAsync(url);

        if (!response.IsSuccessStatusCode)
            return null;

        using var document = JsonDocument.Parse(
            await response.Content.ReadAsStringAsync());

        if (!document.RootElement.TryGetProperty("data", out var data) ||
            !data.TryGetProperty("content", out var content))
            return null;

        var scriptureText = content.GetString()?.Trim();

        if (string.IsNullOrWhiteSpace(scriptureText))
            return null;

        if (cached is null)
        {
            db.ScriptureCaches.Add(new ScriptureCache
            {
                Book = book,
                StartChapter = startChapter,
                StartVerse = startVerse,
                EndChapter = endChapter,
                EndVerse = endVerse,
                Translation = translation,
                Text = scriptureText,
                FetchedAt = DateTime.UtcNow
            });
        }
        else
        {
            cached.Text = scriptureText;
            cached.FetchedAt = DateTime.UtcNow;
        }

        await db.SaveChangesAsync();

        return scriptureText;
    }

    private static string? GetBibleId(string translation)
    {
        return translation switch
        {
            "NIV" => "78a9f6124f344018-01",
            "NLT" => "d6e14a625393b4da-01",
            "NASB" => "a761ca71e0b3ddcf-01",
            _ => null
        };
    }
}

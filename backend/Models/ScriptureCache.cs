namespace backend.Models;

public class ScriptureCache
{
    public int Id { get; set; }

    public string Book { get; set; } = "";

    public int StartChapter { get; set; }
    public int StartVerse { get; set; }

    public int EndChapter { get; set; }
    public int EndVerse { get; set; }

    public string Translation { get; set; } = "";

    public string Text { get; set; } = "";

    public DateTime FetchedAt { get; set; } = DateTime.UtcNow;
}

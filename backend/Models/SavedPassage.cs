namespace backend.Models;

public class SavedPassage
{
    public int Id { get; set; }

    public int UserId { get; set; }

    public string Book { get; set; } = "";

    public int StartChapter { get; set; }

    public int StartVerse { get; set; }

    public int EndChapter { get; set; }

    public int EndVerse { get; set; }

    public string Translation { get; set; } = "NIV";
}
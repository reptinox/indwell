import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { bibleBooks } from "../data/BibleBooks";
import type { SavedPassage } from "../components/SavedPassageList";

export default function MemorizationOptions() {
  const { passageId } = useParams();
  const navigate = useNavigate();

  const [passage, setPassage] = useState<SavedPassage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadPassage() {
      try {
        const response = await fetch("/api/saved-passages", {
          credentials: "include",
        });

        if (!response.ok) throw new Error();

        const passages: SavedPassage[] = await response.json();
        const selected = passages.find((item) => item.id === Number(passageId));

        if (!selected) throw new Error();

        setPassage(selected);
      } catch {
        setError("Unable to load this passage.");
      } finally {
        setLoading(false);
      }
    }

    void loadPassage();
  }, [passageId]);

  function formatReference(item: SavedPassage) {
    const book = bibleBooks.find((book) => book.id === item.book);
    const name = book?.name ?? item.book;

    if (
      item.startChapter === item.endChapter &&
      item.startVerse === item.endVerse
    ) {
      return `${name} ${item.startChapter}:${item.startVerse}`;
    }

    if (item.startChapter === item.endChapter) {
      return `${name} ${item.startChapter}:${item.startVerse}–${item.endVerse}`;
    }

    return `${name} ${item.startChapter}:${item.startVerse}–${item.endChapter}:${item.endVerse}`;
  }

  if (loading) return <p>Loading passage...</p>;
  if (error || !passage) return <p>{error}</p>;

  return (
    <main className="my-verses-page">
      <div className="my-verses-container">
        <h1>{formatReference(passage)}</h1>
        <p>Choose how you'd like to memorize this passage.</p>

        <button
          type="button"
          className="saved-verses-back"
          onClick={() => navigate("/memorization")}
        >
          ← Back to Memorization
        </button>

        <div className="memorization-methods">
          <button
            type="button"
            onClick={() => navigate(`/memorization/${passageId}/recall`)}
          >
            <h2>Progressive Recall</h2>
            <p>Gradually hide more words as you memorize.</p>
          </button>

          <button
            type="button"
            onClick={() => navigate(`/memorization/${passageId}/first-letter`)}
          >
            <h2>First Letter Recall</h2>
            <p>Use first letters to help remember each word.</p>
          </button>

          <button
            type="button"
            onClick={() => navigate(`/memorization/${passageId}/test`)}
          >
            <h2>Test Yourself</h2>
            <p>See how well you can recall the passage.</p>
          </button>
        </div>
      </div>
    </main>
  );
}

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { bibleBooks } from "../data/BibleBooks";
import type { SavedPassage } from "../components/SavedPassageList";

const STAGES = [20, 40, 60, 80, 100];

export default function FirstLetterRecall() {
  const { passageId } = useParams();
  const navigate = useNavigate();

  const [passage, setPassage] = useState<SavedPassage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [stage, setStage] = useState(0);
  const [hiddenWords, setHiddenWords] = useState<number[]>([]);

  useEffect(() => {
    async function loadPassage() {
      try {
        const response = await fetch("/api/saved-passages", {
          credentials: "include",
        });

        if (!response.ok) throw new Error();

        const passages: SavedPassage[] = await response.json();
        const selected = passages.find((item) => item.id === Number(passageId));

        if (!selected || !selected.text) throw new Error();

        setPassage(selected);
      } catch {
        setError("Unable to load this passage.");
      } finally {
        setLoading(false);
      }
    }

    void loadPassage();
  }, [passageId]);

  const words = passage?.text?.match(/\S+/g) ?? [];

  // Choose which words become first-letter cues for this stage.
  function shuffleWords(nextStage: number) {
    const count = Math.ceil((words.length * STAGES[nextStage]) / 100);
    const indices = words.map((_, index) => index);

    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    setHiddenWords(indices.slice(0, count));
  }

  useEffect(() => {
    if (words.length > 0) {
      shuffleWords(stage);
    }
    // Shuffle when the passage loads. Stage changes and retries already shuffle explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passage]);

  function changeStage(nextStage: number) {
    setStage(nextStage);
    shuffleWords(nextStage);
  }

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
        <h1>First Letter Recall</h1>
        <p>
          {formatReference(passage)} · {passage.translation}
        </p>

        <button
          type="button"
          className="saved-verses-back"
          onClick={() => navigate(`/memorization/${passageId}`)}
        >
          ← Back to Methods
        </button>

        <div className="recall-progress">
          <span>Stage {stage + 1} of 5</span>
          <span>{STAGES[stage]}% first letters</span>
        </div>

        <div className="recall-passage">
          {words.map((word, index) => {
            const hidden = hiddenWords.includes(index);

            return (
              <span key={index} className="recall-word">
                {hidden ? (
                  <span className="first-letter-highlight">
                    {word.replace(/^[^A-Za-z0-9]*/, "").charAt(0)}
                  </span>
                ) : (
                  word
                )}
              </span>
            );
          })}
        </div>

        <div className="recall-actions">
          <button
            type="button"
            className="recall-primary-button"
            disabled={stage === 0}
            onClick={() => changeStage(stage - 1)}
          >
            Back
          </button>

          <button
            type="button"
            className="recall-secondary-button"
            onClick={() => shuffleWords(stage)}
          >
            Try Again
          </button>

          <button
            type="button"
            className="recall-primary-button"
            onClick={() => changeStage(stage === 4 ? 0 : stage + 1)}
          >
            {stage === 4 ? "Restart" : "Next"}
          </button>
        </div>
      </div>
    </main>
  );
}

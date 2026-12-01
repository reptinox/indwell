import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { bibleBooks } from "../data/BibleBooks";
import type { SavedPassage } from "../components/SavedPassageList";

export default function TestYourself() {
  const { passageId } = useParams();
  const navigate = useNavigate();

  const [passage, setPassage] = useState<SavedPassage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentWord, setCurrentWord] = useState(0);
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
  const [isTypingFocused, setIsTypingFocused] = useState(false);
  const [restartCount, setRestartCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);
  const [nextReviewAt, setNextReviewAt] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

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

  // Score only tokens that contain a character the first-letter check can match.
  const words = (passage?.text?.match(/\S+/g) ?? []).filter((word) =>
    /[A-Za-z0-9]/.test(word),
  );

  const completed = words.length > 0 && currentWord === words.length;

  const correctCount = Object.values(answers).filter(Boolean).length;

  const accuracy =
    words.length > 0 ? Math.round((correctCount / words.length) * 100) : 0;

  // Submit when the attempt finishes. The API decides mastery credit and review dates.
  useEffect(() => {
    if (!completed || saved || saving) return;

    async function saveTest() {
      setSaving(true);
      setSaveError("");

      try {
        const response = await fetch(`/api/memorization/${passageId}/test`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "X-Indwell-Request": "1",
          },
          body: JSON.stringify({
            correctWords: correctCount,
            totalWords: words.length,
          }),
        });

        if (!response.ok) throw new Error();

        const result = await response.json();
        setNextReviewAt(result.nextReviewAt);
        setSaved(true);
      } catch {
        setSaveError("Unable to save your test result.");
      } finally {
        setSaving(false);
      }
    }

    void saveTest();
  }, [completed]);

  // Focus the typing input when the passage first loads.
  useEffect(() => {
    if (!loading && !error && passage) {
      inputRef.current?.focus();
    }
  }, [loading, error, passage]);

  // Restart focus after React re-enables the typing input.
  function tryAgain() {
    setCurrentWord(0);
    setAnswers({});
    setRestartCount((count) => count + 1);
    setSaved(false);
    setSaveError("");
    setSaving(false);
    setNextReviewAt(null);
  }

  useEffect(() => {
    if (restartCount > 0) {
      inputRef.current?.focus();
    }
  }, [restartCount]);

  function handleWordInput(input: string) {
    if (currentWord >= words.length || !input) return;

    const letter = input.slice(-1);
    const expected = words[currentWord].match(/[A-Za-z0-9]/)?.[0];

    const correct = expected?.toLowerCase() === letter.toLowerCase();

    setAnswers((previous) => ({
      ...previous,
      [currentWord]: correct,
    }));

    setCurrentWord((previous) => previous + 1);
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
        <h1>Test Yourself</h1>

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
          <span>Test Yourself</span>
          <span>
            {correctCount} of {words.length} correct
          </span>
        </div>

        <div
          className="recall-passage recall-typing-passage"
          onClick={() => inputRef.current?.focus()}
        >
          <input
            ref={inputRef}
            className="recall-keyboard-input"
            type="text"
            value=""
            onChange={(event) => handleWordInput(event.target.value)}
            onFocus={() => setIsTypingFocused(true)}
            onBlur={() => setIsTypingFocused(false)}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label="Type the first letter of each word"
            disabled={completed}
          />

          {words.map((word, index) => {
            const typed = index in answers;
            const active = index === currentWord;

            return (
              <span
                key={index}
                className={`recall-word recall-typing-word ${
                  active && isTypingFocused ? "recall-word-active" : ""
                }`}
              >
                {typed ? (
                  <span
                    className={
                      answers[index]
                        ? "recall-word-correct"
                        : "recall-word-incorrect"
                    }
                  >
                    {word}
                  </span>
                ) : (
                  <>
                    <span className="recall-word-measure" aria-hidden="true">
                      {word}
                    </span>

                    <span
                      className="recall-hidden-placeholder"
                      aria-label="Hidden word"
                    />
                  </>
                )}
              </span>
            );
          })}
        </div>

        {completed && (
          <div className="recall-test-result">
            <h2>{accuracy}% Correct</h2>

            <p>
              {correctCount} of {words.length} words correct
            </p>

            <p>{accuracy >= 90 ? "Passed!" : "Keep Practicing!"}</p>

            {saving && <p>Saving your progress...</p>}
            {saved && (
              <>
                <p>Progress saved!</p>

                {nextReviewAt && (
                  <p className="recall-next-review">
                    Next review:{" "}
                    {new Date(nextReviewAt).toLocaleDateString(undefined, {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </p>
                )}
              </>
            )}
            {saveError && <p>{saveError}</p>}
          </div>
        )}

        <div className="recall-actions">
          <button
            type="button"
            className="recall-secondary-button"
            onClick={tryAgain}
          >
            Try Again
          </button>
        </div>
      </div>
    </main>
  );
}

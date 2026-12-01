import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { bibleBooks } from "../data/BibleBooks";
import type { SavedPassage } from "../components/SavedPassageList";

const STAGES = [20, 40, 60, 80, 100];

export default function ProgressiveRecall() {
  const { passageId } = useParams();
  const navigate = useNavigate();

  const [passage, setPassage] = useState<SavedPassage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [stage, setStage] = useState(0);
  const [hiddenWords, setHiddenWords] = useState<number[]>([]);
  const [currentWord, setCurrentWord] = useState(0);
  const [isTypingFocused, setIsTypingFocused] = useState(false);
  const [answers, setAnswers] = useState<Record<number, boolean>>({});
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

  const words = passage?.text?.match(/\S+/g) ?? [];

  // Randomize which words are hidden while keeping Scripture in its original order.
  function shuffleWords(nextStage: number) {
    const count = Math.ceil((words.length * STAGES[nextStage]) / 100);

    const indices = words.map((_, index) => index);

    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }

    setHiddenWords(indices.slice(0, count));
    setHiddenWords(indices.slice(0, count));
    setCurrentWord(0);
    setAnswers({});
    inputRef.current?.focus();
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

  // Each keystroke checks one word's first alphanumeric character and advances the cursor.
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

  useEffect(() => {
    if (!loading && !error && passage && currentWord === 0) {
      inputRef.current?.focus();
    }
  }, [loading, error, passage, stage, words.length]);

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
        <h1>Progressive Recall</h1>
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
          <span>{STAGES[stage]}% hidden</span>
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
            disabled={currentWord >= words.length}
          />

          {words.map((word, index) => {
            const hidden = hiddenWords.includes(index);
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
                ) : hidden ? (
                  <>
                    <span className="recall-word-measure" aria-hidden="true">
                      {word}
                    </span>
                    <span
                      className="recall-hidden-placeholder"
                      aria-label="Hidden word"
                    />
                  </>
                ) : (
                  <span className="recall-word-untyped">{word}</span>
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

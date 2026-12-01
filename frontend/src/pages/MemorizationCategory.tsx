import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { bibleBooks } from "../data/BibleBooks";
import type { SavedPassage } from "../components/SavedPassageList";

interface MemorizationProgress {
  id: number;
  savedPassageId: number;
  status: string;
  successfulDays: number;
  needsRefreshing: boolean;
  nextReviewAt: string | null;
}

const categories: Record<string, { title: string; description: string }> = {
  learning: {
    title: "Learning",
    description: "Passages you are beginning to memorize.",
  },
  practicing: {
    title: "Practicing",
    description: "Keep practicing until you have five successful days.",
  },
  mastered: {
    title: "Mastered",
    description: "Passages you have committed to memory.",
  },
  refreshing: {
    title: "Needs Refreshing",
    description: "Passages that are ready for another review.",
  },
};

export default function MemorizationCategory() {
  const { category } = useParams();
  const navigate = useNavigate();

  const [progress, setProgress] = useState<MemorizationProgress[]>([]);
  const [passages, setPassages] = useState<SavedPassage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        // Progress supplies status and review dates. Saved passages supply Scripture and references.
        const [progressResponse, passagesResponse] = await Promise.all([
          fetch("/api/memorization", { credentials: "include" }),
          fetch("/api/saved-passages", { credentials: "include" }),
        ]);

        if (!progressResponse.ok || !passagesResponse.ok) {
          throw new Error();
        }

        setProgress(await progressResponse.json());
        setPassages(await passagesResponse.json());
      } catch {
        setError("Unable to load your memorization passages.");
      } finally {
        setLoading(false);
      }
    }

    void loadData();
  }, []);

  const now = new Date();

  const filtered = progress.filter((item) => {
    const dueForReview =
      item.status === "mastered" &&
      (item.needsRefreshing ||
        (item.nextReviewAt !== null && new Date(item.nextReviewAt) <= now));

    if (category === "refreshing") return dueForReview;
    if (category === "mastered") {
      return item.status === "mastered" && !dueForReview;
    }

    return item.status === category;
  });

  const searched = filtered.filter((item) => {
    const passage = passages.find(
      (passage) => passage.id === item.savedPassageId,
    );

    if (!passage) return false;

    const query = searchQuery.trim().toLowerCase();

    return (
      formatReference(passage).toLowerCase().includes(query) ||
      passage.text?.toLowerCase().includes(query) ||
      passage.translation.toLowerCase().includes(query)
    );
  });

  function formatReference(passage: SavedPassage) {
    const book = bibleBooks.find((book) => book.id === passage.book);
    const name = book?.name ?? passage.book;

    if (passage.startChapter === passage.endChapter) {
      if (passage.startVerse === passage.endVerse) {
        return `${name} ${passage.startChapter}:${passage.startVerse}`;
      }

      return `${name} ${passage.startChapter}:${passage.startVerse}–${passage.endVerse}`;
    }

    return `${name} ${passage.startChapter}:${passage.startVerse}–${passage.endChapter}:${passage.endVerse}`;
  }

  const categoryInfo = categories[category ?? ""];

  if (!categoryInfo) {
    return <p>Category not found.</p>;
  }

  return (
    <main className="my-verses-page">
      <div className="my-verses-container">
        <h1>{categoryInfo.title}</h1>
        <p>{categoryInfo.description}</p>

        {loading && <p>Loading passages...</p>}
        {error && <p role="alert">{error}</p>}

        {!loading && !error && (
          <>
            <input
              type="search"
              className="memory-category-search"
              placeholder="Search passages..."
              aria-label="Search memorization passages"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />

            <button
              type="button"
              className="saved-verses-back"
              onClick={() => navigate("/memorization")}
            >
              ← Back to My Memory
            </button>

            <div className="memory-category-list">
              {searched.length === 0 && (
                <p>
                  {searchQuery.trim()
                    ? "No passages match your search."
                    : "No passages in this category yet."}
                </p>
              )}

              {searched.map((item) => {
                const passage = passages.find(
                  (passage) => passage.id === item.savedPassageId,
                );

                if (!passage) return null;

                const percentage = Math.min(
                  (item.successfulDays / 5) * 100,
                  100,
                );

                return (
                  <button
                    key={item.id}
                    type="button"
                    className="memory-category-passage"
                    onClick={() =>
                      navigate(`/memorization/${item.savedPassageId}`)
                    }
                  >
                    <div className="memory-category-heading">
                      <h2>{formatReference(passage)}</h2>
                      <span>{passage.translation}</span>
                    </div>

                    {passage.text && (
                      <p className="memory-category-preview">{passage.text}</p>
                    )}

                    {category === "learning" || category === "practicing" ? (
                      <>
                        <div className="memory-category-progress-label">
                          <span>
                            {item.successfulDays} of 5 successful days
                          </span>
                          <span>{percentage}%</span>
                        </div>

                        <div className="memory-category-progress-bar">
                          <div style={{ width: `${percentage}%` }} />
                        </div>
                      </>
                    ) : (
                      <p
                        className={`memory-category-status ${
                          category === "refreshing"
                            ? "memory-category-status-due"
                            : ""
                        }`}
                      >
                        {category === "refreshing"
                          ? "Review due"
                          : item.nextReviewAt
                            ? `Next review: ${new Date(
                                item.nextReviewAt,
                              ).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}`
                            : "Mastered"}
                      </p>
                    )}

                    <span className="memory-category-continue">
                      Continue memorizing →
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

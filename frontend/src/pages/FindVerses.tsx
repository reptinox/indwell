import { useState } from "react";
import { bibleBooks } from "../data/BibleBooks";
import { useAuth } from "../auth/AuthContext";
import SavePassageDialog from "../components/SavePassageDialog";
import FolderCard from "../components/FolderCard";
import { useNavigate, useParams } from "react-router-dom";

interface SearchResult {
  id: string;
  reference: string;
  text: string;
}

function FindVerses() {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [lastSearch, setLastSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const { user } = useAuth();
  const preferredTranslation = user?.preferredTranslation ?? "NIV";
  const [resultsTranslation, setResultsTranslation] =
    useState(preferredTranslation);
  const [verseToSave, setVerseToSave] = useState<SearchResult | null>(null);
  const navigate = useNavigate();
  const { topic } = useParams<{ topic: string }>();
  const topicTitles: Record<string, string> = {
    anxiety: "Anxiety",
    strength: "Strength",
    hope: "Hope",
    faith: "Faith",
    prayer: "Prayer",
    wisdom: "Wisdom",
  };

  async function searchBible() {
    const response = await fetch(
      `/api/bible/search?q=${encodeURIComponent(search)}&offset=0&translation=${encodeURIComponent(preferredTranslation)}`,
    );

    if (!response.ok) {
      throw new Error("Unable to search Scripture.");
    }

    const data = await response.json();
    const newVerses = data.data.verses;

    setResults(newVerses);
    setLastSearch(search);
    setResultsTranslation(preferredTranslation);
    setHasSearched(true);
    setOffset(10);
    setHasMore(newVerses.length === 10);
  }

  // Paginate the submitted query and translation even if the search draft has changed.
  async function loadMore() {
    const response = await fetch(
      `/api/bible/search?q=${encodeURIComponent(lastSearch)}&offset=${offset}&translation=${encodeURIComponent(resultsTranslation)}`,
    );

    if (!response.ok) {
      throw new Error("Unable to load more verses.");
    }

    const data = await response.json();
    const newVerses = data.data.verses;

    setResults((currentResults) => {
      const newUniqueVerses = newVerses.filter(
        (newVerse: SearchResult) =>
          !currentResults.some(
            (currentVerse) => currentVerse.id === newVerse.id,
          ),
      );

      return [...currentResults, ...newUniqueVerses];
    });

    setOffset((currentOffset) => currentOffset + 10);
    setHasMore(newVerses.length === 10);
  }

  function formatReference(verse: SearchResult) {
    const parts = verse.id.split(".");

    const bookId = parts[0];
    const chapter = parts[1];
    const verseNumber = parts[2];

    const book = bibleBooks.find((book) => book.id === bookId);

    if (!book) return verse.reference;

    return `${book.name} ${chapter}:${verseNumber}`;
  }

  if (topic && topicTitles[topic]) {
    return (
      <main className="find-page">
        <section className="find-heading">
          <h1>{topicTitles[topic]}</h1>
          <p>Browse Scripture by topic.</p>
        </section>

        <section className="no-search-results">
          <h2>Curated Verses Coming Soon</h2>
          <p>
            We're preparing a collection of Scripture passages for this topic.
            Check back soon!
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="find-page">
      <section className="find-heading">
        <h1>Find Verses</h1>
        <p>Search for a word, phrase, or reference.</p>
      </section>

      <form
        className="find-search"
        onSubmit={(event) => {
          event.preventDefault();
          searchBible();
        }}
      >
        <input
          type="text"
          placeholder="Search Scripture..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <button type="submit">Search</button>
      </form>

      {/* Search Results */}
      {hasSearched && results.length > 0 && (
        <section className="search-results">
          <div className="search-results-heading">
            <h2>Search Results for "{lastSearch}"</h2>
            <span>{resultsTranslation}</span>
          </div>

          <div className="search-results-list">
            {results.map((verse) => (
              <div className="search-result-card" key={verse.id}>
                <div className="search-result-content">
                  <h3>{formatReference(verse)}</h3>
                  <p>{verse.text}</p>
                </div>

                <button
                  className="search-result-add"
                  type="button"
                  aria-label={`Save ${verse.reference}`}
                  onClick={() => setVerseToSave(verse)}
                >
                  +
                </button>
              </div>
            ))}
          </div>

          {hasMore && (
            <button
              className="load-more-button"
              type="button"
              onClick={loadMore}
            >
              Load More
            </button>
          )}
        </section>
      )}

      {/* No Search Results */}
      {hasSearched && results.length === 0 && (
        <section className="no-search-results">
          <h2>No results for "{lastSearch}"</h2>

          <p>Try another word, phrase, or Scripture reference.</p>
        </section>
      )}

      {!hasSearched && (
        <section className="find-topics">
          <h2>Browse by Topic</h2>

          <div className="verse-folder-grid">
            {[
              { title: "Anxiety", path: "/find/anxiety", color: "#C58E9D" },
              { title: "Strength", path: "/find/strength", color: "#BD8976" },
              { title: "Hope", path: "/find/hope", color: "#A194C4" },
              { title: "Faith", path: "/find/faith", color: "#79927C" },
              { title: "Prayer", path: "/find/prayer", color: "#C5A064" },
              { title: "Wisdom", path: "/find/wisdom", color: "#829CC1" },
            ].map((topic) => (
              <FolderCard
                key={topic.title}
                name={topic.title}
                color={topic.color}
                onClick={() => navigate(topic.path)}
              />
            ))}
          </div>
        </section>
      )}

      {verseToSave && (
        <SavePassageDialog
          verseId={verseToSave.id}
          reference={formatReference(verseToSave)}
          translation={resultsTranslation}
          onClose={() => setVerseToSave(null)}
        />
      )}
    </main>
  );
}

export default FindVerses;

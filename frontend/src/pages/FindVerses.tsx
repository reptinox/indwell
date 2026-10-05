import TopicCard from '../components/TopicCard'
import { useState } from 'react'
import { bibleBooks } from "../data/BibleBooks"

interface SearchResult {
  id: string
  reference: string
  text: string
}

function FindVerses() {
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [lastSearch, setLastSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)

  
  
  async function searchBible() {
    const response = await fetch(
        `https://localhost:7277/api/bible/search?q=${encodeURIComponent(search)}&offset=0`
    )

    const data = await response.json()

    setResults(data.data.verses)
    setLastSearch(search)
    setHasSearched(true)
    setOffset(10)
    const newVerses = data.data.verses
    setHasMore(newVerses.length === 10)
  }

  async function loadMore() {
    const response = await fetch(
      `https://localhost:7277/api/bible/search?q=${encodeURIComponent(lastSearch)}&offset=${offset}`
    )

    const data = await response.json()
    const newVerses = data.data.verses

    setResults((currentResults) => {
      const newUniqueVerses = newVerses.filter(
        (newVerse: SearchResult) =>
          !currentResults.some(
            (currentVerse) => currentVerse.id === newVerse.id
          )
      )

      return [
        ...currentResults,
        ...newUniqueVerses
      ]
    })

    setOffset((currentOffset) => currentOffset + 10)
    setHasMore(newVerses.length === 10)
  }

  function formatReference(verse: SearchResult) {
    const parts = verse.id.split(".")

    const bookId = parts[0]
    const chapter = parts[1]
    const verseNumber = parts[2]

    const book = bibleBooks.find(
      (book) => book.id === bookId
    )

    if (!book) return verse.reference

    return `${book.name} ${chapter}:${verseNumber}`
  }

  return (
    <main className="find-page">

      <section className="find-heading">
        <h1>Find Verses</h1>
        <p>
          Search for a word, phrase, or reference.
        </p>
      </section>

      <form
        className="find-search"
        onSubmit={(event) => {
          event.preventDefault()
          searchBible()
        }}
      >
        <input
          type="text"
          placeholder="Search Scripture..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <button type="submit">
          Search
        </button>
      </form>

      {/* Search Results */}
      {hasSearched && results.length > 0 && (
        <section className="search-results">

          <div className="search-results-heading">
            <h2>Search Results for "{lastSearch}"</h2>
            <span>NIV</span>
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
                  aria-label={`Add ${verse.reference}`}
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

          <p>
            Try another word, phrase, or Scripture reference.
          </p>
        </section>
      )}

      {!hasSearched && (
        <section className="find-topics">
          <h2>Browse by Topic</h2>

          <section className="topic-card-grid">
            <TopicCard
                title="Anxiety"
                description="Find peace and truth in moments of worry and fear."
                path="/find/anxiety"
            />

            <TopicCard
                title="Strength"
                description="Find encouragement and strength for difficult moments."
                path="/find/strength"
            />

            <TopicCard
                title="Hope"
                description="Hold onto God's promises through every season."
                path="/find/hope"
            />

            <TopicCard
                title="Faith"
                description="Grow in trust and confidence in God."
                path="/find/faith"
            />

            <TopicCard
                title="Prayer"
                description="Find Scripture to guide and encourage your prayer life."
                path="/find/prayer"
            />

            <TopicCard
                title="Wisdom"
                description="Find biblical wisdom and guidance for everyday life."
                path="/find/wisdom"
            />
            </section>
          </section>
      )}

    </main>
  )
}

export default FindVerses
import TopicCard from '../components/TopicCard'
import { useState } from 'react'

interface SearchResult {
  id: string
  reference: string
  text: string
}

function FindVerses() {
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  
  async function searchBible() {
    const response = await fetch(
        `https://localhost:7277/api/bible/search?q=${encodeURIComponent(search)}`
    )

    const data = await response.json()

    console.log(data)
    setResults(data.data.verses)
  }

  return (
    <main className="find-page">

      <section className="find-heading">
        <h1>Find Verses</h1>
        <p>
          Search for a word, phrase, or reference.
        </p>
      </section>

      <section className="find-search">
        <input
          type="text"
          placeholder="Search Scripture..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <button type="button" onClick={searchBible}>
          Search
        </button>
      </section>

      {results.length > 0 && (
        <section className="search-results">
            <h2>Search Results</h2>

            {results.map((verse) => (
            <div className="search-result" key={verse.id}>
                <h3>{verse.reference}</h3>
                <p>{verse.text}</p>
            </div>
            ))}
        </section>
      )}

      <section className="find-topics">
        <h2>Browse by Topic</h2>
      </section>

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

    </main>
  )
}

export default FindVerses
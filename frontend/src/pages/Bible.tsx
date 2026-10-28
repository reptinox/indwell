import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { saveLastReadPassage } from '../services/lastReadService'
import { bibleBooks, type BibleBook } from '../data/BibleBooks'

function Bible() {
  const [selectedBook, setSelectedBook] = useState<BibleBook | null>(null)
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null)
  const [displayedBook, setDisplayedBook] = useState<BibleBook | null>(null)
  const [displayedChapter, setDisplayedChapter] = useState<number | null>(null)
  const [passage, setPassage] = useState("")
  const passageRef = useRef<HTMLHeadingElement>(null)
  const { user, loading: authLoading, updateUser } = useAuth()
  const preferredTranslation = user?.preferredTranslation ?? "NIV"
  const [chapterLoading, setChapterLoading] = useState(false)
  const [chapterError, setChapterError] = useState("")
  const restoredKey = useRef<string | null>(null)
  const requestId = useRef(0)

  const oldTestament = bibleBooks.filter(
    (book) => book.testament === "Old"
  )

  const newTestament = bibleBooks.filter(
    (book) => book.testament === "New"
  )

  async function loadChapter(
    book: BibleBook,
    chapter: number,
    savePosition = true,
    scrollToPassage = true
    ) {
    const currentRequest = ++requestId.current
    const chapterId = `${book.id}.${chapter}`

    setChapterLoading(true)
    setChapterError("")

    try {
        const response = await fetch(
        `/api/bible/chapter?chapterId=${encodeURIComponent(chapterId)}&translation=${encodeURIComponent(preferredTranslation)}`
        )

        if (!response.ok) {
        throw new Error("Unable to load Bible chapter.")
        }

        const data = await response.json()

        // Ignore an outdated request
        if (currentRequest !== requestId.current) return

        setPassage(data.data.content)
        setDisplayedBook(book)
        setDisplayedChapter(chapter)
        setSelectedBook(book)
        setSelectedChapter(chapter)

        if (savePosition) {
        try {
            const updatedUser = await saveLastReadPassage(book.id, chapter)

            if (currentRequest === requestId.current) {
            updateUser(updatedUser)
            }
        } catch {
            console.error("Unable to save reading position.")
        }
        }

        if (scrollToPassage) {
        setTimeout(() => {
            passageRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start"
            })
        }, 0)
        }
    } catch {
        if (currentRequest === requestId.current) {
        setChapterError("Unable to load this chapter. Please try again.")
        }
    } finally {
        if (currentRequest === requestId.current) {
        setChapterLoading(false)
        }
    }
    }

  useEffect(() => {
    if (authLoading || !user) return

    const key = `${user.id}:${preferredTranslation}`

    if (restoredKey.current === key) return

    restoredKey.current = key

    if (!user.lastReadBook || !user.lastReadChapter) return

    const book = bibleBooks.find(
        (book) => book.id === user.lastReadBook
    )

    if (!book) return

    void loadChapter(book, user.lastReadChapter, false, false)
  }, [authLoading, user, preferredTranslation])

  function changeChapter(direction: "previous" | "next") {
    if (!displayedBook || !displayedChapter) return

    const bookIndex = bibleBooks.findIndex(
        (book) => book.id === displayedBook.id
    )

    // Previous chapter
    if (direction === "previous") {
        if (displayedChapter > 1) {
        const newChapter = displayedChapter - 1

        setSelectedBook(displayedBook)
        setSelectedChapter(newChapter)
        loadChapter(displayedBook, newChapter)
        } else if (bookIndex > 0) {
        const previousBook = bibleBooks[bookIndex - 1]
        const newChapter = previousBook.chapters

        setSelectedBook(previousBook)
        setSelectedChapter(newChapter)
        loadChapter(previousBook, newChapter)
        }
    }

    // Next chapter
    if (direction === "next") {
        if (displayedChapter < displayedBook.chapters) {
        const newChapter = displayedChapter + 1

        setSelectedBook(displayedBook)
        setSelectedChapter(newChapter)
        loadChapter(displayedBook, newChapter)
        } else if (bookIndex < bibleBooks.length - 1) {
        const nextBook = bibleBooks[bookIndex + 1]

        setSelectedBook(nextBook)
        setSelectedChapter(1)
        loadChapter(nextBook, 1)
        }
    }
    }

  return (
    <main className="bible-page">
        {chapterLoading && (
          <p role="status">Loading chapter...</p>
        )}

        {chapterError && (
          <p role="alert">{chapterError}</p>
        )}

        <div
        className={`bible-reader ${
            displayedBook && displayedChapter ? "passage-open" : ""
        }`}
        >
      <section className="bible-selector">
        <div
            className={`bible-selector-slider ${
            selectedBook ? "show-chapters" : ""
            }`}
        >

            {/* Book Selection */}
            <div className="book-selection">
            <div className="testament-section">
                <h2>Old Testament</h2>

                <div className="book-grid">
                {oldTestament.map((book) => (
                    <button
                    key={book.id}
                    type="button"
                    onClick={() => setSelectedBook(book)}
                    >
                    {book.name}
                    </button>
                ))}
                </div>
            </div>

            <div className="testament-section">
                <h2>New Testament</h2>

                <div className="book-grid">
                {newTestament.map((book) => (
                    <button
                    key={book.id}
                    type="button"
                    onClick={() => setSelectedBook(book)}
                    >
                    {book.name}
                    </button>
                ))}
                </div>
            </div>
            </div>


            {/* Chapter Selection */}
            <div className="chapter-selection">
            {selectedBook && (
                <>
                <button
                    className="chapter-back"
                    type="button"
                    onClick={() => {
                        setSelectedBook(null)
                        setSelectedChapter(null)
                    }}
                    aria-label="Back to books"
                >
                    ←
                </button>

                <h1>{selectedBook.name}</h1>

                <div className="chapter-grid">
                    {Array.from(
                    { length: selectedBook.chapters },
                    (_, index) => index + 1
                    ).map((chapter) => (
                    <button
                        key={chapter}
                        type="button"
                        className={selectedChapter === chapter ? "selected" : ""}
                        onClick={() => {
                            setSelectedChapter(chapter)
                            loadChapter(selectedBook, chapter)
                        }}
                        >
                        {chapter}
                    </button>
                    ))}
                </div>
                </>
            )}
            </div>
        </div>
      </section>
      {displayedBook && displayedChapter && (
        <section className="bible-passage">
        <div className="bible-passage-heading">
          <h1 ref={passageRef}>
            {displayedBook.name} {displayedChapter}
          </h1>
          <span>{preferredTranslation}</span>
        </div>

        <div
          className="passage-text"
          dangerouslySetInnerHTML={{ __html: passage }}
        />
        <div className="chapter-navigation">
            <button
                type="button"
                onClick={() => changeChapter("previous")}
                disabled={
                displayedBook.id === bibleBooks[0].id &&
                displayedChapter === 1
                }
            >
                ← Previous
            </button>

            <button
                type="button"
                onClick={() => changeChapter("next")}
                disabled={
                displayedBook.id === bibleBooks[bibleBooks.length - 1].id &&
                displayedChapter === displayedBook.chapters
                }
            >
                Next →
            </button>
        </div>
        </section>
    )}

    </div>
    </main>
  )
}

export default Bible
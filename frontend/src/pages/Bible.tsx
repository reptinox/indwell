import { useRef, useState } from 'react'
import { bibleBooks, type BibleBook } from '../data/BibleBooks'

function Bible() {
  const [selectedBook, setSelectedBook] = useState<BibleBook | null>(null)
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null)
  const [displayedBook, setDisplayedBook] = useState<BibleBook | null>(null)
  const [displayedChapter, setDisplayedChapter] = useState<number | null>(null)
  const [passage, setPassage] = useState("")
  const passageRef = useRef<HTMLHeadingElement>(null)

  const oldTestament = bibleBooks.filter(
    (book) => book.testament === "Old"
  )

  const newTestament = bibleBooks.filter(
    (book) => book.testament === "New"
  )

  async function loadChapter(book: BibleBook, chapter: number) {
    const chapterId = `${book.id}.${chapter}`

    const response = await fetch(
        `https://localhost:7277/api/bible/chapter?chapterId=${chapterId}`
    )

    const data = await response.json()

    console.log(data)

    setPassage(data.data.content)
    setDisplayedBook(book)
    setDisplayedChapter(chapter)

    setTimeout(() => {
        passageRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start"
        })
    }, 0)
  }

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
        <h1 ref={passageRef}>
            {displayedBook.name} {displayedChapter}
        </h1>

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
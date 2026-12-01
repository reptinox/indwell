import { useEffect, useRef, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { saveLastReadPassage } from "../services/lastReadService";
import { bibleBooks, type BibleBook } from "../data/BibleBooks";
import SavePassageDialog from "../components/SavePassageDialog";

function Bible() {
  // Keep the picker independent so browsing books leaves the loaded chapter visible.
  const [selectedBook, setSelectedBook] = useState<BibleBook | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | null>(null);
  const [displayedBook, setDisplayedBook] = useState<BibleBook | null>(null);
  const [displayedChapter, setDisplayedChapter] = useState<number | null>(null);
  const [passage, setPassage] = useState("");
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [mobileSelectorOpen, setMobileSelectorOpen] = useState(false);
  const passageTextRef = useRef<HTMLDivElement>(null);
  const passageRef = useRef<HTMLHeadingElement>(null);
  const { user, loading: authLoading, updateUser } = useAuth();
  const preferredTranslation = user?.preferredTranslation ?? "NIV";
  const [chapterLoading, setChapterLoading] = useState(false);
  const [chapterError, setChapterError] = useState("");
  const restoredKey = useRef<string | null>(null);
  const requestId = useRef(0);

  const oldTestament = bibleBooks.filter((book) => book.testament === "Old");

  const newTestament = bibleBooks.filter((book) => book.testament === "New");

  async function loadChapter(
    book: BibleBook,
    chapter: number,
    savePosition = true,
    scrollToPassage = true,
  ) {
    const currentRequest = ++requestId.current;
    const chapterId = `${book.id}.${chapter}`;

    setChapterLoading(true);
    setChapterError("");

    try {
      const response = await fetch(
        `/api/bible/chapter?chapterId=${encodeURIComponent(chapterId)}&translation=${encodeURIComponent(preferredTranslation)}`,
      );

      if (!response.ok) {
        throw new Error("Unable to load Bible chapter.");
      }

      const data = await response.json();

      // A slow response must not replace a chapter requested more recently.
      if (currentRequest !== requestId.current) return;

      setPassage(data.data.content);
      setSelectedVerses([]);
      setDisplayedBook(book);
      setDisplayedChapter(chapter);
      setSelectedBook(book);
      setSelectedChapter(chapter);

      if (savePosition) {
        try {
          const updatedUser = await saveLastReadPassage(book.id, chapter);

          if (currentRequest === requestId.current) {
            updateUser(updatedUser);
          }
        } catch {
          console.error("Unable to save reading position.");
        }
      }

      if (scrollToPassage) {
        // Defer scrolling so the chapter heading has a chance to render.
        setTimeout(() => {
          passageRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }, 0);
      }
    } catch {
      if (currentRequest === requestId.current) {
        setChapterError("Unable to load this chapter. Please try again.");
      }
    } finally {
      if (currentRequest === requestId.current) {
        setChapterLoading(false);
      }
    }
  }

  // Key restoration by account and translation so saving progress does not reload the chapter.
  useEffect(() => {
    if (authLoading || !user) return;

    const key = `${user.id}:${preferredTranslation}`;

    if (restoredKey.current === key) return;

    restoredKey.current = key;

    if (!user.lastReadBook || !user.lastReadChapter) return;

    const book = bibleBooks.find((book) => book.id === user.lastReadBook);

    if (!book) return;

    void loadChapter(book, user.lastReadChapter, false, false);
  }, [authLoading, user, preferredTranslation]);

  // The provider marks verse numbers in the HTML. 
  // Map a text click to the preceding marker.
  function getClickedVerse(
    event: React.MouseEvent<HTMLDivElement>,
  ): number | null {
    const container = passageTextRef.current;
    if (!container) return null;

    const markers = Array.from(
      container.querySelectorAll<HTMLElement>("[data-sid][data-number]"),
    );

    const target = event.target as HTMLElement;

    // Clicking directly on a verse number.
    const directMarker = target.closest<HTMLElement>("[data-sid][data-number]");

    if (directMarker) {
      return Number(directMarker.dataset.number);
    }

    const range = document.caretRangeFromPoint(event.clientX, event.clientY);
    if (!range || !container.contains(range.startContainer)) return null;

    let clickedVerse: number | null = null;

    for (const marker of markers) {
      const markerRange = document.createRange();
      markerRange.selectNode(marker);

      if (markerRange.compareBoundaryPoints(Range.END_TO_START, range) <= 0) {
        clickedVerse = Number(marker.dataset.number);
      } else {
        break;
      }
    }

    return clickedVerse;
  }

  // Keep the selection contiguous because the save dialog accepts a single range.
  function selectVerse(verseNumber: number) {
    setSelectedVerses((current) => {
      if (current.length === 0) {
        return [verseNumber];
      }

      const start = Math.min(...current);
      const end = Math.max(...current);

      // Clicking the only selected verse clears everything.
      if (start === end && verseNumber === start) {
        return [];
      }

      // Clicking the top endpoint leaves only the bottom.
      if (verseNumber === start) {
        return [end];
      }

      // Clicking the bottom endpoint leaves only the top.
      if (verseNumber === end) {
        return [start];
      }

      let from: number;
      let to: number;

      if (verseNumber < start) {
        // Extend the selection upward, keeping the bottom.
        from = verseNumber;
        to = end;
      } else {
        // Adjust the bottom endpoint, keeping the top.
        from = start;
        to = verseNumber;
      }

      return Array.from({ length: to - from + 1 }, (_, index) => from + index);
    });
  }

  // Rebuild the highlight when the provider HTML changes because DOM ranges use chapter nodes.
  useEffect(() => {
    const container = passageTextRef.current;

    CSS.highlights.delete("selected-bible-verses");

    if (!container || selectedVerses.length === 0) return;
    if (!("Highlight" in window) || !CSS.highlights) return;

    const markers = Array.from(
      container.querySelectorAll<HTMLElement>("[data-sid][data-number]"),
    );

    if (markers.length === 0) return;

    const firstVerse = Math.min(...selectedVerses);
    const lastVerse = Math.max(...selectedVerses);

    const startIndex = markers.findIndex(
      (marker) => Number(marker.dataset.number) === firstVerse,
    );

    const endIndex = markers.findIndex(
      (marker) => Number(marker.dataset.number) === lastVerse,
    );

    if (startIndex === -1 || endIndex === -1) return;

    const range = document.createRange();

    // Start at the first selected verse number.
    range.setStartBefore(markers[startIndex]);

    // End just before the next verse, or at the end of the chapter.
    if (endIndex + 1 < markers.length) {
      range.setEndBefore(markers[endIndex + 1]);
    } else {
      range.setEnd(container, container.childNodes.length);
    }

    // Split the highlight around the provider's primary section headings.
    const headings = Array.from(
      container.querySelectorAll<HTMLElement>("p.s1"),
    );

    const ranges: Range[] = [];
    let startNode = range.startContainer;
    let startOffset = range.startOffset;

    for (const heading of headings) {
      const headingStart = document.createRange();
      headingStart.setStartBefore(heading);
      headingStart.collapse(true);

      const headingEnd = document.createRange();
      headingEnd.setStartAfter(heading);
      headingEnd.collapse(true);

      // Skip headings outside the selected range.
      if (
        range.comparePoint(heading, 0) === -1 ||
        range.comparePoint(heading, heading.childNodes.length) === 1
      ) {
        continue;
      }

      const beforeHeading = document.createRange();
      beforeHeading.setStart(startNode, startOffset);
      beforeHeading.setEndBefore(heading);

      if (!beforeHeading.collapsed) {
        ranges.push(beforeHeading);
      }

      startNode = headingEnd.startContainer;
      startOffset = headingEnd.startOffset;
    }

    const remaining = document.createRange();
    remaining.setStart(startNode, startOffset);
    remaining.setEnd(range.endContainer, range.endOffset);

    if (!remaining.collapsed) {
      ranges.push(remaining);
    }

    const highlight = new Highlight(...ranges);
    CSS.highlights.set("selected-bible-verses", highlight);

    return () => {
      CSS.highlights.delete("selected-bible-verses");
    };
  }, [selectedVerses, passage]);

  // At a book boundary, continue into the adjacent book in canon order.
  function changeChapter(direction: "previous" | "next") {
    if (!displayedBook || !displayedChapter) return;

    const bookIndex = bibleBooks.findIndex(
      (book) => book.id === displayedBook.id,
    );

    if (direction === "previous") {
      if (displayedChapter > 1) {
        const newChapter = displayedChapter - 1;

        setSelectedBook(displayedBook);
        setSelectedChapter(newChapter);
        loadChapter(displayedBook, newChapter);
      } else if (bookIndex > 0) {
        const previousBook = bibleBooks[bookIndex - 1];
        const newChapter = previousBook.chapters;

        setSelectedBook(previousBook);
        setSelectedChapter(newChapter);
        loadChapter(previousBook, newChapter);
      }
    }

    if (direction === "next") {
      if (displayedChapter < displayedBook.chapters) {
        const newChapter = displayedChapter + 1;

        setSelectedBook(displayedBook);
        setSelectedChapter(newChapter);
        loadChapter(displayedBook, newChapter);
      } else if (bookIndex < bibleBooks.length - 1) {
        const nextBook = bibleBooks[bookIndex + 1];

        setSelectedBook(nextBook);
        setSelectedChapter(1);
        loadChapter(nextBook, 1);
      }
    }
  }

  return (
    <main className="bible-page">
      <div className="bible-mobile-header">
        <button
          type="button"
          className="bible-mobile-selector-button"
          onClick={() => setMobileSelectorOpen((open) => !open)}
          aria-expanded={mobileSelectorOpen}
          aria-controls="bible-book-selector"
        >
          {displayedBook && displayedChapter
            ? `${displayedBook.name} ${displayedChapter}`
            : "Select Passage"}
          <svg
            className={`bible-mobile-chevron ${mobileSelectorOpen ? "open" : ""}`}
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>

        <span className="bible-mobile-translation">{preferredTranslation}</span>
      </div>

      {chapterLoading && <p role="status">Loading chapter...</p>}

      {chapterError && <p role="alert">{chapterError}</p>}

      <div
        className={`bible-reader ${
          displayedBook && displayedChapter ? "passage-open" : ""
        }`}
      >
        <section
          id="bible-book-selector"
          className={`bible-selector ${
            mobileSelectorOpen ? "mobile-open" : ""
          }`}
        >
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
                      setSelectedBook(null);
                      setSelectedChapter(null);
                    }}
                    aria-label="Back to books"
                  >
                    ←
                  </button>

                  <h1>{selectedBook.name}</h1>

                  <div className="chapter-grid">
                    {Array.from(
                      { length: selectedBook.chapters },
                      (_, index) => index + 1,
                    ).map((chapter) => (
                      <button
                        key={chapter}
                        type="button"
                        className={
                          selectedChapter === chapter ? "selected" : ""
                        }
                        onClick={() => {
                          setSelectedChapter(chapter);
                          setMobileSelectorOpen(false);
                          void loadChapter(selectedBook, chapter);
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
              ref={passageTextRef}
              className="passage-text"
              dangerouslySetInnerHTML={{ __html: passage }}
              onClick={(event) => {
                const verseNumber = getClickedVerse(event);

                if (verseNumber !== null) {
                  selectVerse(verseNumber);
                }
              }}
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

      {selectedVerses.length > 0 && displayedBook && displayedChapter && (
        <div className="bible-selection-bar">
          <div className="bible-selection-bar-content">
            <span>
              {displayedBook.name} {displayedChapter}:
              {Math.min(...selectedVerses)}
              {selectedVerses.length > 1
                ? `–${Math.max(...selectedVerses)}`
                : ""}
            </span>

            <button
              type="button"
              className="bible-selection-save"
              onClick={() => setShowSaveDialog(true)}
            >
              Add to My Verses
            </button>

            <button
              type="button"
              className="bible-selection-clear"
              onClick={() => setSelectedVerses([])}
              aria-label="Clear selection"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {showSaveDialog &&
        selectedVerses.length > 0 &&
        displayedBook &&
        displayedChapter && (
          <SavePassageDialog
            verseId={`${displayedBook.id}.${displayedChapter}.${Math.min(...selectedVerses)}`}
            endVerse={Math.max(...selectedVerses)}
            reference={`${displayedBook.name} ${displayedChapter}:${Math.min(...selectedVerses)}${
              selectedVerses.length > 1 ? `–${Math.max(...selectedVerses)}` : ""
            }`}
            translation={preferredTranslation}
            onClose={() => setShowSaveDialog(false)}
            onSaved={() => {
              setSelectedVerses([]);
            }}
          />
        )}
    </main>
  );
}

export default Bible;

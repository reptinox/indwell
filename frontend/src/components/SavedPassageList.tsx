import { useEffect, useMemo, useRef, useState } from "react";
import { bibleBooks } from "../data/BibleBooks";
import type { VerseFolder } from "./FolderForm";
import { useNavigate } from "react-router-dom";

export interface SavedPassage {
  id: number;
  book: string;
  startChapter: number;
  startVerse: number;
  endChapter: number;
  endVerse: number;
  translation: string;
  folderIds: number[];
  text: string | null;
}

interface SavedPassageListProps {
  passages: SavedPassage[];
  onPassageDeleted: (passageId: number) => void;
  onFoldersChanged: (passageId: number, folderIds: number[]) => void;
  folderId?: number;
}

export default function SavedPassageList({
  passages,
  onPassageDeleted,
  onFoldersChanged,
  folderId,
}: SavedPassageListProps) {
  const [search, setSearch] = useState("");
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [managingPassage, setManagingPassage] = useState<SavedPassage | null>(
    null,
  );
  const [deletingPassage, setDeletingPassage] = useState<SavedPassage | null>(
    null,
  );
  const [memorizingPassage, setMemorizingPassage] =
    useState<SavedPassage | null>(null);
  const [startedPassageIds, setStartedPassageIds] = useState<number[]>([]);
  const [startingMemorization, setStartingMemorization] = useState(false);
  const [folders, setFolders] = useState<VerseFolder[]>([]);
  const [selectedFolders, setSelectedFolders] = useState<number[]>([]);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    // Match progress to saved passage IDs so the action can offer Start or Continue.
    async function loadMemorizationProgress() {
      try {
        const response = await fetch("/api/memorization", {
          credentials: "include",
        });

        if (!response.ok) throw new Error();

        const progress: { savedPassageId: number }[] = await response.json();

        setStartedPassageIds(progress.map((item) => item.savedPassageId));
      } catch {
        setError("Unable to load memorization progress.");
      }
    }

    void loadMemorizationProgress();
  }, []);

  useEffect(() => {
    if (openMenuId === null) return;

    function handleOutsideClick(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setOpenMenuId(null);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [openMenuId]);

  function formatReference(passage: SavedPassage) {
    const book = bibleBooks.find((item) => item.id === passage.book);
    const bookName = book?.name ?? passage.book;
    const start = `${passage.startChapter}:${passage.startVerse}`;

    if (
      passage.startChapter === passage.endChapter &&
      passage.startVerse === passage.endVerse
    ) {
      return `${bookName} ${start}`;
    }

    if (passage.startChapter === passage.endChapter) {
      return `${bookName} ${start}–${passage.endVerse}`;
    }

    return `${bookName} ${start}–${passage.endChapter}:${passage.endVerse}`;
  }

  const filteredPassages = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return passages;

    return passages.filter(
      (passage) =>
        formatReference(passage).toLowerCase().includes(query) ||
        (passage.text ?? "").toLowerCase().includes(query) ||
        passage.translation.toLowerCase().includes(query),
    );
  }, [passages, search]);

  async function openFolderManager(passage: SavedPassage) {
    setOpenMenuId(null);
    setManagingPassage(passage);
    setSelectedFolders([...passage.folderIds]);
    setLoadingFolders(true);
    setError("");

    try {
      const response = await fetch("/api/verse-folders", {
        credentials: "include",
      });

      if (!response.ok) throw new Error();

      const data: VerseFolder[] = await response.json();
      setFolders(data);
    } catch {
      setError("Unable to load folders. Please try again.");
    } finally {
      setLoadingFolders(false);
    }
  }

  function toggleFolder(id: number) {
    setSelectedFolders((current) =>
      current.includes(id)
        ? current.filter((folderId) => folderId !== id)
        : [...current, id],
    );
  }

  async function updateFolderAssignment(
    passageId: number,
    targetFolderId: number,
    method: "POST" | "DELETE",
  ) {
    const response = await fetch(
      `/api/saved-passages/${passageId}/folders/${targetFolderId}`,
      {
        method,
        credentials: "include",
        headers: { "X-Indwell-Request": "1" },
      },
    );

    if (!response.ok) throw new Error("Unable to update folder.");
  }

  async function saveFolderChanges() {
    if (!managingPassage || saving) return;

    setSaving(true);
    setError("");

    // The API updates one folder link per request. Send only the changes from the draft.
    const originalIds = managingPassage.folderIds;
    const additions = selectedFolders.filter((id) => !originalIds.includes(id));
    const removals = originalIds.filter((id) => !selectedFolders.includes(id));

    try {
      for (const id of additions) {
        await updateFolderAssignment(managingPassage.id, id, "POST");
      }

      for (const id of removals) {
        await updateFolderAssignment(managingPassage.id, id, "DELETE");
      }

      onFoldersChanged(managingPassage.id, [...selectedFolders]);
      setManagingPassage(null);
    } catch {
      setError("Unable to update folders. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function removeFromCurrentFolder(passage: SavedPassage) {
    if (folderId === undefined || saving) return;

    setOpenMenuId(null);
    setSaving(true);
    setError("");

    try {
      await updateFolderAssignment(passage.id, folderId, "DELETE");

      onFoldersChanged(
        passage.id,
        passage.folderIds.filter((id) => id !== folderId),
      );
    } catch {
      setError("Unable to remove this passage from the folder.");
    } finally {
      setSaving(false);
    }
  }

  async function deletePassage() {
    if (!deletingPassage || saving) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/saved-passages/${deletingPassage.id}`,
        {
          method: "DELETE",
          credentials: "include",
          headers: { "X-Indwell-Request": "1" },
        },
      );

      if (!response.ok) throw new Error();

      onPassageDeleted(deletingPassage.id);
      setDeletingPassage(null);
    } catch {
      setError("Unable to delete this passage. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function startMemorizing() {
    if (!memorizingPassage || startingMemorization) return;

    setStartingMemorization(true);
    setError("");

    try {
      const response = await fetch(
        `/api/memorization/${memorizingPassage.id}/start`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "X-Indwell-Request": "1",
          },
        },
      );

      if (!response.ok) throw new Error();

      const passageId = memorizingPassage.id;

      setStartedPassageIds((current) =>
        current.includes(passageId) ? current : [...current, passageId],
      );

      setMemorizingPassage(null);
      navigate(`/memorization/${passageId}`);
    } catch {
      setError("Unable to start memorizing. Please try again.");
    } finally {
      setStartingMemorization(false);
    }
  }

  return (
    <div className="saved-passage-list">
      <div className="saved-passage-search">
        <input
          type="search"
          placeholder="Search saved verses..."
          aria-label="Search saved verses"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <button
        type="button"
        className="saved-verses-back"
        onClick={() => navigate("/my-verses")}
      >
        ← Back to My Verses
      </button>

      {error && !managingPassage && !deletingPassage && (
        <p role="alert">{error}</p>
      )}

      {passages.length === 0 ? (
        <div className="saved-passage-empty">
          <h2>No saved verses yet</h2>
          <p>
            Find a verse you'd like to remember and save it to your collection.
          </p>
        </div>
      ) : filteredPassages.length === 0 ? (
        <div className="saved-passage-empty">
          <h2>No matching verses</h2>
          <p>Try searching for a different reference or phrase.</p>
        </div>
      ) : (
        <div className="saved-passage-cards">
          {filteredPassages.map((passage) => (
            <article
              className="saved-passage-card"
              key={passage.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                setOpenMenuId(null);
                setMemorizingPassage(passage);
              }}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;

                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  setOpenMenuId(null);
                  setMemorizingPassage(passage);
                }
              }}
            >
              <div className="saved-passage-card-heading">
                <h2>{formatReference(passage)}</h2>

                <div className="saved-passage-card-actions">
                  <span className="saved-passage-translation">
                    {passage.translation}
                  </span>

                  <div
                    className="saved-passage-menu-wrapper"
                    ref={openMenuId === passage.id ? menuRef : null}
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="saved-passage-menu-button"
                      aria-label={`Options for ${formatReference(passage)}`}
                      aria-expanded={openMenuId === passage.id}
                      onClick={() =>
                        setOpenMenuId((current) =>
                          current === passage.id ? null : passage.id,
                        )
                      }
                    >
                      ⋯
                    </button>

                    {openMenuId === passage.id && (
                      <div className="saved-passage-menu">
                        <button
                          type="button"
                          onClick={() => void openFolderManager(passage)}
                        >
                          Manage Folders
                        </button>

                        {folderId !== undefined && (
                          <button
                            type="button"
                            onClick={() =>
                              void removeFromCurrentFolder(passage)
                            }
                          >
                            Remove from Folder
                          </button>
                        )}

                        <button
                          type="button"
                          className="saved-passage-delete-option"
                          onClick={() => {
                            setOpenMenuId(null);
                            setError("");
                            setDeletingPassage(passage);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <p className="saved-passage-preview">
                {passage.text ?? "Scripture text is currently unavailable."}
              </p>
            </article>
          ))}
        </div>
      )}

      {managingPassage && (
        <div className="folder-modal-backdrop">
          <div
            className="folder-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="manage-folders-title"
          >
            <h2 id="manage-folders-title">Manage Folders</h2>
            <p>{formatReference(managingPassage)}</p>

            {loadingFolders ? (
              <p>Loading folders...</p>
            ) : (
              <div className="save-passage-folders">
                {folders.length === 0 && <p>No folders created yet.</p>}

                {folders.map((folder) => (
                  <label className="save-passage-folder" key={folder.id}>
                    <span
                      className="save-passage-folder-color"
                      style={{ backgroundColor: folder.color }}
                    />
                    <span className="save-passage-folder-name">
                      {folder.name}
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedFolders.includes(folder.id)}
                      onChange={() => toggleFolder(folder.id)}
                      disabled={saving}
                    />
                  </label>
                ))}
              </div>
            )}

            {error && <p role="alert">{error}</p>}

            <div className="folder-form-actions">
              <button
                type="button"
                disabled={saving}
                onClick={() => setManagingPassage(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || loadingFolders || Boolean(error)}
                onClick={() => void saveFolderChanges()}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingPassage && (
        <div className="folder-modal-backdrop">
          <div
            className="folder-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-passage-title"
          >
            <h2 id="delete-passage-title">Delete?</h2>
            <p>
              Remove {formatReference(deletingPassage)} from All Verses and
              every folder it's assigned to?
            </p>

            {error && <p role="alert">{error}</p>}

            <div className="folder-form-actions">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeletingPassage(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void deletePassage()}
              >
                {saving ? "Deleting..." : "Delete Passage"}
              </button>
            </div>
          </div>
        </div>
      )}

      {memorizingPassage && (
        <div className="folder-modal-backdrop">
          <div
            className="folder-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="start-memorizing-title"
          >
            <h2 id="start-memorizing-title">
              {startedPassageIds.includes(memorizingPassage.id)
                ? "Keep Memorizing?"
                : "Start Memorizing?"}
            </h2>

            <p>
              {startedPassageIds.includes(memorizingPassage.id)
                ? "Would you like to continue memorizing "
                : "Would you like to begin memorizing "}
              <strong>{formatReference(memorizingPassage)}</strong>?
            </p>

            {error && <p role="alert">{error}</p>}

            <div className="folder-form-actions memorization-confirm-actions">
              <button
                type="button"
                disabled={startingMemorization}
                onClick={() => setMemorizingPassage(null)}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={startingMemorization}
                onClick={() => void startMemorizing()}
              >
                {startingMemorization
                  ? "Loading..."
                  : startedPassageIds.includes(memorizingPassage.id)
                    ? "Keep Memorizing"
                    : "Start Memorizing"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

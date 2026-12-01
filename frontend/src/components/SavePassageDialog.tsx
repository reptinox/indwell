import { useEffect, useState } from "react";

interface VerseFolder {
  id: number;
  name: string;
  color: string;
}

interface SavePassageDialogProps {
  verseId: string;
  endVerse?: number;
  reference: string;
  translation: string;
  onClose: () => void;
  onSaved?: () => void;
}

export default function SavePassageDialog({
  verseId,
  endVerse,
  reference,
  translation,
  onClose,
  onSaved,
}: SavePassageDialogProps) {
  const [folders, setFolders] = useState<VerseFolder[]>([]);
  const [selectedFolders, setSelectedFolders] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadFolders() {
      try {
        const response = await fetch("/api/verse-folders", {
          credentials: "include",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load folders.");
        }

        const data: VerseFolder[] = await response.json();
        setFolders(data);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError("Unable to load folders. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadFolders();

    return () => controller.abort();
  }, []);

  function toggleFolder(folderId: number) {
    setSelectedFolders((current) =>
      current.includes(folderId)
        ? current.filter((id) => id !== folderId)
        : [...current, folderId],
    );
  }

  async function savePassage() {
    if (saving || loading) return;

    // Search supplies a single verse ID. The reader can also supply an end verse in the same chapter.
    const parts = verseId.split(".");

    if (parts.length !== 3) {
      setError("Invalid Scripture reference.");
      return;
    }

    const book = parts[0];
    const chapter = Number(parts[1]);
    const verse = Number(parts[2]);
    const lastVerse = endVerse ?? verse;

    if (
      !book ||
      !Number.isInteger(chapter) ||
      !Number.isInteger(verse) ||
      !Number.isInteger(lastVerse) ||
      chapter < 1 ||
      verse < 1 ||
      lastVerse < verse
    ) {
      setError("Invalid Scripture reference.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/saved-passages", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Indwell-Request": "1",
        },
        body: JSON.stringify({
          book,
          startChapter: chapter,
          startVerse: verse,
          endChapter: chapter,
          endVerse: lastVerse,
          translation,
          folderIds: selectedFolders,
        }),
      });

      if (!response.ok) {
        throw new Error("Unable to save passage.");
      }

      onSaved?.();
      onClose();
    } catch {
      setError("Unable to save this verse. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="folder-modal-backdrop">
      <div
        className="folder-modal save-passage-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-passage-title"
      >
        <h2 id="save-passage-title">Save Passage</h2>

        <div className="save-passage-reference">
          <strong>{reference}</strong>
          <span>{translation}</span>
        </div>

        <h3>Add to Folders</h3>
        <p className="save-passage-hint">
          Optional — passages are always saved to All Verses.
        </p>

        {loading ? (
          <p>Loading folders...</p>
        ) : folders.length === 0 && !error ? (
          <p className="save-passage-empty">
            You haven't created any folders yet.
          </p>
        ) : (
          <div className="save-passage-folders">
            {folders.map((folder) => (
              <label className="save-passage-folder" key={folder.id}>
                <span
                  className="save-passage-folder-color"
                  style={{ backgroundColor: folder.color }}
                />

                <span className="save-passage-folder-name">{folder.name}</span>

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

        {error && (
          <p className="folder-form-error" role="alert">
            {error}
          </p>
        )}

        <div className="folder-form-actions">
          <button type="button" onClick={onClose} disabled={saving}>
            Cancel
          </button>

          <button
            type="button"
            onClick={savePassage}
            disabled={saving || loading || Boolean(error)}
          >
            {saving ? "Saving..." : "Save Passage"}
          </button>
        </div>
      </div>
    </div>
  );
}

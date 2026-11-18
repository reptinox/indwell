import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import SavedPassageList, {
  type SavedPassage,
} from "../components/SavedPassageList";
import type { VerseFolder } from "../components/FolderForm";

function folderIdsForCurrentFolder(passage: SavedPassage, folderId: number) {
  return passage.folderIds.includes(folderId);
}

export default function FolderVerses() {
  const { id } = useParams<{ id: string }>();

  const folderId = Number(id);

  const [folder, setFolder] = useState<VerseFolder | null>(null);
  const [passages, setPassages] = useState<SavedPassage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadFolderVerses() {
      setLoading(true);
      setError("");

      if (!Number.isInteger(folderId) || folderId <= 0) {
        setError("Invalid folder.");
        setLoading(false);
        return;
      }

      try {
        const [foldersResponse, passagesResponse] = await Promise.all([
          fetch("/api/verse-folders", {
            credentials: "include",
            signal: controller.signal,
          }),
          fetch("/api/saved-passages", {
            credentials: "include",
            signal: controller.signal,
          }),
        ]);

        if (!foldersResponse.ok || !passagesResponse.ok) {
          throw new Error("Unable to load folder.");
        }

        const folders: VerseFolder[] = await foldersResponse.json();
        const savedPassages: SavedPassage[] = await passagesResponse.json();

        const selectedFolder = folders.find((item) => item.id === folderId);

        if (!selectedFolder) {
          throw new Error("Folder not found.");
        }

        if (controller.signal.aborted) return;

        setFolder(selectedFolder);

        setPassages(
          savedPassages.filter((passage) =>
            passage.folderIds.includes(folderId),
          ),
        );
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error && err.message === "Folder not found."
            ? "This folder could not be found."
            : "Unable to load this folder. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadFolderVerses();

    return () => controller.abort();
  }, [folderId]);

  return (
    <main className="my-verses-page">
      <div className="my-verses-container">
        {loading && <p>Loading folder...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && folder && (
          <>
            <h1>{folder.name}</h1>
            <p>Your saved Scripture passages in this folder.</p>

            <SavedPassageList
              passages={passages}
              folderId={folderId}
              onPassageDeleted={(passageId) =>
                setPassages((current) =>
                  current.filter((passage) => passage.id !== passageId),
                )
              }
              onFoldersChanged={(passageId, folderIds) =>
                setPassages((current) =>
                  current
                    .map((passage) =>
                      passage.id === passageId
                        ? { ...passage, folderIds }
                        : passage,
                    )
                    .filter((passage) =>
                      folderIdsForCurrentFolder(passage, folderId),
                    ),
                )
              }
            />
          </>
        )}
      </div>
    </main>
  );
}

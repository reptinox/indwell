import { useEffect, useState } from "react";
import SavedPassageList, {
  type SavedPassage,
} from "../components/SavedPassageList";

export default function AllVerses() {
  const [passages, setPassages] = useState<SavedPassage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadPassages() {
      try {
        const response = await fetch("/api/saved-passages", {
          credentials: "include",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Unable to load saved passages.");
        }

        const data: SavedPassage[] = await response.json();
        if (!controller.signal.aborted) {
          setPassages(data);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Unable to load your saved verses. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadPassages();

    return () => controller.abort();
  }, []);

  return (
    <main className="my-verses-page">
      <div className="my-verses-container">
        <h1>All Verses</h1>
        <p>Every passage you've saved, all in one place.</p>

        {loading && <p>Loading saved verses...</p>}

        {error && <p role="alert">{error}</p>}

        {!loading && !error && (
          <SavedPassageList
            passages={passages}
            onPassageDeleted={(passageId) =>
              setPassages((current) =>
                current.filter((passage) => passage.id !== passageId),
              )
            }
            onFoldersChanged={(passageId, folderIds) =>
              setPassages((current) =>
                current.map((passage) =>
                  passage.id === passageId
                    ? { ...passage, folderIds }
                    : passage,
                ),
              )
            }
          />
        )}
      </div>
    </main>
  );
}

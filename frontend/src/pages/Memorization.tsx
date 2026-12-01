import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

interface MemorizationProgress {
  id: number;
  savedPassageId: number;
  status: string;
  needsRefreshing: boolean;
  nextReviewAt: string | null;
}

export default function Memorization() {
  const navigate = useNavigate();

  const [progress, setProgress] = useState<MemorizationProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProgress() {
      try {
        const response = await fetch("/api/memorization", {
          credentials: "include",
        });

        if (!response.ok) throw new Error();

        const data: MemorizationProgress[] = await response.json();
        setProgress(data);
      } catch {
        setError("Unable to load memorization progress.");
      } finally {
        setLoading(false);
      }
    }

    void loadProgress();
  }, []);

  const now = new Date();

  const learning = progress.filter((p) => p.status === "learning");

  const practicing = progress.filter((p) => p.status === "practicing");

  // A mastered passage needs review if its deadline has passed or the last due review failed.
  const needsRefreshing = progress.filter(
    (p) =>
      p.status === "mastered" &&
      (p.needsRefreshing ||
        (p.nextReviewAt !== null && new Date(p.nextReviewAt) <= now)),
  );

  const mastered = progress.filter(
    (p) =>
      p.status === "mastered" &&
      !needsRefreshing.some((review) => review.id === p.id),
  );

  return (
    <main className="my-verses-page">
      <div className="my-verses-container">
        <h1>My Memory</h1>
        <p>Keep God's Word close through practice and review.</p>

        <button
          type="button"
          className="saved-verses-back"
          onClick={() => navigate("/memorize")}
        >
          ← Back to Memorize
        </button>

        {loading && <p>Loading...</p>}
        {error && <p role="alert">{error}</p>}

        {!loading && !error && (
          <div className="memorization-sections">
            <button
              type="button"
              onClick={() => navigate("/memorization/category/learning")}
            >
              <h2>Learning</h2>
              <p>{learning.length} passages</p>
            </button>

            <button
              type="button"
              onClick={() => navigate("/memorization/category/practicing")}
            >
              <h2>Practicing</h2>
              <p>{practicing.length} passages</p>
            </button>

            <button
              type="button"
              onClick={() => navigate("/memorization/category/mastered")}
            >
              <h2>Mastered</h2>
              <p>{mastered.length} passages</p>
            </button>

            <button
              type="button"
              onClick={() => navigate("/memorization/category/refreshing")}
            >
              <h2>Needs Refreshing</h2>
              <p>{needsRefreshing.length} passages</p>
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

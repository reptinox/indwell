import type { User } from "../auth/AuthContext";

export async function saveLastReadPassage(
  book: string,
  chapter: number,
): Promise<User> {
  const response = await fetch("/api/auth/last-read", {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    body: JSON.stringify({ book, chapter }),
  });

  if (!response.ok) {
    throw new Error("Unable to save reading position.");
  }

  return response.json();
}

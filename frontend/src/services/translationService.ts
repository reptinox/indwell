export type BibleTranslation = "NIV" | "NLT" | "NASB";

export async function savePreferredTranslation(translation: BibleTranslation) {
  const response = await fetch("/api/auth/translation", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    credentials: "include",
    body: JSON.stringify({ translation }),
  });

  if (!response.ok) {
    throw new Error("Unable to save preferred translation.");
  }

  return response.json();
}

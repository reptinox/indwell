export type QuietHoursPreferences = {
  startTime: string;
  endTime: string;
};

export const defaultQuietHours: QuietHoursPreferences = {
  startTime: "22:00",
  endTime: "07:00",
};

export async function getQuietHours(): Promise<QuietHoursPreferences> {
  const response = await fetch("/api/quiet-hours", {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Unable to load quiet hours.");
  }

  return response.json();
}

export async function saveQuietHours(
  preferences: QuietHoursPreferences,
): Promise<QuietHoursPreferences> {
  const response = await fetch("/api/quiet-hours", {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    body: JSON.stringify(preferences),
  });

  if (!response.ok) {
    throw new Error("Unable to save quiet hours.");
  }

  return response.json();
}

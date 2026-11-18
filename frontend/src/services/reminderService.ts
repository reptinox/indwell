export type ReminderMode = "specific" | "flexible";

export type ReminderPreferences = {
  enabled: boolean;
  mode: ReminderMode;
  specificTimes: string[];
  remindersPerDay: number;
};

export const defaultReminderPreferences: ReminderPreferences = {
  enabled: false,
  mode: "specific",
  specificTimes: ["08:00"],
  remindersPerDay: 2,
};

export async function getReminderPreferences(): Promise<ReminderPreferences> {
  console.log("Requesting reminder preferences...");

  const response = await fetch("/api/reminder-preferences", {
    credentials: "include",
  });

  console.log("Reminder response status:", response.status);

  if (!response.ok) {
    throw new Error(
      `Unable to load reminder preferences (HTTP ${response.status})`,
    );
  }

  return response.json();
}

export async function saveReminderPreferences(
  preferences: ReminderPreferences,
): Promise<ReminderPreferences> {
  const response = await fetch("/api/reminder-preferences", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    credentials: "include",
    body: JSON.stringify(preferences),
  });

  if (!response.ok) {
    throw new Error("Unable to save reminder preferences.");
  }

  return response.json();
}

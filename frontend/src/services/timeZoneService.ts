export type TimeZonePreferences = {
  timeZoneId: string | null;
};

const endpoint = "/api/time-zone";

export async function getTimeZone(): Promise<TimeZonePreferences> {
  const response = await fetch(endpoint, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Unable to load your time zone.");
  }

  return response.json();
}

export async function saveTimeZone(
  timeZoneId: string,
): Promise<TimeZonePreferences> {
  const response = await fetch(endpoint, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    body: JSON.stringify({ timeZoneId }),
  });

  if (!response.ok) {
    throw new Error("Unable to save your time zone.");
  }

  return response.json();
}

export async function initializeSavedTimeZone(
  timeZoneId: string,
): Promise<TimeZonePreferences> {
  const response = await fetch("/api/time-zone/initialize", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    body: JSON.stringify({ timeZoneId }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    throw new Error(
      typeof data?.message === "string"
        ? data.message
        : "Unable to initialize your time zone.",
    );
  }

  return response.json();
}

// Browser detection supplies a default. The API returns the zone actually saved on the account.
export async function initializeTimeZone(): Promise<string> {
  const detectedTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  if (!detectedTimeZone) {
    throw new Error("Unable to detect your time zone.");
  }

  const result = await initializeSavedTimeZone(detectedTimeZone);

  if (!result.timeZoneId) {
    throw new Error("Unable to initialize your time zone.");
  }

  return result.timeZoneId;
}

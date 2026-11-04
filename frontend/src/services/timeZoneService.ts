
export type TimeZonePreferences = {
  timeZoneId: string | null
}

const endpoint = "/api/time-zone"

export async function getTimeZone(): Promise<TimeZonePreferences> {
  const response = await fetch(endpoint, {
    credentials: "include",
  })

  if (!response.ok) {
    throw new Error("Unable to load your time zone.")
  }

  return response.json()
}

export async function saveTimeZone(
  timeZoneId: string
): Promise<TimeZonePreferences> {
  const response = await fetch(endpoint, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Indwell-Request": "1",
    },
    body: JSON.stringify({ timeZoneId }),
  })

  if (!response.ok) {
    throw new Error("Unable to save your time zone.")
  }

  return response.json()
}

export async function initializeTimeZone(): Promise<string> {
  // Check whether the user already has a saved time zone.
  const preferences = await getTimeZone()

  if (preferences.timeZoneId) {
    return preferences.timeZoneId
  }

  // Detect the browser's current time zone.
  const detectedTimeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone

  if (!detectedTimeZone) {
    throw new Error("Unable to detect your time zone.")
  }

  // Save it only if the user doesn't already have one.
  const saved = await saveTimeZone(detectedTimeZone)

  return saved.timeZoneId!
}
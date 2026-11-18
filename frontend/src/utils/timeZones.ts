export function formatTimeZone(timeZoneId: string | null | undefined) {
  if (!timeZoneId) return "Not set";

  const labels: Record<string, string> = {
    "America/New_York": "Eastern Time (ET)",
    "America/Chicago": "Central Time (CT)",
    "America/Denver": "Mountain Time (MT)",
    "America/Phoenix": "Arizona Time (MST)",
    "America/Los_Angeles": "Pacific Time (PT)",
    "America/Anchorage": "Alaska Time (AKT)",
    "Pacific/Honolulu": "Hawaii Time (HST)",
  };

  return labels[timeZoneId] ?? timeZoneId.replaceAll("_", " ");
}

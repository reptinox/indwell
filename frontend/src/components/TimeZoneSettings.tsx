import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { formatTimeZone } from "../utils/timeZones";
import { getTimeZone, saveTimeZone } from "../services/timeZoneService";

type TimeZoneSettingsProps = {
  onBack: () => void;
};

const timeZones = Array.from(
  new Set(["UTC", ...Intl.supportedValuesOf("timeZone")]),
).map((zone) => ({
  value: zone,
  label: formatTimeZone(zone),
}));

function TimeZoneSettings({ onBack }: TimeZoneSettingsProps) {
  const { user, updateUser } = useAuth();
  const [savedTimeZone, setSavedTimeZone] = useState("");
  const [selectedTimeZone, setSelectedTimeZone] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadTimeZone() {
      try {
        const preferences = await getTimeZone();

        if (!cancelled) {
          const timeZoneId = preferences.timeZoneId ?? "";
          setSavedTimeZone(timeZoneId);
          setSelectedTimeZone(timeZoneId);
        }
      } catch {
        if (!cancelled) {
          setError("Unable to load your time zone.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadTimeZone();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSave() {
    if (!selectedTimeZone || saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const updated = await saveTimeZone(selectedTimeZone);
      setSavedTimeZone(updated.timeZoneId ?? "");
      if (user) {
        updateUser({
          ...user,
          timeZoneId: updated.timeZoneId,
        });
      }
      setMessage("Time zone saved successfully.");
    } catch {
      setError("Unable to save your time zone.");
    } finally {
      setSaving(false);
    }
  }

  // Keep a saved ID selectable even if this browser omits it from its supported list.
  const availableTimeZones =
    savedTimeZone && !timeZones.some((zone) => zone.value === savedTimeZone)
      ? [
          { value: savedTimeZone, label: formatTimeZone(savedTimeZone) },
          ...timeZones,
        ]
      : timeZones;

  return (
    <>
      <h1>Time Zone</h1>

      <div className="profile-detail-card">
        <button className="profile-back" type="button" onClick={onBack}>
          ←
        </button>

        <h2>Preferred Time Zone</h2>

        <select
          value={selectedTimeZone}
          disabled={loading || saving}
          onChange={(event) => {
            setSelectedTimeZone(event.target.value);
            setMessage("");
          }}
        >
          <option value="" disabled>
            Select a time zone
          </option>

          {availableTimeZones.map((zone) => (
            <option key={zone.value} value={zone.value}>
              {zone.label}
            </option>
          ))}
        </select>

        {error && (
          <p className="profile-feedback" role="alert">
            {error}
          </p>
        )}
        {message && <p className="profile-feedback">{message}</p>}

        <button
          className="preferred-save"
          type="button"
          disabled={
            loading ||
            saving ||
            !selectedTimeZone ||
            selectedTimeZone === savedTimeZone
          }
          onClick={handleSave}
        >
          {saving ? "Saving..." : "Save"}
        </button>
      </div>
    </>
  );
}

export default TimeZoneSettings;

import { useEffect, useState } from "react";
import TimeSelector from "./TimeSelector";
import {
  getQuietHours,
  saveQuietHours,
  defaultQuietHours,
  type QuietHoursPreferences,
} from "../services/quietHoursService";

type QuietHoursProps = {
  onBack: () => void;
};

function QuietHours({ onBack }: QuietHoursProps) {
  const [preferences, setPreferences] =
    useState<QuietHoursPreferences>(defaultQuietHours);
  const [savedPreferences, setSavedPreferences] =
    useState<QuietHoursPreferences>(defaultQuietHours);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const hasChanges =
    preferences.startTime !== savedPreferences.startTime ||
    preferences.endTime !== savedPreferences.endTime;

  useEffect(() => {
    let active = true;

    async function loadPreferences() {
      try {
        const saved = await getQuietHours();

        if (active) {
          setPreferences(saved);
          setSavedPreferences(saved);
        }
      } catch {
        if (active) {
          setError("Unable to load your quiet hours.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadPreferences();

    return () => {
      active = false;
    };
  }, []);

  function updatePreference(field: keyof QuietHoursPreferences, value: string) {
    setPreferences((current) => ({
      ...current,
      [field]: value,
    }));

    setSuccess(false);
  }

  // Allow a window to cross midnight. Equal times would leave the interval ambiguous.
  async function handleSave() {
    if (preferences.startTime === preferences.endTime) {
      setError("Start and end times must be different.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess(false);

    try {
      const saved = await saveQuietHours(preferences);
      setPreferences(saved);
      setSavedPreferences(saved);
      setSuccess(true);
    } catch {
      setError("Unable to save your quiet hours.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h1>Quiet Hours</h1>

      <div className="profile-detail-card">
        <button
          className="profile-back"
          type="button"
          onClick={onBack}
          aria-label="Back to Profile"
        >
          ←
        </button>

        <h2>Your Quiet Hours</h2>
        <p>Choose when you don't want to receive notifications.</p>

        {loading ? (
          <p>Loading your quiet hours...</p>
        ) : (
          <>
            <div className="quiet-hours-settings">
              <TimeSelector
                label="Start Time"
                value={preferences.startTime}
                disabled={saving}
                onChange={(value) => updatePreference("startTime", value)}
              />

              <TimeSelector
                label="End Time"
                value={preferences.endTime}
                disabled={saving}
                onChange={(value) => updatePreference("endTime", value)}
              />
            </div>

            {error && (
              <p className="profile-feedback quiet-hours-feedback" role="alert">
                {error}
              </p>
            )}
            {success && (
              <p
                className="profile-feedback quiet-hours-feedback"
                role="status"
              >
                Quiet hours saved!
              </p>
            )}

            <button
              type="button"
              className="reminder-save"
              onClick={handleSave}
              disabled={
                saving ||
                !hasChanges ||
                preferences.startTime === preferences.endTime
              }
            >
              {saving ? "Saving..." : "Save Quiet Hours"}
            </button>
          </>
        )}
      </div>
    </>
  );
}

export default QuietHours;

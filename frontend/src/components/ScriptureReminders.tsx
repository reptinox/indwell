
import { useEffect, useState } from "react"
import {
  getReminderPreferences,
  saveReminderPreferences,
  type ReminderPreferences
} from "../services/reminderService"

type ScriptureRemindersProps = {
  onBack: () => void
  onOpenSchedule: () => void
}

const timeOptions = Array.from({ length: 96 }, (_, index) => {
  const hours = Math.floor(index / 4)
  const minutes = (index % 4) * 15

  const value = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`
  const label = `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`

  return { value, label }
})

function ScriptureReminders({
  onBack,
  onOpenSchedule
}: ScriptureRemindersProps) {
  const [saved, setSaved] = useState<ReminderPreferences | null>(null)
  const [draft, setDraft] = useState<ReminderPreferences | null>(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    let active = true

   async function load() {
    console.log("Loading reminder preferences...")
    try {
        const preferences = await getReminderPreferences()

        if (!active) return

        setSaved(preferences)
        setDraft(preferences)
    } catch (error) {
        console.error("Failed to load reminder preferences:", error)

        if (active) {
        setError(
            error instanceof Error
            ? error.message
            : "Unable to load your reminder settings."
        )
        }
    } finally {
        if (active) setLoading(false)
    }
    }

    load()

    return () => {
      active = false
    }
  }, [])

  function updateDraft(changes: Partial<ReminderPreferences>) {
    setDraft(current => current ? { ...current, ...changes } : null)
    setSuccess("")
  }

  function updateTime(index: number, value: string) {
    if (!draft) return

    const times = [...draft.specificTimes]
    times[index] = value

    updateDraft({ specificTimes: times })
  }

  function addTime() {
    if (!draft) return

    const nextTime = timeOptions.find(
      option => !draft.specificTimes.includes(option.value)
    )

    if (!nextTime) return

    updateDraft({
      specificTimes: [...draft.specificTimes, nextTime.value]
    })
  }

  function removeTime(index: number) {
    if (!draft) return

    updateDraft({
      specificTimes: draft.specificTimes.filter((_, i) => i !== index)
    })
  }

  const hasChanges =
    saved !== null &&
    draft !== null &&
    JSON.stringify(saved) !== JSON.stringify(draft)

  const invalidTimes =
    draft?.mode === "specific" &&
    draft.enabled &&
    (
      draft.specificTimes.length === 0 ||
      new Set(draft.specificTimes).size !== draft.specificTimes.length
    )

  async function handleSave() {
    if (!draft || invalidTimes || saving) return

    setSaving(true)
    setError("")
    setSuccess("")

    try {
      const updated = await saveReminderPreferences(draft)

      setSaved(updated)
      setDraft(updated)
      setSuccess("Your reminder settings have been saved.")
    } catch {
      setError("Unable to save your changes. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  function handleBack() {
    if (hasChanges && !window.confirm("Discard your unsaved changes?")) {
      return
    }

    onBack()
  }

  function handleOpenSchedule() {
    if (hasChanges && !window.confirm("Discard your unsaved changes?")) {
      return
    }

    onOpenSchedule()
  }

  return (
    <>
      <h1>Scripture Reminders</h1>

      <div className="profile-detail-card">
        <button
          className="profile-back"
          type="button"
          onClick={handleBack}
          aria-label="Back to Profile"
        >
          ←
        </button>

        <h2>Your Reminders</h2>
        <p>Make time for God's Word throughout your day.</p>

        {loading && <p>Loading reminder settings...</p>}

        {draft && !loading && (
          <div className="reminder-settings">

            <div className="reminder-enable">
              <div>
                <h3>Enable Reminders</h3>
                <p>Receive Scripture practice reminders.</p>
              </div>

              <label className="reminder-switch">
                <input
                  type="checkbox"
                  role="switch"
                  aria-label="Enable Scripture Reminders"
                  checked={draft.enabled}
                  onChange={event =>
                    updateDraft({ enabled: event.target.checked })
                  }
                />
                <span className="reminder-switch-track" />
              </label>
            </div>

            {draft.enabled && (
              <>
                <div className="reminder-section">
                  <h3>Reminder Type</h3>

                  <label className="reminder-radio">
                    <input
                      type="radio"
                      name="reminderMode"
                      checked={draft.mode === "specific"}
                      onChange={() => updateDraft({ mode: "specific" })}
                    />
                    <span>
                      <strong>Specific Times</strong>
                      <small>Choose exactly when to receive reminders.</small>
                    </span>
                  </label>

                  <label className="reminder-radio">
                    <input
                      type="radio"
                      name="reminderMode"
                      checked={draft.mode === "flexible"}
                      onChange={() => updateDraft({ mode: "flexible" })}
                    />
                    <span>
                      <strong>Flexible Reminders</strong>
                      <small>Let Indwell find convenient times for you.</small>
                    </span>
                  </label>
                </div>

                {draft.mode === "specific" ? (
                  <div className="reminder-section">
                    <h3>Reminder Times</h3>
                    <p>Choose when you would like to practice Scripture.</p>

                    {draft.specificTimes.map((time, index) => (
                      <div className="reminder-time" key={index}>
                        <select
                          aria-label={`Reminder ${index + 1} time`}
                          value={time}
                          onChange={event =>
                            updateTime(index, event.target.value)
                          }
                        >
                          {timeOptions.map(option => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => removeTime(index)}
                        >
                          Remove
                        </button>
                      </div>
                    ))}

                    <button
                      type="button"
                      className="reminder-add"
                      onClick={addTime}
                      disabled={draft.specificTimes.length >= 96}
                    >
                      + Add Reminder
                    </button>

                    {invalidTimes && (
                      <p role="alert">
                        Choose at least one reminder time without duplicates.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="reminder-section">
                    <h3>Reminders Per Day</h3>
                    <p>
                      Indwell will find convenient times around your schedule.
                    </p>

                    <select
                      value={draft.remindersPerDay}
                      onChange={event =>
                        updateDraft({
                          remindersPerDay: Number(event.target.value)
                        })
                      }
                    >
                      <option value={1}>Once a day</option>
                      <option value={2}>Twice a day</option>
                      <option value={3}>Three times a day</option>
                      <option value={4}>Four times a day</option>
                    </select>
                  </div>
                )}
              </>
            )}

            <div className="reminder-schedule-note">
              <p>
                Indwell will automatically avoid reminders during
                your scheduled commitments.
              </p>

              <button type="button" onClick={handleOpenSchedule}>
                Set your schedule →
              </button>
            </div>

            {error && <p role="alert" className="reminder-error">{error}</p>}
            {success && <p role="status" className="reminder-success">{success}</p>}

            <button
              className="reminder-save"
              type="button"
              onClick={handleSave}
              disabled={!hasChanges || saving || Boolean(invalidTimes)}
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        )}

        {!loading && !draft && (
          <button type="button" onClick={() => window.location.reload()}>
            Retry Loading
          </button>
        )}

        {!loading && !draft && error && (
          <p role="alert">{error}</p>
        )}
      </div>
    </>
  )
}

export default ScriptureReminders

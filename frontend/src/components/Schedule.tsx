
import { useEffect, useState } from "react"
import TimeSelector from "../components/TimeSelector"
import {
  getWeeklyCommitments,
  createWeeklyCommitment,
  updateWeeklyCommitment,
  deleteWeeklyCommitment,
  type WeeklyCommitment,
  type WeeklyCommitmentRequest,
} from "../services/weeklyCommitmentService"
import {
  getOneTimeCommitments,
  createOneTimeCommitment,
  updateOneTimeCommitment,
  deleteOneTimeCommitment,
  type OneTimeCommitment,
  type OneTimeCommitmentRequest,
} from "../services/oneTimeCommitmentService"

type ScheduleProps = {
  onBack: () => void
}

const weekdays = [
  { label: "Sun", value: 0 },
  { label: "Mon", value: 1 },
  { label: "Tue", value: 2 },
  { label: "Wed", value: 3 },
  { label: "Thu", value: 4 },
  { label: "Fri", value: 5 },
  { label: "Sat", value: 6 },
]

const emptyCommitment: WeeklyCommitmentRequest = {
  name: "",
  daysOfWeek: [],
  startTime: "09:00",
  endTime: "10:00",
}

const emptyOneTimeCommitment: OneTimeCommitmentRequest = {
  name: "",
  date: "",
  startTime: "09:00",
  endTime: "10:00",
}

export default function Schedule({ onBack }: ScheduleProps) {
  const [commitments, setCommitments] = useState<WeeklyCommitment[]>([])
  const [form, setForm] = useState<WeeklyCommitmentRequest>({
    ...emptyCommitment,
    daysOfWeek: [],
  })
  const [editingId, setEditingId] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [oneTimeCommitments, setOneTimeCommitments] = useState<OneTimeCommitment[]>([])
  const [oneTimeForm, setOneTimeForm] = useState<OneTimeCommitmentRequest>({
  ...emptyOneTimeCommitment,
  })
  const [editingOneTimeId, setEditingOneTimeId] = useState<number | null>(null)
  const [showOneTimeForm, setShowOneTimeForm] = useState(false)
  const [loadingOneTime, setLoadingOneTime] = useState(true)
  const [savingOneTime, setSavingOneTime] = useState(false)
  const [oneTimeError, setOneTimeError] = useState("")
  const [oneTimeMessage, setOneTimeMessage] = useState("")

  useEffect(() => {
    async function load() {
      try {
        const saved = await getWeeklyCommitments()
        setCommitments(saved)
      } catch {
        setError("Unable to load your schedule.")
      } finally {
        setLoading(false)
      }
    }

    void load()
  }, [])
  
  useEffect(() => {
    let active = true
    let refreshing = false

    async function loadOneTime(initialLoad = false) {
        if (refreshing) return

        refreshing = true

        try {
        const saved = await getOneTimeCommitments()

        if (active) {
            setOneTimeCommitments(saved)
            if (initialLoad) setOneTimeError("")
        }
        } catch {
        if (active && initialLoad) {
            setOneTimeError("Unable to load your one-time commitments.")
        }
        } finally {
        refreshing = false

        if (active && initialLoad) {
            setLoadingOneTime(false)
        }
        }
    }

    void loadOneTime(true)

    const interval = window.setInterval(() => {
        void loadOneTime()
    }, 30_000)

    return () => {
        active = false
        window.clearInterval(interval)
    }
  }, [])

  function toggleDay(day: number) {
    setForm(previous => ({
      ...previous,
      daysOfWeek: previous.daysOfWeek.includes(day)
        ? previous.daysOfWeek.filter(d => d !== day)
        : [...previous.daysOfWeek, day],
    }))
  }

  function startAdding() {
    setEditingId(null)
    setForm({ ...emptyCommitment, daysOfWeek: [] })
    setError("")
    setMessage("")
    setShowForm(true)
  }

  function startEditing(commitment: WeeklyCommitment) {
    setEditingId(commitment.id)
    setForm({
      name: commitment.name,
      daysOfWeek: [...commitment.daysOfWeek],
      startTime: commitment.startTime,
      endTime: commitment.endTime,
    })
    setError("")
    setMessage("")
    setShowForm(true)
  }

  function cancelEditing() {
    setShowForm(false)
    setEditingId(null)
    setError("")
  }

  async function saveCommitment() {
    if (!form.name.trim()) {
      setError("Please enter a commitment name.")
      return
    }

    if (form.daysOfWeek.length === 0) {
      setError("Please select at least one weekday.")
      return
    }

    if (form.startTime >= form.endTime) {
      setError("End time must be after start time.")
      return
    }

    setSaving(true)
    setError("")
    setMessage("")

    try {
      const request = {
        ...form,
        name: form.name.trim(),
        daysOfWeek: [...form.daysOfWeek].sort((a, b) => a - b),
      }

      if (editingId !== null) {
        const updated = await updateWeeklyCommitment(
          editingId,
          request
        )

        setCommitments(previous =>
          previous.map(c => c.id === editingId ? updated : c)
        )
        setMessage("Commitment updated.")
      } else {
        const created = await createWeeklyCommitment(request)
        setCommitments(previous => [...previous, created])
        setMessage("Commitment added.")
      }

      setShowForm(false)
      setEditingId(null)
    } catch {
      setError("Unable to save commitment. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  async function removeCommitment(id: number) {
    if (!window.confirm("Delete this commitment?")) return

    setError("")
    setMessage("")

    try {
      await deleteWeeklyCommitment(id)
      setCommitments(previous => previous.filter(c => c.id !== id))
      setMessage("Commitment deleted.")
    } catch {
      setError("Unable to delete commitment.")
    }
  }

  function formatTime(time: string) {
    const [hour, minute] = time.split(":").map(Number)
    const displayHour = hour % 12 || 12
    return `${displayHour}:${String(minute).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`
  }

  function formatDays(days: number[]) {
    return weekdays
      .filter(day => days.includes(day.value))
      .map(day => day.label)
      .join(", ")
  }

  
    function startAddingOneTime() {
    setEditingOneTimeId(null)
    setOneTimeForm({ ...emptyOneTimeCommitment })
    setOneTimeError("")
    setOneTimeMessage("")
    setShowOneTimeForm(true)
    }

    function startEditingOneTime(commitment: OneTimeCommitment) {
    setEditingOneTimeId(commitment.id)
    setOneTimeForm({
        name: commitment.name,
        date: commitment.date,
        startTime: commitment.startTime,
        endTime: commitment.endTime,
    })
    setOneTimeError("")
    setOneTimeMessage("")
    setShowOneTimeForm(true)
    }

    function cancelOneTimeEditing() {
    setShowOneTimeForm(false)
    setEditingOneTimeId(null)
    setOneTimeError("")
    }

    async function saveOneTimeCommitment() {
    if (!oneTimeForm.name.trim()) {
        setOneTimeError("Please enter a commitment name.")
        return
    }

    if (!oneTimeForm.date) {
        setOneTimeError("Please select a date.")
        return
    }

    if (oneTimeForm.startTime >= oneTimeForm.endTime) {
        setOneTimeError("End time must be after start time.")
        return
    }

    setSavingOneTime(true)
    setOneTimeError("")
    setOneTimeMessage("")

    try {
        const request = {
        ...oneTimeForm,
        name: oneTimeForm.name.trim(),
        }

        if (editingOneTimeId !== null) {
        const updated = await updateOneTimeCommitment(
            editingOneTimeId,
            request
        )

        setOneTimeCommitments(previous =>
            previous.map(c =>
            c.id === editingOneTimeId ? updated : c
            )
        )

        setOneTimeMessage("Commitment updated.")
        } else {
        const created = await createOneTimeCommitment(request)

        setOneTimeCommitments(previous => [...previous, created])
        setOneTimeMessage("Commitment added.")
        }

        setShowOneTimeForm(false)
        setEditingOneTimeId(null)
    } catch (error) {
        setOneTimeError(
            error instanceof Error
                ? error.message
                : "Unable to save commitment. Please try again."
        )
    } finally {
        setSavingOneTime(false)
    }
    }

    async function removeOneTimeCommitment(id: number) {
    if (!window.confirm("Delete this commitment?")) return

    setOneTimeError("")
    setOneTimeMessage("")

    try {
        await deleteOneTimeCommitment(id)

        setOneTimeCommitments(previous =>
        previous.filter(c => c.id !== id)
        )

        setOneTimeMessage("Commitment deleted.")
    } catch {
        setOneTimeError("Unable to delete commitment.")
    }
    }

    function formatDate(date: string) {
    const [year, month, day] = date.split("-").map(Number)

    return new Date(year, month - 1, day).toLocaleDateString(
        "en-US",
        {
        month: "long",
        day: "numeric",
        year: "numeric",
        }
    )
    }


  return (
    <>
      <h1>Schedule</h1>

      <div className="profile-detail-card">
        <button
          className="profile-back"
          type="button"
          onClick={onBack}
        >
          ←
        </button>

        <h2>Your Schedule</h2>

        <p className="schedule-description">
          Add commitments so Indwell knows when you're busy
          and can plan reminders around your schedule.
        </p>

        <div className="schedule-section">
          <div className="schedule-section-heading">
            <h3>Weekly Commitments</h3>

            {!showForm && (
              <button
                type="button"
                className="schedule-add-button"
                onClick={startAdding}
              >
                + Add Commitment
              </button>
            )}
          </div>

          {loading && <p>Loading your schedule...</p>}

          {error && <p role="alert" className="schedule-error">{error}</p>}
          {message && <p role="status" className="schedule-message">{message}</p>}

          {!loading && commitments.length === 0 && !showForm && (
            <p className="schedule-empty">
              No weekly commitments yet.
            </p>
          )}

          {showForm && (
            <div className="schedule-form">
              <h4>
                {editingId !== null
                  ? "Edit Commitment"
                  : "New Commitment"}
              </h4>

              <label htmlFor="commitment-name">
                Commitment Name
              </label>
              <input
                id="commitment-name"
                type="text"
                maxLength={100}
                placeholder="e.g. Classes, Work, Practice"
                value={form.name}
                onChange={e =>
                  setForm(previous => ({
                    ...previous,
                    name: e.target.value,
                  }))
                }
              />

              <span className="schedule-field-label">
                Repeats On
              </span>

              <div className="schedule-weekdays">
                {weekdays.map(day => (
                  <button
                    key={day.value}
                    type="button"
                    aria-pressed={form.daysOfWeek.includes(day.value)}
                    className={
                      form.daysOfWeek.includes(day.value)
                        ? "selected"
                        : ""
                    }
                    onClick={() => toggleDay(day.value)}
                  >
                    {day.label}
                  </button>
                ))}
              </div>

              <div className="schedule-time-row">
                <TimeSelector
                  label="Start Time"
                  value={form.startTime}
                  onChange={value =>
                    setForm(previous => ({
                      ...previous,
                      startTime: value,
                    }))
                  }
                />

                <TimeSelector
                  label="End Time"
                  value={form.endTime}
                  onChange={value =>
                    setForm(previous => ({
                      ...previous,
                      endTime: value,
                    }))
                  }
                />
              </div>

              <div className="schedule-form-actions">
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="reminder-save"
                  onClick={() => void saveCommitment()}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Commitment"}
                </button>
              </div>
            </div>
          )}

          {!loading && commitments.map(commitment => (
            <div
              className="schedule-commitment"
              key={commitment.id}
            >
              <div className="schedule-commitment-info">
                <h4>{commitment.name}</h4>
                <p>{formatDays(commitment.daysOfWeek)}</p>
                <p>
                  {formatTime(commitment.startTime)} –{" "}
                  {formatTime(commitment.endTime)}
                </p>
              </div>

              <div className="schedule-commitment-actions">
                <button
                  type="button"
                  onClick={() => startEditing(commitment)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => void removeCommitment(commitment.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}

        </div>

        
        <div className="schedule-section">
        <div className="schedule-section-heading">
            <h3>One-Time Commitments</h3>

            {!showOneTimeForm && (
            <button
                type="button"
                className="schedule-add-button"
                onClick={startAddingOneTime}
            >
                + Add Commitment
            </button>
            )}
        </div>

        {loadingOneTime && <p>Loading commitments...</p>}

        {oneTimeError && (
            <p role="alert" className="schedule-error">
            {oneTimeError}
            </p>
        )}

        {oneTimeMessage && (
            <p role="status" className="schedule-message">
            {oneTimeMessage}
            </p>
        )}

        {!loadingOneTime &&
            oneTimeCommitments.length === 0 &&
            !showOneTimeForm && (
            <p className="schedule-empty">
                No one-time commitments yet.
            </p>
            )}

        {showOneTimeForm && (
            <div className="schedule-form">
            <h4>
                {editingOneTimeId !== null
                ? "Edit Commitment"
                : "New Commitment"}
            </h4>

            <label htmlFor="one-time-name">
                Commitment Name
            </label>

            <input
                id="one-time-name"
                type="text"
                maxLength={100}
                placeholder="e.g. Appointment, Exam, Event"
                value={oneTimeForm.name}
                onChange={e =>
                setOneTimeForm(previous => ({
                    ...previous,
                    name: e.target.value,
                }))
                }
            />

            <label htmlFor="one-time-date">
                Date
            </label>

            <input
                id="one-time-date"
                type="date"
                value={oneTimeForm.date}
                onChange={e =>
                setOneTimeForm(previous => ({
                    ...previous,
                    date: e.target.value,
                }))
                }
            />

            <div className="schedule-time-row">
                <TimeSelector
                label="Start Time"
                value={oneTimeForm.startTime}
                onChange={value =>
                    setOneTimeForm(previous => ({
                    ...previous,
                    startTime: value,
                    }))
                }
                />

                <TimeSelector
                label="End Time"
                value={oneTimeForm.endTime}
                onChange={value =>
                    setOneTimeForm(previous => ({
                    ...previous,
                    endTime: value,
                    }))
                }
                />
            </div>

            <div className="schedule-form-actions">
                <button
                type="button"
                onClick={cancelOneTimeEditing}
                disabled={savingOneTime}
                >
                Cancel
                </button>

                <button
                type="button"
                className="reminder-save"
                onClick={() => void saveOneTimeCommitment()}
                disabled={savingOneTime}
                >
                {savingOneTime
                    ? "Saving..."
                    : "Save Commitment"}
                </button>
            </div>
            </div>
        )}

        {!loadingOneTime &&
            [...oneTimeCommitments]
            .sort((a, b) =>
                a.date.localeCompare(b.date) ||
                a.startTime.localeCompare(b.startTime)
            )
            .map(commitment => (
                <div
                className="schedule-commitment"
                key={commitment.id}
                >
                <div className="schedule-commitment-info">
                    <h4>{commitment.name}</h4>
                    <p>{formatDate(commitment.date)}</p>
                    <p>
                    {formatTime(commitment.startTime)} –{" "}
                    {formatTime(commitment.endTime)}
                    </p>
                </div>

                <div className="schedule-commitment-actions">
                    <button
                    type="button"
                    onClick={() => startEditingOneTime(commitment)}
                    >
                    Edit
                    </button>

                    <button
                    type="button"
                    onClick={() =>
                        void removeOneTimeCommitment(commitment.id)
                    }
                    >
                    Delete
                    </button>
                </div>
                </div>
            ))}

        </div>

      </div>
    </>
  )
}
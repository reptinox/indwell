import { useState } from "react"
import { useAuth } from "../auth/AuthContext"
import ScriptureReminders from "../components/ScriptureReminders"
import QuietHours from "../components/QuietHours"
import { savePreferredTranslation, type BibleTranslation } from "../services/translationService"

function Profile() {
  const [profileView, setProfileView] = useState<
    "main" | "account" | "translation" | "schedule" | "reminders" | "quietHours"
  >("main")
  const { user, logout, updateUser } = useAuth()
  const [translationSaving, setTranslationSaving] = useState(false)
  const [translationError, setTranslationError] = useState("")
  const preferredTranslation = user?.preferredTranslation ?? "NIV"
  const [logoutError, setLogoutError] = useState("")
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    setLoggingOut(true)
    setLogoutError("")
    try { await logout() }
    catch { setLogoutError("Unable to log out. Please try again.") }
    finally { setLoggingOut(false) }
  }

  async function handleTranslationChange(translation: BibleTranslation) {
    if (!user || translationSaving) return

    setTranslationSaving(true)
    setTranslationError("")

    try {
      const updatedUser = await savePreferredTranslation(translation)
      updateUser(updatedUser)
    } catch {
      setTranslationError("Unable to save your preferred translation.")
    } finally {
      setTranslationSaving(false)
    }
  }

  return (
    <>
      <main className="profile-page">

        {profileView === "main" && (
          <>
            <h1>Profile</h1>

            <div className="profile-cards">

              <div
                className="profile-card"
                onClick={() => setProfileView("account")}
              >
                <div>
                  <h2>Account</h2>
                  <p>{user?.email ?? "Loading..."}</p>
                </div>

                <span className="profile-arrow">→</span>
              </div>

              <div
                className="profile-card"
                onClick={() => setProfileView("translation")}
              >
                <div>
                  <h2>Bible Translation</h2>
                  <p>Preferred: {preferredTranslation}</p>
                </div>

                <span className="profile-arrow">→</span>
              </div>

              <div
                className="profile-card"
                onClick={() => setProfileView("schedule")}
              >
                <div>
                  <h2>Schedule</h2>
                  <p>Manage weekly and one-time commitments</p>
                </div>

                <span className="profile-arrow">→</span>
              </div>

              <div
                className="profile-card"
                onClick={() => setProfileView("reminders")}
              >
                <div>
                  <h2>Scripture Reminders</h2>
                  <p>Choose when and how often to practice</p>
                </div>

                <span className="profile-arrow">→</span>
              </div>

              <div
                className="profile-card"
                onClick={() => setProfileView("quietHours")}
              >
                <div>
                  <h2>Quiet Hours</h2>
                  <p>Set times when notifications are paused</p>
                </div>

                <span className="profile-arrow">→</span>
              </div>

            </div>
          </>
        )}

        {profileView === "account" && (
          <>
            <h1>Account</h1>

            <div className="profile-detail-card">
              <button
                className="profile-back"
                type="button"
                onClick={() => setProfileView("main")}
              >
                ←
              </button>

              <h2>Account Information</h2>
              <button className="profile-logout" type="button" disabled={loggingOut} onClick={handleLogout}>{loggingOut ? 'Logging out…' : 'Log Out'}</button>
              {logoutError && <p role="alert">{logoutError}</p>}
              <p>{user?.email ?? "Loading..."}</p>
            </div>
          </>
        )}

        {profileView === "translation" && (
          <>
            <h1>Bible Translation</h1>

            <div className="profile-detail-card">
              <button
                className="profile-back"
                type="button"
                onClick={() => setProfileView("main")}
              >
                ←
              </button>

              <h2>Preferred Translation</h2>

              <select
                value={preferredTranslation}
                disabled={!user || translationSaving}
                onChange={(event) =>
                  handleTranslationChange(event.target.value as BibleTranslation)
                }
              >
                <option value="NIV">NIV — New International Version</option>
                <option value="NLT">NLT — New Living Translation</option>
                <option value="NASB">NASB — New American Standard Bible</option>
              </select>
              {translationSaving && <p>Saving...</p>}
              {translationError && <p role="alert">{translationError}</p>}
            </div>
          </>
        )}

        {profileView === "schedule" && (
          <>
            <h1>Schedule</h1>

            <div className="profile-detail-card">
              <button
                className="profile-back"
                type="button"
                onClick={() => setProfileView("main")}
              >
                ←
              </button>

              <h2>Your Schedule</h2>
            </div>
          </>
        )}

        {profileView === "reminders" && (
          <ScriptureReminders
            onBack={() => setProfileView("main")}
            onOpenSchedule={() => setProfileView("schedule")}
          />
        )}

        {profileView === "quietHours" && (
          <QuietHours
            onBack={() => setProfileView("main")}
          />
        )}

      </main>
    </>
  )
}

export default Profile
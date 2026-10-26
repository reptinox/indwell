import { useState } from "react"
import { useAuth } from "../auth/AuthContext"

function Profile() {
  const [profileView, setProfileView] = useState<
    "main" | "account" | "translation" | "schedule"
  >("main")
  const { user, logout } = useAuth()
  const [preferredTranslation, setPreferredTranslation] = useState(user?.preferredTranslation ?? "NIV")
  const [logoutError, setLogoutError] = useState("")
  const [loggingOut, setLoggingOut] = useState(false)
  async function handleLogout() {
    setLoggingOut(true)
    setLogoutError("")
    try { await logout() }
    catch { setLogoutError("Unable to log out. Please try again.") }
    finally { setLoggingOut(false) }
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
                  <p>Add or Edit</p>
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
                onChange={(event) => setPreferredTranslation(event.target.value)}
              >
                <option value="NIV">NIV — New International Version</option>
                <option value="NLT">NLT — New Living Translation</option>
                <option value="NASB">NASB — New American Standard Bible</option>
              </select>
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

      </main>
    </>
  )
}

export default Profile
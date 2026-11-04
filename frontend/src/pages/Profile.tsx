import { useState } from "react"
import { useAuth } from "../auth/AuthContext"
import AccountSettings from "../components/AccountSettings"
import ScriptureReminders from "../components/ScriptureReminders"
import QuietHours from "../components/QuietHours"
import Schedule from "../components/Schedule"
import TimeZoneSettings from "../components/TimeZoneSettings"
import { formatTimeZone } from "../utils/timeZones"
import BibleTranslationSettings from "../components/BibleTranslationSettings"

function Profile() {
  const [profileView, setProfileView] = useState<
    "main" | "account" | "translation" | "timeZone" | "schedule" | "reminders" | "quietHours"
  >("main")
  const { user } = useAuth()
  const preferredTranslation = user?.preferredTranslation ?? "NIV"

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
                  <p>Selected: {preferredTranslation}</p>
                </div>

                <span className="profile-arrow">→</span>
              </div>

              <div
                className="profile-card"
                onClick={() => setProfileView("timeZone")}
              >
                <div>
                  <h2>Time Zone</h2>
                  <p>Current: {formatTimeZone(user?.timeZoneId)}</p>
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
          <AccountSettings
            onBack={() => setProfileView("main")}
          />
        )}

        {profileView === "translation" && (
          <BibleTranslationSettings
            onBack={() => setProfileView("main")}
          />
        )}

        {profileView === "timeZone" && (
          <TimeZoneSettings
            onBack={() => setProfileView("main")}
          />
        )}

        {profileView === "schedule" && (
          <Schedule
            onBack={() => setProfileView("main")}
          />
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
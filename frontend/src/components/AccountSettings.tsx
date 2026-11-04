
import { useState } from "react"
import { useAuth } from "../auth/AuthContext"

type AccountSettingsProps = {
  onBack: () => void
}

function AccountSettings({ onBack }: AccountSettingsProps) {
  const { user, logout } = useAuth()

  const [logoutError, setLogoutError] = useState("")
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    setLoggingOut(true)
    setLogoutError("")

    try {
      await logout()
    } catch {
      setLogoutError("Unable to log out. Please try again.")
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <>
      <h1>Account</h1>

      <div className="profile-detail-card">
        <button
          className="profile-back"
          type="button"
          onClick={onBack}
        >
          ←
        </button>

        <h2>Account Information</h2>

        <button
          className="profile-logout"
          type="button"
          disabled={loggingOut}
          onClick={handleLogout}
        >
          {loggingOut ? "Logging out…" : "Log Out"}
        </button>

        {logoutError && (
          <p role="alert">{logoutError}</p>
        )}

        <p>{user?.email ?? "Loading..."}</p>
      </div>
    </>
  )
}

export default AccountSettings
type QuietHoursProps = {
  onBack: () => void
}

function QuietHours({ onBack }: QuietHoursProps) {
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
        <p>
          Choose when you don't want to receive notifications.
        </p>
      </div>
    </>
  )
}

export default QuietHours
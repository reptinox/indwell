
import { Link } from 'react-router-dom'
import SavedIcon from '../assets/SavedIcon.png'
import BrainIcon from '../assets/BrainIcon.png'

export default function Memorize() {
  return (
    <main className="memorize-page">
      <div className="memorize-container">
        <h1>Memorize</h1>
        <p className="memorize-subtitle">
          Keep God's Word close.
        </p>

        <div className="memorize-card-grid">
          <Link to="/my-verses" className="memorize-card">
            <div className="memorize-card-content">
              <img
                src={SavedIcon}
                alt=""
                className="memorize-card-icon"
              />

              <h2>My Verses</h2>
              <p>Your saved Scripture collection</p>
            </div>

            <span className="memorize-card-arrow" aria-hidden="true">
              →
            </span>
          </Link>

          <Link to="/memorization" className="memorize-card">
            <div className="memorize-card-content">
              <img
                src={BrainIcon}
                alt=""
                className="memorize-card-icon"
              />

              <h2>My Memory</h2>
              <p>Practice and review Scripture</p>
            </div>

            <span className="memorize-card-arrow" aria-hidden="true">
              →
            </span>
          </Link>
        </div>
      </div>
    </main>
  )
}

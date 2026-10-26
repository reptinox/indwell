import '../App.css'
import HomeCard from '../components/HomeCard'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

//images
import BookIcon from '../assets/BookIcon.png'
import BibleIcon from '../assets/BibleIcon.png'
import MagnifierIcon from '../assets/MagnifierIcon.png'
import ProfileIcon from '../assets/ProfileIcon.png'
import LineArtLeaves from '../assets/LineArtLeaves.png'
import IndwellBannerLogoHomePage from '../assets/IndwellBannerLogoHomePage.png'

function Home() {
  const { user, loading } = useAuth()
  return (
    <>
    <main className="home">

      <section className="home-welcome">
        <div className="welcome-brand">
          <img
            className="welcome-logo"
            src={IndwellBannerLogoHomePage}
            alt="Indwell - Memorize. Reflect. Live."
          />
        </div>

        <div className="welcome-right">
          <div className="welcome-mission">
            <p>
              More than memorizing Scripture.<br/>Keeping God's Word close and<br/>living it out every day.
            </p>
          </div>

          <div className="welcome-actions">
            {!loading && (user ? <Link className="login-button" to="/profile">My Profile</Link> : <>
              <Link className="signup-button" to="/signup">Sign Up</Link>
              <Link className="login-button" to="/login">Log In</Link>
            </>)}
          </div>
        </div>
    </section>

      <section className="home-card-grid">
        <HomeCard
          title="Memorize"
          description="Build lasting Scripture memory with simple, effective tools."
          icon={BookIcon}
          path="/memorize"
        />
        <HomeCard
          title="Bible"
          description="Read, study, and explore God's Word."
          icon={BibleIcon}
          path="/bible"
        />
        <HomeCard
          title="Find Verses"
          description="Find verses by topic and discover what to memorize."
          icon={MagnifierIcon}
          path="/find"
        />
        <HomeCard
          title="Profile"
          description="Manage your progress, preferences, and account."
          icon={ProfileIcon}
          path="/profile"
        />
      </section>
      <section className="scripture-section">
        <div className="scripture-card">
          <div className="scripture-text">
            <blockquote>
              “Let the word of Christ <b>dwell in</b> you richly...”
            </blockquote>

            <p>Colossians 3:16</p>
          </div>

          <img
            className="scripture-leaves"
            src={LineArtLeaves}
            alt=""
          />
        </div>
      </section>
    </main>
    </>
  )
}

export default Home
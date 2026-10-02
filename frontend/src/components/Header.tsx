import IndwellBannerSoloLogo from '../assets/IndwellBannerSoloLogo.png'
import BookIcon from '../assets/BookIcon.png'
import BibleIcon from '../assets/BibleIcon.png'
import MagnifierIcon from '../assets/MagnifierIcon.png'
import ProfileIcon from '../assets/ProfileIcon.png'

function Header() {
  return (
    <header className="header">
      <div className="header-logo-container">
        <img
          className="header-logo"
          src={IndwellBannerSoloLogo}
          alt=""
        />
      </div>

      <nav className="header-nav">
        <a href="#">
          <img src={BookIcon} alt="" />
          <span>Memorize</span>
        </a>

        <a href="#">
          <img src={BibleIcon} alt="" />
          <span>Bible</span>
        </a>

        <a href="#">
          <img src={MagnifierIcon} alt="" />
          <span>Find</span>
        </a>

        <a href="#">
          <img src={ProfileIcon} alt="" />
          <span>Profile</span>
        </a>
      </nav>
    </header>
  )
}

export default Header
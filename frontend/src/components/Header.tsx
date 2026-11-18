import IndwellBannerSoloLogo from "../assets/IndwellBannerSoloLogo.png";
import BookIcon from "../assets/BookIcon.png";
import BibleIcon from "../assets/BibleIcon.png";
import MagnifierIcon from "../assets/MagnifierIcon.png";
import ProfileIcon from "../assets/ProfileIcon.png";

import { Link } from "react-router-dom";

function Header() {
  return (
    <header className="header">
      <Link to="/" className="header-logo-container">
        <img
          className="header-logo"
          src={IndwellBannerSoloLogo}
          alt="Indwell"
        />
      </Link>

      <nav className="header-nav">
        <Link to="/memorize">
          <img src={BookIcon} alt="" />
          <span>Memorize</span>
        </Link>

        <Link to="/bible">
          <img src={BibleIcon} alt="" />
          <span>Bible</span>
        </Link>

        <Link to="/find">
          <img src={MagnifierIcon} alt="" />
          <span>Find</span>
        </Link>

        <Link to="/profile">
          <img src={ProfileIcon} alt="" />
          <span>Profile</span>
        </Link>
      </nav>
    </header>
  );
}

export default Header;

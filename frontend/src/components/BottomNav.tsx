import { NavLink } from "react-router-dom";

import HomeIcon from "../assets/HomeIcon.png";
import BookIcon from "../assets/BookIcon.png";
import BibleIcon from "../assets/BibleIcon.png";
import MagnifierIcon from "../assets/MagnifierIcon.png";
import ProfileIcon from "../assets/ProfileIcon.png";

function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Mobile navigation">
      <NavLink to="/" end>
        <img src={HomeIcon} alt="" />
      </NavLink>

      <NavLink to="/memorize">
        <img src={BookIcon} alt="" />
      </NavLink>

      <NavLink to="/bible">
        <img src={BibleIcon} alt="" />
      </NavLink>

      <NavLink to="/find">
        <img src={MagnifierIcon} alt="" />
      </NavLink>

      <NavLink to="/profile">
        <img src={ProfileIcon} alt="" />
      </NavLink>
    </nav>
  );
}

export default BottomNav;

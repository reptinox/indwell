import { Link } from "react-router-dom";

interface HomeCardProperties {
  title: string;
  description: string;
  icon: string;
  path: string;
}

function HomeCard({ title, description, icon, path }: HomeCardProperties) {
  return (
    <Link className="home-card" to={path}>
      <div className="home-card-icon">
        <img src={icon} alt="" />
      </div>

      <h2>{title}</h2>
      <p>{description}</p>

      <span className="home-card-arrow">→</span>
    </Link>
  );
}

export default HomeCard;

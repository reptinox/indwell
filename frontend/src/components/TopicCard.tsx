import { Link } from "react-router-dom";

interface TopicCardProperties {
  title: string;
  description: string;
  path: string;
}

function TopicCard({ title, description, path }: TopicCardProperties) {
  return (
    <Link className="topic-card" to={path}>
      <h2>{title}</h2>
      <p>{description}</p>

      <span className="topic-card-arrow">→</span>
    </Link>
  );
}

export default TopicCard;

// One skill in a list. Used on Home, Browse and profile pages.
import { Link } from "react-router";
import { useAuth } from "../AuthContext";
import type { Skill } from "../types";

export default function SkillCard({ skill }: { skill: Skill }) {
  const { user } = useAuth();
  const isMine = user?.id === skill.userId;

  return (
    <article className="card skill-card">
      <span className="tag">{skill.category}</span>
      <h3>{skill.title}</h3>
      <p className="muted">{skill.description || "No description yet."}</p>
      <p className="teacher">
        Taught by <Link to={`/users/${skill.userId}`}>{skill.teacherName}</Link>
      </p>
      <div className="card-actions">
        <Link to={`/users/${skill.userId}`} className="btn btn-outline btn-small">
          View profile
        </Link>
        {!isMine && (
          <Link to={`/request/${skill.id}`} className="btn btn-small">
            Request lesson (1 credit)
          </Link>
        )}
      </div>
    </article>
  );
}

// A teacher's public profile: bio, skills, rating and reviews.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api, errorMessage } from "../api";
import { ErrorMessage, Loading } from "../components/Message";
import SkillCard from "../components/SkillCard";
import type { PublicProfile, Review, Skill } from "../types";

export default function UserProfile() {
  const { id } = useParams(); // the :id from the URL
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api<{ user: PublicProfile; skills: Omit<Skill, "teacherName">[]; reviews: Review[] }>(`/users/${id}`)
      .then((data) => {
        setProfile(data.user);
        // The profile endpoint does not repeat the teacher's name on every skill, so add it here.
        setSkills(data.skills.map((s) => ({ ...s, teacherName: data.user.name })));
        setReviews(data.reviews);
        setError("");
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loading />;
  if (error || !profile) return <ErrorMessage message={error || "User not found."} />;

  return (
    <>
      <section className="card profile-head">
        <div className="avatar">{profile.name.charAt(0).toUpperCase()}</div>
        <div>
          <h1>{profile.name}</h1>
          <p>{profile.bio || <span className="muted">This member has not written a bio yet.</span>}</p>
          <p className="muted">
            {profile.lessonsTaught} lesson{profile.lessonsTaught === 1 ? "" : "s"} taught
            {profile.averageRating !== null && <> · ★ {profile.averageRating.toFixed(1)} average rating</>}
          </p>
        </div>
      </section>

      <h2>Skills taught</h2>
      {skills.length === 0 && <p className="muted">No skills added yet.</p>}
      <div className="grid">
        {skills.map((skill) => (
          <SkillCard key={skill.id} skill={skill} />
        ))}
      </div>

      <h2>Reviews</h2>
      {reviews.length === 0 && <p className="muted">No lessons completed yet.</p>}
      <ul className="list">
        {reviews.map((r) => (
          <li key={r.id} className="card">
            <strong>{r.skillTitle}</strong>{" "}
            {r.rating !== null && <span className="stars" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>}
            {r.review && <p>{r.review}</p>}
            <small className="muted">from {r.learnerName}</small>
          </li>
        ))}
      </ul>
      <p><Link to="/browse">Back to all skills</Link></p>
    </>
  );
}

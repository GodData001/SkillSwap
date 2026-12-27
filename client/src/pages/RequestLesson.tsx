// Request a Lesson: form to ask a teacher for a lesson (costs 1 credit when completed).
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import { ErrorMessage, Loading } from "../components/Message";
import type { Skill } from "../types";

export default function RequestLesson() {
  const { skillId } = useParams();
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [skill, setSkill] = useState<Skill | null>(null);
  const [message, setMessage] = useState("");
  const [proposedTime, setProposedTime] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api<{ skill: Skill }>(`/skills/${skillId}`)
      .then((data) => setSkill(data.skill))
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
    refreshUser(); // make sure the credit balance shown below is fresh
  }, [skillId, refreshUser]);

  if (loading) return <Loading />;
  if (!skill) return <ErrorMessage message={error || "Skill not found."} />;

  const available = user?.availableCredits ?? 0;
  const isOwn = user?.id === skill.userId;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (message.trim().length < 5) {
      setError("Please tell the teacher a bit about what you want to learn (at least 5 characters).");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      await api("/requests", { method: "POST", body: { skillId: skill!.id, message, proposedTime } });
      await refreshUser();
      navigate("/requests", { state: { tab: "outgoing" } }); // show the request that was just sent
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-page">
      <h1>Request a lesson</h1>
      <section className="card">
        <span className="tag">{skill.category}</span>
        <h3>{skill.title}</h3>
        <p className="muted">{skill.description}</p>
        <p>Teacher: <Link to={`/users/${skill.userId}`}>{skill.teacherName}</Link></p>
      </section>

      {isOwn ? (
        <p className="alert alert-error">This is your own skill, so you cannot request it.</p>
      ) : available < 1 ? (
        <p className="alert alert-error">
          You have no free credits. Teach someone to earn more, or wait for your open requests to finish.
        </p>
      ) : (
        <form className="card form" onSubmit={handleSubmit} noValidate>
          <p className="muted">The lesson costs 1 credit, paid after you confirm it happened. You will see the teacher's contact info if they accept. You have {available} free credit{available === 1 ? "" : "s"}.</p>
          <label>
            What would you like to learn?
            <textarea rows={4} value={message} maxLength={500} onChange={(e) => setMessage(e.target.value)} />
          </label>
          <label>
            When would suit you? (optional)
            <input value={proposedTime} maxLength={100} placeholder="e.g. Saturday afternoon" onChange={(e) => setProposedTime(e.target.value)} />
          </label>
          {error && <ErrorMessage message={error} />}
          <button className="btn" disabled={submitting}>{submitting ? "Sending..." : "Send request"}</button>
        </form>
      )}
    </div>
  );
}

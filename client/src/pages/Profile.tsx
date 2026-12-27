// Profile: my name, bio, credit balance, the skills I teach, and my credit history.
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { api, errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import { ErrorMessage } from "../components/Message";
import type { CreditTransaction, Skill } from "../types";

export default function Profile() {
  const { user, refreshUser } = useAuth();

  // --- edit profile ---
  const [name, setName] = useState(user?.name ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [contact, setContact] = useState(user?.contact ?? "");
  const [profileMsg, setProfileMsg] = useState("");
  const [profileError, setProfileError] = useState("");

  // --- my skills ---
  const [skills, setSkills] = useState<Skill[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Other");
  const [skillError, setSkillError] = useState("");

  // --- credit history ---
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);

  const loadMySkills = useCallback(async () => {
    if (!user) return;
    const data = await api<{ skills: Omit<Skill, "teacherName">[] }>(`/users/${user.id}`);
    setSkills(data.skills.map((s) => ({ ...s, teacherName: user.name })));
  }, [user]);

  useEffect(() => {
    loadMySkills().catch((e) => setSkillError(errorMessage(e)));
    api<{ transactions: CreditTransaction[] }>("/me/transactions").then((d) => setTransactions(d.transactions)).catch(() => {});
    api<{ categories: string[] }>("/categories").then((d) => setCategories(d.categories)).catch(() => {});
  }, [loadMySkills]);

  if (!user) return null; // ProtectedRoute already guarantees a user; this keeps TypeScript happy

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setProfileMsg("");
    if (name.trim().length < 2) {
      setProfileError("Name must be at least 2 characters.");
      return;
    }
    if (contact.trim().length < 3) {
      setProfileError("Please add a way to contact you.");
      return;
    }
    try {
      await api("/users/me", { method: "PATCH", body: { name, bio, contact } });
      await refreshUser();
      setProfileError("");
      setProfileMsg("Profile saved.");
    } catch (e) {
      setProfileError(errorMessage(e));
    }
  }

  async function addSkill(event: FormEvent) {
    event.preventDefault();
    if (title.trim().length < 3) {
      setSkillError("Skill title must be at least 3 characters.");
      return;
    }
    try {
      await api("/skills", { method: "POST", body: { title, description, category } });
      setTitle("");
      setDescription("");
      setSkillError("");
      await loadMySkills();
    } catch (e) {
      setSkillError(errorMessage(e));
    }
  }

  async function removeSkill(id: number) {
    if (!window.confirm("Remove this skill?")) return;
    try {
      await api(`/skills/${id}`, { method: "DELETE" });
      setSkillError("");
      await loadMySkills();
    } catch (e) {
      setSkillError(errorMessage(e));
    }
  }

  return (
    <>
      <section className="card balance">
        <div>
          <p className="muted">Your credit balance</p>
          <p className="big-number">{user.credits}</p>
          <p className="muted">
            {user.availableCredits} free to spend · {user.credits - user.availableCredits} promised to open requests
          </p>
        </div>
        <Link to="/requests" className="btn btn-outline">Go to my requests</Link>
      </section>

      <div className="two-col">
        <section>
          <h2>My profile</h2>
          <form className="card form" onSubmit={saveProfile} noValidate>
            <label>Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label>Bio<textarea rows={4} value={bio} maxLength={500} onChange={(e) => setBio(e.target.value)} placeholder="Tell others about yourself" /></label>
            <label>
              Contact info
              <input value={contact} maxLength={100} placeholder="e.g. Instagram or phone number" onChange={(e) => setContact(e.target.value)} />
              <small className="muted">Only shown to the other person when a lesson is accepted.</small>
            </label>
            <p className="muted">Username: {user.username}</p>
            {profileError && <ErrorMessage message={profileError} />}
            {profileMsg && <p className="alert alert-ok">{profileMsg}</p>}
            <button className="btn">Save profile</button>
          </form>
        </section>

        <section>
          <h2>Add a skill I can teach</h2>
          <form className="card form" onSubmit={addSkill} noValidate>
            <label>Skill<input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Beginner guitar" /></label>
            <label>
              Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label>Description<textarea rows={3} value={description} maxLength={600} onChange={(e) => setDescription(e.target.value)} /></label>
            {skillError && <ErrorMessage message={skillError} />}
            <button className="btn">Add skill</button>
          </form>
        </section>
      </div>

      <h2>Skills I teach</h2>
      {skills.length === 0 && <p className="muted">You have not added a skill yet. Add one above to start earning credits.</p>}
      <ul className="list">
        {skills.map((s) => (
          <li key={s.id} className="card row">
            <div>
              <span className="tag">{s.category}</span> <strong>{s.title}</strong>
              <p className="muted">{s.description}</p>
            </div>
            <button className="btn btn-danger btn-small" onClick={() => removeSkill(s.id)}>Remove</button>
          </li>
        ))}
      </ul>

      <h2>Credit history</h2>
      <ul className="list">
        {transactions.map((t) => (
          <li key={t.id} className="card row">
            <span>{t.reason}</span>
            <strong className={t.amount > 0 ? "plus" : "minus"}>{t.amount > 0 ? `+${t.amount}` : t.amount}</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

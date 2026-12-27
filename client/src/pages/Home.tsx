// Home: short explanation of the idea + a list of skills people offer.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api, errorMessage } from "../api";
import { useAuth } from "../AuthContext";
import { ErrorMessage, Loading } from "../components/Message";
import SkillCard from "../components/SkillCard";
import type { Skill } from "../types";

export default function Home() {
  const { user } = useAuth();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load the skills once, when the page first appears.
  useEffect(() => {
    api<{ skills: Skill[] }>("/skills")
      .then((data) => setSkills(data.skills.slice(0, 6)))
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <section className="hero">
        <h1>Welcome to SkillSwap!</h1>
        <p>
          On this website you can learn things from other people without paying money. When you teach a lesson you get <strong>1
          credit</strong>, and you can use it to take a lesson from someone else. We think everyone should be able to
          learn, even if they do not have money.
        </p>
        <div className="hero-actions">
          {user ? (
            <Link to="/browse" className="btn">Find a skill to learn</Link>
          ) : (
            <>
              <Link to="/register" className="btn">Sign up (3 free credits)</Link>
              <Link to="/browse" className="btn btn-outline">Browse skills</Link>
            </>
          )}
        </div>
      </section>

      <section className="steps">
        <div className="card"><h3>1. Offer a skill</h3><p className="muted">Add something you can teach: guitar, Python, cooking, a language.</p></div>
        <div className="card"><h3>2. Teach and earn</h3><p className="muted">When a learner confirms your lesson, you earn 1 credit for that lesson.</p></div>
        <div className="card"><h3>3. Spend to learn</h3><p className="muted">Use your credits to request lessons from other members.</p></div>
      </section>

      <section>
        <div className="section-head">
          <h2>Skills</h2>
          <Link to="/browse">See all skills</Link>
        </div>
        {loading && <Loading />}
        {error && <ErrorMessage message={error} />}
        {!loading && !error && skills.length === 0 && <p className="muted">No skills yet. Be the first to add one!</p>}
        <div className="grid">
          {skills.map((skill) => (
            <SkillCard key={skill.id} skill={skill} />
          ))}
        </div>
      </section>
    </>
  );
}

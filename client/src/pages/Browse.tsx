// Browse Skills: search and filter every skill offered by the community.
import { useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import { ErrorMessage, Loading } from "../components/Message";
import SkillCard from "../components/SkillCard";
import type { Skill } from "../types";

export default function Browse() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load the list of categories once.
  useEffect(() => {
    api<{ categories: string[] }>("/categories").then((d) => setCategories(d.categories)).catch(() => {});
  }, []);

  // Reload the skills whenever the search text or category changes.
  // The small timeout waits until the user stops typing, to avoid a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (category) params.set("category", category);
      setLoading(true);
      api<{ skills: Skill[] }>(`/skills?${params.toString()}`)
        .then((data) => {
          setSkills(data.skills);
          setError("");
        })
        .catch((e) => setError(errorMessage(e)))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(timer); // cancel the old timer if the inputs change again
  }, [search, category]);

  return (
    <>
      <h1>Browse skills</h1>
      <div className="filters">
        <input
          type="search"
          placeholder="Search skills or teachers..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search skills"
        />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {error && <ErrorMessage message={error} />}
      {loading && <Loading />}
      {!loading && !error && skills.length === 0 && <p className="muted">No skills match your search.</p>}
      <div className="grid">
        {skills.map((skill) => (
          <SkillCard key={skill.id} skill={skill} />
        ))}
      </div>
    </>
  );
}

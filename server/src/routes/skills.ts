// Routes: list/search skills, add a skill I can teach, remove one of mine.
import { Router } from "express";
import { currentUserId, requireAuth } from "../auth";
import { CATEGORIES } from "../config";
import { db } from "../db";
import { HttpError } from "../errors";
import { asBody, optStr, parseId, str } from "../validate";

const router = Router();

// Skill joined with its teacher's name, so the list page needs only one request.
const SKILL_SELECT = `
  SELECT s.id, s.title, s.description, s.category, s.created_at AS createdAt,
         s.user_id AS userId, u.name AS teacherName
  FROM skills s JOIN users u ON u.id = s.user_id`;

// GET /api/skills?search=guitar&category=Music
router.get("/", (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const category = typeof req.query.category === "string" ? req.query.category.trim() : "";

  // Build the WHERE clause step by step. User input only goes into "?" placeholders
  // (never into the SQL text), which prevents SQL injection.
  const conditions: string[] = [];
  const params: string[] = [];
  if (search) {
    conditions.push("(s.title LIKE ? OR s.description LIKE ? OR u.name LIKE ?)");
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (category) {
    conditions.push("s.category = ?");
    params.push(category);
  }
  const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";

  const skills = db.prepare(`${SKILL_SELECT}${where} ORDER BY s.id DESC`).all(...params);
  res.json({ skills });
});

// GET /api/skills/:id
router.get("/:id", (req, res) => {
  const id = parseId(req.params.id);
  const skill = db.prepare(`${SKILL_SELECT} WHERE s.id = ?`).get(id);
  if (!skill) throw new HttpError(404, "Skill not found.");
  res.json({ skill });
});

// POST /api/skills  (requires login): add a skill I can teach
router.post("/", requireAuth, (req, res) => {
  const userId = currentUserId(req);
  const body = asBody(req.body);
  const title = str(body, "title", "Title", 3, 80);
  const description = optStr(body, "description", "Description", 600);
  const category = optStr(body, "category", "Category", 40) || "Other";
  if (!(CATEGORIES as readonly string[]).includes(category)) throw new HttpError(400, "Unknown category.");

  const result = db
    .prepare("INSERT INTO skills (user_id, title, description, category) VALUES (?, ?, ?, ?)")
    .run(userId, title, description, category);
  const skill = db.prepare(`${SKILL_SELECT} WHERE s.id = ?`).get(result.lastInsertRowid);
  res.status(201).json({ skill });
});

// DELETE /api/skills/:id  (requires login, only my own skills)
router.delete("/:id", requireAuth, (req, res) => {
  const userId = currentUserId(req);
  const id = parseId(req.params.id);
  const skill = db.prepare("SELECT user_id AS userId FROM skills WHERE id = ?").get(id) as
    | { userId: number }
    | undefined;
  if (!skill) throw new HttpError(404, "Skill not found.");
  if (skill.userId !== userId) throw new HttpError(403, "You can only delete your own skills.");

  const open = db
    .prepare("SELECT COUNT(*) AS n FROM requests WHERE skill_id = ? AND status IN ('pending','accepted')")
    .get(id) as { n: number };
  if (open.n > 0) throw new HttpError(409, "This skill has open lesson requests. Answer them first.");

  db.prepare("DELETE FROM skills WHERE id = ?").run(id);
  res.status(204).end();
});

export default router;

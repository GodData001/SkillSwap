// Routes: browse users, view a public profile, edit my own profile.
import { Router } from "express";
import { currentUserId, requireAuth } from "../auth";
import { getAvailable } from "../credits";
import { db } from "../db";
import { HttpError } from "../errors";
import { asBody, optStr, parseId, str } from "../validate";

const router = Router();

// GET /api/users  (public list, with how many skills each person teaches)
router.get("/", (_req, res) => {
  const users = db
    .prepare(
      `SELECT u.id, u.name, u.bio, u.created_at AS createdAt,
              (SELECT COUNT(*) FROM skills s WHERE s.user_id = u.id) AS skillCount
       FROM users u ORDER BY u.id DESC`
    )
    .all();
  res.json({ users });
});

// PATCH /api/users/me  (edit my name, bio and contact info)
// Declared BEFORE "/:id", otherwise Express would treat "me" as an id.
router.patch("/me", requireAuth, (req, res) => {
  const userId = currentUserId(req);
  const body = asBody(req.body);
  const name = str(body, "name", "Name", 2, 60);
  const bio = optStr(body, "bio", "Bio", 500);
  const contact = str(body, "contact", "Contact info", 3, 100);
  db.prepare("UPDATE users SET name = ?, bio = ?, contact = ? WHERE id = ?").run(name, bio, contact, userId);
  res.json({
    user: {
      id: userId,
      name,
      bio,
      contact,
      availableCredits: getAvailable(userId),
    },
  });
});

// GET /api/users/:id  (public profile: bio, skills, rating, reviews. No username, contact info or credits.)
router.get("/:id", (req, res) => {
  const id = parseId(req.params.id);
  const user = db.prepare("SELECT id, name, bio, created_at AS createdAt FROM users WHERE id = ?").get(id);
  if (!user) throw new HttpError(404, "User not found.");

  const skills = db
    .prepare(
      "SELECT id, user_id AS userId, title, description, category FROM skills WHERE user_id = ? ORDER BY id DESC"
    )
    .all(id);

  // Reviews the user received as a teacher.
  const reviews = db
    .prepare(
      `SELECT r.id, r.rating, r.review, r.skill_title AS skillTitle, r.updated_at AS createdAt, l.name AS learnerName
       FROM requests r JOIN users l ON l.id = r.learner_id
       WHERE r.teacher_id = ? AND r.status = 'completed'
       ORDER BY r.id DESC`
    )
    .all(id) as { rating: number | null }[];

  const rated = reviews.filter((r) => r.rating !== null) as { rating: number }[];
  const averageRating = rated.length ? rated.reduce((sum, r) => sum + r.rating, 0) / rated.length : null;

  const taught = db
    .prepare("SELECT COUNT(*) AS n FROM requests WHERE teacher_id = ? AND status = 'completed'")
    .get(id) as { n: number };

  res.json({ user: { ...user, lessonsTaught: taught.n, averageRating }, skills, reviews });
});

export default router;

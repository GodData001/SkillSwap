// Routes: register, login, logout, and "who am I".
import { Router } from "express";
import bcrypt from "bcryptjs";
import { checkPassword, createSession, currentUserId, deleteSession, requireAuth } from "../auth";
import { SIGNUP_CREDITS } from "../config";
import { getAvailable, recordSignupBonus } from "../credits";
import { db } from "../db";
import { HttpError } from "../errors";
import type { UserRow } from "../types";
import { asBody, isUsername, str } from "../validate";

const router = Router();

/** The user object the browser is allowed to see about themselves (no password hash). */
function privateUser(user: UserRow) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    bio: user.bio,
    contact: user.contact,
    credits: user.credits,
    availableCredits: getAvailable(user.id),
    createdAt: user.createdAt,
  };
}

const USER_COLUMNS =
  "id, name, username, password_hash AS passwordHash, bio, contact, credits, created_at AS createdAt";

// POST /api/register
router.post("/register", (req, res) => {
  const body = asBody(req.body);
  const name = str(body, "name", "Name", 2, 60);
  // Saved in lowercase, so "Ali" and "ali" count as the same username.
  const username = str(body, "username", "Username", 3, 20).toLowerCase();
  const password = str(body, "password", "Password", 8, 100);
  const contact = str(body, "contact", "Contact info", 3, 100);
  if (!isUsername(username)) throw new HttpError(400, "Username can only use letters, numbers and _.");

  const existing = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
  if (existing) throw new HttpError(409, "That username is already taken.");

  // Never store the plain password: store a salted hash.
  const hash = bcrypt.hashSync(password, 10);
  const create = db.transaction(() => {
    const result = db
      .prepare("INSERT INTO users (name, username, password_hash, contact, credits) VALUES (?, ?, ?, ?, ?)")
      .run(name, username, hash, contact, SIGNUP_CREDITS);
    const id = Number(result.lastInsertRowid);
    recordSignupBonus(id, SIGNUP_CREDITS);
    return id;
  });
  const id = create();

  const user = db.prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`).get(id) as UserRow;
  res.status(201).json({ token: createSession(id), user: privateUser(user) });
});

// POST /api/login
router.post("/login", (req, res) => {
  const body = asBody(req.body);
  const username = str(body, "username", "Username", 1, 20).toLowerCase();
  const password = str(body, "password", "Password", 1, 100);

  // Same message for "no such user" and "wrong password", so attackers learn nothing.
  const id = checkPassword(username, password);
  if (id === null) throw new HttpError(401, "Wrong username or password.");

  const user = db.prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`).get(id) as UserRow;
  res.json({ token: createSession(id), user: privateUser(user) });
});

// POST /api/logout  (requires login)
router.post("/logout", requireAuth, (req, res) => {
  deleteSession(req);
  res.status(204).end();
});

// GET /api/me  (requires login)
router.get("/me", requireAuth, (req, res) => {
  const userId = currentUserId(req);
  const user = db.prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`).get(userId) as UserRow | undefined;
  if (!user) throw new HttpError(401, "This account no longer exists.");
  res.json({ user: privateUser(user) });
});

// GET /api/me/transactions  (requires login): the credit history
router.get("/me/transactions", requireAuth, (req, res) => {
  const userId = currentUserId(req);
  const rows = db
    .prepare(
      `SELECT id, amount, reason, created_at AS createdAt
       FROM credit_transactions WHERE user_id = ? ORDER BY id DESC`
    )
    .all(userId);
  res.json({ transactions: rows });
});

export default router;

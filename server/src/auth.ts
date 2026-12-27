// Authentication with random session tokens kept in the database.
// The password is sent only to register or log in. The server answers with a random token, saves it
// in the sessions table, and the browser sends it with later requests. Logging out deletes the row,
// so the token stops working at once.
//
// Note: an earlier version of our login saved passwords as plain text and was open to SQL injection.
// Claude AI helped us fix it.
//
// The old lines were not kept. This shows what that mistake looks like with our users table:
//
//   db.prepare(`SELECT id FROM users WHERE username = '${username}' AND password = '${password}'`).get();
//
// 1) SQL injection: the input became part of the SQL text. Typing  alice' --  as the username turns the
//    rest of the query into a comment, so the password is never checked and you are logged in as alice.
// 2) Plain text: anyone who opened the database file could read every password.
//
// How it works now:
//   - The username goes in through a "?" placeholder, so it is only ever treated as a value.
//   - Only a bcrypt hash is saved (routes/auth.ts), and bcrypt.compareSync() checks the password below.
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { SESSION_HOURS } from "./config";
import { db } from "./db";
import { HttpError } from "./errors";
import type { AuthedRequest } from "./types";

/** Return the user's id if the username and password match, otherwise null. */
export function checkPassword(username: string, password: string): number | null {
  const user = db
    .prepare("SELECT id, password_hash AS passwordHash FROM users WHERE username = ?")
    .get(username.trim().toLowerCase()) as { id: number; passwordHash: string } | undefined;
  return user && bcrypt.compareSync(password.trim(), user.passwordHash) ? user.id : null;
}

// The token is long and random, so a fast hash is enough here (passwords need the slow bcrypt).
function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** The token in the header "Authorization: Bearer <token>", or "" if there is none. */
function bearerToken(req: Request): string {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  return scheme === "Bearer" && token ? token : "";
}

/** Start a login: make a random token for this user and remember it. */
export function createSession(userId: number): string {
  db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run(); // tidy up old logins
  const token = randomBytes(32).toString("hex");
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, datetime('now', ?))").run(
    hashToken(token),
    userId,
    `+${SESSION_HOURS} hours`
  );
  return token;
}

/** Log out: forget the token sent with this request. */
export function deleteSession(req: Request): void {
  db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(bearerToken(req)));
}

/**
 * Middleware: requires header "Authorization: Bearer <token>".
 * On success it stores the user id on the request, then calls next().
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = bearerToken(req);
  if (!token) throw new HttpError(401, "Please log in first.");

  const session = db
    .prepare("SELECT user_id AS userId FROM sessions WHERE token_hash = ? AND expires_at > datetime('now')")
    .get(hashToken(token)) as { userId: number } | undefined;
  if (!session) throw new HttpError(401, "Your login has expired. Please log in again.");

  (req as unknown as AuthedRequest).userId = session.userId;
  next();
}

/** Read the logged-in user's id inside a route that is behind requireAuth. */
export function currentUserId(req: Request): number {
  return (req as unknown as AuthedRequest).userId;
}

// The core feature: time credits.
//
// Rules:
//  * New users start with SIGNUP_CREDITS.
//  * A learner can only request a lesson if they have a credit that is not already
//    promised to another open request ("available" credits).
//  * When the learner confirms a lesson is complete: learner -1, teacher +1.
//  * If the teacher marked it as taught and the learner does not answer in time,
//    the lesson is confirmed automatically (payOverdueLessons).
import { AUTO_CONFIRM_DAYS, LESSON_COST } from "./config";
import { db } from "./db";
import { HttpError } from "./errors";

/** Credits a user has, ignoring open requests. */
export function getBalance(userId: number): number {
  const row = db.prepare("SELECT credits FROM users WHERE id = ?").get(userId) as { credits: number } | undefined;
  return row ? row.credits : 0;
}

/** Credits already promised to open (pending or accepted) outgoing requests. */
export function getReserved(userId: number): number {
  const row = db
    .prepare("SELECT COUNT(*) AS n FROM requests WHERE learner_id = ? AND status IN ('pending','accepted')")
    .get(userId) as { n: number };
  return row.n * LESSON_COST;
}

/** Credits the user can still spend on new requests. */
export function getAvailable(userId: number): number {
  return getBalance(userId) - getReserved(userId);
}

/** Give credits to a user and write it to the history. Must run inside a transaction. */
function addCredits(userId: number, amount: number, reason: string, requestId: number | null): void {
  db.prepare("UPDATE users SET credits = credits + ? WHERE id = ?").run(amount, userId);
  db.prepare("INSERT INTO credit_transactions (user_id, amount, reason, request_id) VALUES (?, ?, ?, ?)").run(
    userId,
    amount,
    reason,
    requestId
  );
}

/** Record the welcome credits for a new user. */
export function recordSignupBonus(userId: number, amount: number): void {
  db.prepare("INSERT INTO credit_transactions (user_id, amount, reason) VALUES (?, ?, 'Welcome bonus')").run(
    userId,
    amount
  );
}

/**
 * Mark an accepted request as completed and move the credit.
 * Everything happens in ONE transaction: either all steps succeed or none do,
 * so credits can never be created or lost by a half-finished operation.
 */
export const completeLesson = db.transaction(
  (requestId: number, learnerId: number, teacherId: number, skillTitle: string, rating: number | null, review: string) => {
    if (getBalance(learnerId) < LESSON_COST) {
      throw new HttpError(400, "The learner does not have enough credits.");
    }
    db.prepare(
      "UPDATE requests SET status = 'completed', rating = ?, review = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(rating, review, requestId);
    addCredits(learnerId, -LESSON_COST, `Learned: ${skillTitle}`, requestId);
    addCredits(teacherId, LESSON_COST, `Taught: ${skillTitle}`, requestId);
  }
);

/**
 * Pay teachers whose learner never answered: marked as taught, not disputed, deadline passed.
 * The learner still has the credit, because it stays reserved while the request is accepted.
 * index.ts calls this when the server starts and then every minute.
 */
export function payOverdueLessons(): void {
  const overdue = db
    .prepare(
      `SELECT id, learner_id AS learnerId, teacher_id AS teacherId, skill_title AS skillTitle
       FROM requests
       WHERE status = 'accepted' AND disputed = 0 AND taught_at <= datetime('now', ?)`
    )
    .all(`-${AUTO_CONFIRM_DAYS} days`) as { id: number; learnerId: number; teacherId: number; skillTitle: string }[];

  for (const r of overdue) {
    try {
      completeLesson(r.id, r.learnerId, r.teacherId, r.skillTitle, null, ""); // no rating, no review
    } catch (error) {
      console.error(`Could not auto-confirm request ${r.id}:`, error); // keep going with the others
    }
  }
}

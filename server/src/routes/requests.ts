// Routes: ask for a lesson, list my requests, accept / decline / cancel / keep / taught / dispute / complete.
//
// Request life cycle:
//
//   pending --accept--> accepted --complete--> completed   (credit moves here)
//      |                    |
//      |--decline--> declined
//      |--cancel---> cancelled
//
// Cancelling an accepted lesson: the teacher can do it at once (only the teacher loses by it).
// The learner can only ASK; the teacher then approves ("cancel") or refuses ("keep"). Otherwise a
// learner could take the lesson and cancel it to get the credit back.
//
// Getting paid: the teacher marks an accepted lesson as "taught". The learner then confirms ("complete")
// or answers that it did not happen ("dispute"). If the learner stays silent for AUTO_CONFIRM_DAYS,
// payOverdueLessons() in credits.ts completes it. After a dispute the credit stays reserved until
// the learner confirms after all or the teacher cancels.
import { Router } from "express";
import { currentUserId, requireAuth } from "../auth";
import { AUTO_CONFIRM_DAYS } from "../config";
import { completeLesson, getAvailable } from "../credits";
import { db } from "../db";
import { HttpError } from "../errors";
import type { RequestStatus } from "../types";
import { asBody, optStr, parseId, str } from "../validate";

const router = Router();
router.use(requireAuth); // every route in this file needs a logged-in user

interface RequestRow {
  id: number;
  skillId: number | null;
  skillTitle: string;
  learnerId: number;
  teacherId: number;
  status: RequestStatus;
  cancelRequested: number; // SQLite has no boolean type: 0 or 1
  taughtAt: string | null;
  disputed: number; // 0 or 1
}

// A request joined with both people's names.
// Contact info is only filled in while the lesson is accepted.
// autoConfirmAt is only filled in while the countdown is running.
const REQUEST_SELECT = `
  SELECT r.id, r.skill_id AS skillId, r.skill_title AS skillTitle,
         r.learner_id AS learnerId, l.name AS learnerName,
         r.teacher_id AS teacherId, t.name AS teacherName,
         CASE WHEN r.status = 'accepted' THEN l.contact ELSE '' END AS learnerContact,
         CASE WHEN r.status = 'accepted' THEN t.contact ELSE '' END AS teacherContact,
         r.message, r.proposed_time AS proposedTime, r.status,
         r.cancel_requested AS cancelRequested, r.taught_at AS taughtAt, r.disputed,
         CASE WHEN r.status = 'accepted' AND r.disputed = 0
              THEN datetime(r.taught_at, '+${AUTO_CONFIRM_DAYS} days') END AS autoConfirmAt,
         r.rating, r.review, r.created_at AS createdAt, r.updated_at AS updatedAt
  FROM requests r
  JOIN users l ON l.id = r.learner_id
  JOIN users t ON t.id = r.teacher_id`;

// GET /api/requests -> { incoming: [...as teacher], outgoing: [...as learner] }
router.get("/", (req, res) => {
  const userId = currentUserId(req);
  const incoming = db.prepare(`${REQUEST_SELECT} WHERE r.teacher_id = ? ORDER BY r.id DESC`).all(userId);
  const outgoing = db.prepare(`${REQUEST_SELECT} WHERE r.learner_id = ? ORDER BY r.id DESC`).all(userId);
  res.json({ incoming, outgoing, availableCredits: getAvailable(userId) });
});

// POST /api/requests  body: { skillId, message, proposedTime? }
router.post("/", (req, res) => {
  const userId = currentUserId(req);
  const body = asBody(req.body);
  const skillId = parseId(body.skillId);
  const message = str(body, "message", "Message", 5, 500); // same minimum as the form
  const proposedTime = optStr(body, "proposedTime", "Proposed time", 100);

  const skill = db.prepare("SELECT id, user_id AS userId, title FROM skills WHERE id = ?").get(skillId) as
    | { id: number; userId: number; title: string }
    | undefined;
  if (!skill) throw new HttpError(404, "Skill not found.");
  if (skill.userId === userId) throw new HttpError(400, "You cannot request a lesson from yourself.");

  // Credit rule: no credits left (after open requests) means no new request.
  if (getAvailable(userId) < 1) {
    throw new HttpError(400, "You have no free credits. Teach someone to earn more, or wait for open requests to finish.");
  }

  // Do not allow the same request twice while one is still open.
  const duplicate = db
    .prepare(
      "SELECT id FROM requests WHERE learner_id = ? AND skill_id = ? AND status IN ('pending','accepted')"
    )
    .get(userId, skillId);
  if (duplicate) throw new HttpError(409, "You already have an open request for this skill.");

  const result = db
    .prepare(
      `INSERT INTO requests (skill_id, skill_title, learner_id, teacher_id, message, proposed_time)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(skill.id, skill.title, userId, skill.userId, message, proposedTime);
  const created = db.prepare(`${REQUEST_SELECT} WHERE r.id = ?`).get(result.lastInsertRowid);
  res.status(201).json({ request: created });
});

// PATCH /api/requests/:id  body: { action: "accept" | "decline" | "cancel" | "keep" | "taught" | "dispute" | "complete", rating?, review? }
router.patch("/:id", (req, res) => {
  const userId = currentUserId(req);
  const id = parseId(req.params.id);
  const body = asBody(req.body);
  const action = body.action;

  const row = db
    .prepare(
      `SELECT id, skill_id AS skillId, skill_title AS skillTitle, learner_id AS learnerId,
              teacher_id AS teacherId, status, cancel_requested AS cancelRequested,
              taught_at AS taughtAt, disputed
       FROM requests WHERE id = ?`
    )
    .get(id) as RequestRow | undefined;
  if (!row) throw new HttpError(404, "Request not found.");
  if (row.learnerId !== userId && row.teacherId !== userId) {
    throw new HttpError(403, "This request is not yours.");
  }

  const isTeacher = row.teacherId === userId;
  const isLearner = row.learnerId === userId;

  if (action === "accept" || action === "decline") {
    if (!isTeacher) throw new HttpError(403, "Only the teacher can do this.");
    if (row.status !== "pending") throw new HttpError(409, "Only pending requests can be answered.");
    const next = action === "accept" ? "accepted" : "declined";
    db.prepare("UPDATE requests SET status = ?, updated_at = datetime('now') WHERE id = ?").run(next, id);
  } else if (action === "cancel") {
    if (row.status !== "pending" && row.status !== "accepted") {
      throw new HttpError(409, "This request can no longer be cancelled.");
    }
    // Before accepting, the teacher uses "decline".
    if (isTeacher && row.status === "pending") throw new HttpError(409, "Decline a pending request instead.");

    if (isLearner && row.status === "accepted") {
      // The learner cannot end an accepted lesson alone: the request stays accepted until the teacher answers.
      if (row.cancelRequested) throw new HttpError(409, "You already asked to cancel this lesson.");
      if (row.taughtAt && !row.disputed) {
        throw new HttpError(409, "The teacher marked this lesson as taught. Confirm it or say it did not happen.");
      }
      db.prepare("UPDATE requests SET cancel_requested = 1, updated_at = datetime('now') WHERE id = ?").run(id);
    } else {
      db.prepare("UPDATE requests SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").run(id);
    }
  } else if (action === "keep") {
    // The teacher refuses the learner's cancel request.
    if (!isTeacher) throw new HttpError(403, "Only the teacher can do this.");
    if (row.status !== "accepted" || !row.cancelRequested) {
      throw new HttpError(409, "There is no cancel request to answer.");
    }
    db.prepare("UPDATE requests SET cancel_requested = 0, updated_at = datetime('now') WHERE id = ?").run(id);
  } else if (action === "taught") {
    // The teacher says the lesson happened. This only starts the countdown, no credit moves yet.
    if (!isTeacher) throw new HttpError(403, "Only the teacher can do this.");
    if (row.status !== "accepted") throw new HttpError(409, "Only accepted lessons can be marked as taught.");
    if (row.cancelRequested) throw new HttpError(409, "Answer the learner's cancel request first.");
    if (row.taughtAt) throw new HttpError(409, "You already marked this lesson as taught.");
    db.prepare("UPDATE requests SET taught_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(id);
  } else if (action === "dispute") {
    // The learner says the lesson did not happen. This stops the countdown.
    if (!isLearner) throw new HttpError(403, "Only the learner can do this.");
    if (row.status !== "accepted" || !row.taughtAt || row.disputed) {
      throw new HttpError(409, "There is no taught lesson to dispute.");
    }
    db.prepare("UPDATE requests SET disputed = 1, updated_at = datetime('now') WHERE id = ?").run(id);
  } else if (action === "complete") {
    // The LEARNER confirms the lesson happened. That way a teacher cannot take the credit at once.
    if (!isLearner) throw new HttpError(403, "Only the learner can confirm a lesson was completed.");
    if (row.status !== "accepted") throw new HttpError(409, "Only accepted requests can be completed.");

    let rating: number | null = null;
    if (body.rating !== undefined && body.rating !== null && body.rating !== "") {
      rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        throw new HttpError(400, "Rating must be a whole number from 1 to 5.");
      }
    }
    const review = optStr(body, "review", "Review", 500);
    completeLesson(row.id, row.learnerId, row.teacherId, row.skillTitle, rating, review);
  } else {
    throw new HttpError(400, "Action must be accept, decline, cancel, keep, taught, dispute or complete.");
  }

  const updated = db.prepare(`${REQUEST_SELECT} WHERE r.id = ?`).get(id);
  res.json({ request: updated, availableCredits: getAvailable(userId) });
});

export default router;

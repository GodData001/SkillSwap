// Tiny input-validation helpers. They throw a 400 HttpError with a readable message.
import { HttpError } from "./errors";

type Body = Record<string, unknown>;

/** Make sure the request body is a JSON object. */
export function asBody(body: unknown): Body {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new HttpError(400, "Request body must be a JSON object.");
  }
  return body as Body;
}

/** Read a required string field, trimmed, with a length range. */
export function str(body: Body, field: string, label: string, min: number, max: number): string {
  const value = body[field];
  if (typeof value !== "string") throw new HttpError(400, `${label} is required.`);
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw new HttpError(400, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`);
  }
  if (trimmed.length > max) throw new HttpError(400, `${label} must be at most ${max} characters.`);
  return trimmed;
}

/** Read an optional string field. Missing or empty gives "". */
export function optStr(body: Body, field: string, label: string, max: number): string {
  const value = body[field];
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") throw new HttpError(400, `${label} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > max) throw new HttpError(400, `${label} must be at most ${max} characters.`);
  return trimmed;
}

/** Usernames: 3 to 20 lowercase letters, numbers or underscores. */
export function isUsername(value: string): boolean {
  return /^[a-z0-9_]{3,20}$/.test(value);
}

/** Parse an id coming from the URL (/users/:id) or a request body. */
export function parseId(value: unknown): number {
  // Number() would turn true into 1 and [2] into 2, so only numbers and text are converted.
  const id = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "Invalid id.");
  return id;
}

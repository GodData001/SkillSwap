// Shared TypeScript types for the server.
import type { Request } from "express";

export type RequestStatus = "pending" | "accepted" | "declined" | "cancelled" | "completed";

// A row of the `users` table (including the secret hash, so never send it to the client as is).
export interface UserRow {
  id: number;
  name: string;
  username: string;
  passwordHash: string;
  bio: string;
  contact: string; // private: only shared for an accepted lesson
  credits: number;
  createdAt: string;
}

// An Express request after the auth middleware has checked the token.
export interface AuthedRequest extends Request {
  userId: number;
}

// Builds the Express app (separate from index.ts so it can be tested without opening a port).
import cors from "cors";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { CATEGORIES } from "./config";
import { HttpError } from "./errors";
import authRoutes from "./routes/auth";
import requestRoutes from "./routes/requests";
import skillRoutes from "./routes/skills";
import userRoutes from "./routes/users";

export const app = express();

app.use(cors());
app.use(express.json()); // parse JSON request bodies

// Small request logger (middleware that calls next() to continue).
app.use((req, _res, next) => {
  if (process.env.NODE_ENV !== "test") console.log(`${req.method} ${req.url}`);
  next();
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/categories", (_req, res) => {
  res.json({ categories: CATEGORIES });
});

app.use("/api", authRoutes); // /api/register, /api/login, /api/logout, /api/me
app.use("/api/users", userRoutes);
app.use("/api/skills", skillRoutes);
app.use("/api/requests", requestRoutes);

// Unknown API route -> 404 JSON.
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found." });
});

// Error handler: must have 4 parameters. Turns thrown errors into JSON responses.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // Malformed JSON from the client
  if (err instanceof SyntaxError) {
    res.status(400).json({ error: "Invalid JSON." });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

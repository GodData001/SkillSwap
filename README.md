# SkillSwap

A community education platform where people **trade skills with time credits instead of money**.
Teach one lesson and earn 1 credit. Spend a credit to learn something from someone else.

CS412 final project. React + TypeScript frontend, Node.js + Express backend, SQLite database.

## Run it

Requires Node.js 22.22+.

```powershell
npm run install:all     # installs root, server and client dependencies
npm run seed            # (optional) demo data: 3 users, 6 skills
npm run dev             # starts API on :3001 and website on :5173
```

Open http://localhost:5173. Demo logins (after seeding), password `password123` for all:
`alice`, `ben`, `carla`.

## Demo script (register → add skill → request → accept → credits move)

1. Register a new account (with contact info) → profile shows **3 credits**.
2. On *Profile*, add a skill you can teach.
3. *Browse skills* → request "Beginner Guitar" from Alice (message required).
4. Log out, log in as `alice` → *My requests* → **Accept** → both sides now see each other's contact info.
5. Log in again as the learner → *My requests → Outgoing* → **Lesson done** → rate it → **Confirm**.
6. Learner 3 → 2 credits, Alice 3 → 4. *Profile → Credit history* shows both movements.

## Project layout

```
server/src
  index.ts        starts the server
  app.ts          Express app: middleware + mounts the routes + error handler
  config.ts       constants (port, signup credits, categories)
  db.ts           SQLite connection + CREATE TABLE statements
  auth.ts         password check, login tokens + requireAuth middleware
  credits.ts      THE CORE FEATURE: balances, reserved credits, completeLesson()
  validate.ts     small input validators
  errors.ts       HttpError (status code + message)
  types.ts        shared TypeScript types
  routes/         auth.ts, users.ts, skills.ts, requests.ts
  seed.ts         demo data
client/src
  main.tsx        mounts React, BrowserRouter and AuthProvider
  App.tsx         route table (which URL shows which page)
  AuthContext.tsx who is logged in (Context + hooks)
  api.ts          fetch wrapper (adds the token, handles errors)
  types.ts        types for the data the API returns
  pages/          Home, Register, Login, Profile, Browse, UserProfile, RequestLesson, MyRequests, NotFound
  components/     Navbar, ProtectedRoute, SkillCard, StatusBadge, Message
```

## REST API

All paths start with `/api`. "Login: yes" means the request needs `Authorization: Bearer <token>`, using the token returned by `/register` or `/login`.
The token is a random string checked against the `sessions` table. It stops working at logout or after 2 hours.

| Method | Path | Login | Purpose |
|--------|------|-------|---------|
| POST | `/register` | no | create account (3 credits), returns token + user |
| POST | `/login` | no | checks the password, returns token + user |
| POST | `/logout` | yes | delete the token (real logout) |
| GET | `/me` | yes | current user + credits |
| GET | `/me/transactions` | yes | credit history |
| GET | `/users` | no | list members |
| GET | `/users/:id` | no | public profile, skills, rating, reviews |
| PATCH | `/users/me` | yes | edit name, bio and contact info |
| GET | `/skills?search=&category=` | no | list/search skills |
| GET | `/skills/:id` | no | one skill |
| POST | `/skills` | yes | add a skill I teach |
| DELETE | `/skills/:id` | yes | remove my skill (not if it has open requests) |
| GET | `/requests` | yes | `{ incoming, outgoing }` |
| POST | `/requests` | yes | ask for a lesson `{ skillId, message, proposedTime }` |
| PATCH | `/requests/:id` | yes | `{ action: accept / decline / cancel / keep / complete }`; `complete` can add `rating` and `review` |
| GET | `/categories` | no | skill categories |
| GET | `/health` | no | check that the API is running |

## Social responsibility

### The problem

Learning is expensive, and that excludes people. Private lessons and courses cost money, so someone on a
small budget may never get to learn a language, an instrument or programming. Yet the same person often
knows something that others would like to learn.

### Who it helps

- **Students and people on a low income**, who can take lessons without paying.
- **People looking for work or changing careers**, who can pick up new skills.
- **People with skills but no certificate** (home cooking, a native language, music), whose knowledge gets valued.
- **Local communities**, where neighbours get to meet by teaching each other.

### How SkillSwap helps

SkillSwap removes money from the equation. Everyone starts with 3 credits, so you can learn before you have
taught anything. Every lesson is worth 1 credit, whatever the subject, and after the first 3 the way to get
more is to teach.

## Checks

```powershell
npm run typecheck       # TypeScript check of server and client
```

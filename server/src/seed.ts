// Fills the database with demo data: `npm run seed`.
// WARNING: it wipes existing data first. Demo password for everyone: "password123".
import bcrypt from "bcryptjs";
import { SIGNUP_CREDITS } from "./config";
import { db } from "./db";

const PASSWORD = "password123";

const people = [
  { name: "Alice Miller", username: "alice", contact: "Instagram: @alice_demo", bio: "Guitar player and language nerd. Happy to share what I know." },
  { name: "Ben Carter", username: "ben", contact: "Instagram: @ben_demo", bio: "Software student who loves cooking on weekends." },
  { name: "Carla Santos", username: "carla", contact: "Instagram: @carla_demo", bio: "Yoga teacher and amateur painter." },
];

const skills = [
  { owner: 0, title: "Beginner Guitar", category: "Music", description: "Chords, strumming and your first three songs." },
  { owner: 0, title: "Conversational Spanish", category: "Languages", description: "Practice speaking from day one." },
  { owner: 1, title: "Intro to Python", category: "Technology", description: "Variables, loops and small projects." },
  { owner: 1, title: "Home Cooking Basics", category: "Cooking", description: "Simple, cheap, tasty recipes." },
  { owner: 2, title: "Gentle Yoga", category: "Sports & Health", description: "Stretching and breathing for beginners." },
  { owner: 2, title: "Watercolor Basics", category: "Arts & Crafts", description: "Washes, blending and a first landscape." },
];

db.exec("DELETE FROM credit_transactions; DELETE FROM requests; DELETE FROM skills; DELETE FROM users;");
db.exec("DELETE FROM sqlite_sequence;");

const hash = bcrypt.hashSync(PASSWORD, 10);
const userIds = people.map((p) => {
  const id = Number(
    db
      .prepare("INSERT INTO users (name, username, password_hash, bio, contact, credits) VALUES (?, ?, ?, ?, ?, ?)")
      .run(p.name, p.username, hash, p.bio, p.contact, SIGNUP_CREDITS).lastInsertRowid
  );
  db.prepare("INSERT INTO credit_transactions (user_id, amount, reason) VALUES (?, ?, 'Welcome bonus')").run(
    id,
    SIGNUP_CREDITS
  );
  return id;
});

for (const s of skills) {
  db.prepare("INSERT INTO skills (user_id, title, description, category) VALUES (?, ?, ?, ?)").run(
    userIds[s.owner],
    s.title,
    s.description,
    s.category
  );
}

console.log(`Seeded ${people.length} users and ${skills.length} skills.`);
console.log(`Log in with e.g. alice / ${PASSWORD}`);

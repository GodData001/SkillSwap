// Central place for settings, so magic numbers are not scattered around the code.

export const PORT = Number(process.env.PORT) || 3001;

// A login stays valid this long, unless the user logs out first.
export const SESSION_HOURS = 2;

// Every new account starts with this many time credits.
export const SIGNUP_CREDITS = 3;

// 1 lesson = 1 credit.
export const LESSON_COST = 1;

// After the teacher marks a lesson as taught, the learner has this many days to answer.
// If they stay silent, the lesson is confirmed automatically and the teacher is paid.
export const AUTO_CONFIRM_DAYS = 3;

// Skill categories shown in the UI and accepted by the API.
export const CATEGORIES = [
  "Languages",
  "Music",
  "Technology",
  "Arts & Crafts",
  "Cooking",
  "Sports & Health",
  "Academics",
  "Other",
] as const;

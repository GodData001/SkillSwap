// Entry point: starts the HTTP server.
import { app } from "./app";
import { PORT } from "./config";
import { payOverdueLessons } from "./credits";

// Confirm lessons whose learner did not answer in time: now, and then once a minute.
payOverdueLessons();
setInterval(payOverdueLessons, 60 * 1000);

app.listen(PORT, () => {
  console.log(`SkillSwap API running on http://localhost:${PORT}`);
});

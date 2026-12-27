// Entry point: starts the HTTP server.
import { app } from "./app";
import { PORT } from "./config";

app.listen(PORT, () => {
  console.log(`SkillSwap API running on http://localhost:${PORT}`);
});

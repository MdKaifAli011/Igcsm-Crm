import mongoose from "mongoose";
import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

let server;
async function start() {
  await connectDatabase();
  server = app.listen(env.PORT, () => console.info(`API listening on port ${env.PORT}`));
}
async function shutdown(signal) {
  console.info(`${signal} received; shutting down`);
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  process.exit(0);
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
start().catch((error) => { console.error("Failed to start API:", error); process.exit(1); });

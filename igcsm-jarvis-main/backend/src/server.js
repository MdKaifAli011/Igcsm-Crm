require("dotenv").config();
const express = require("express");
const cors = require("cors");

const healthRoutes = require("./routes/health.routes");
const integrationsRoutes = require("./routes/integrations.routes");
const agentsRoutes = require("./routes/agents.routes");
const tasksRoutes = require("./routes/tasks.routes");
const voiceRoutes = require("./routes/voice.routes");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json());

app.use("/api/health", healthRoutes);
app.use("/api/integrations", integrationsRoutes);
app.use("/api/agents", agentsRoutes);
app.use("/api/tasks", tasksRoutes);
app.use("/api/voice", voiceRoutes);

app.use((err, req, res, next) => {
  console.error("Server error:", err.message);
  res.status(err.status || 500).json({
    ok: false,
    error: err.message || "Internal server error",
  });
});

app.listen(PORT, () => {
  console.log(`IGCSM Express backend running on http://localhost:${PORT}`);
});

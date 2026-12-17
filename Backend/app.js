import cors from "cors";
import express from "express";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import googleIntegrationRoutes from "./routes/googleIntegration.routes.js";
import openClawMcpRoutes from "./routes/openClawMcp.routes.js";
import agentChatRoutes from "./routes/agentChat.routes.js";
import agentTalkRoutes from "./routes/agentTalk.routes.js";

const app = express();
app.disable("x-powered-by");
// The CRM API sits behind Nginx on this VPS. Trust only local proxy hops so
// express-rate-limit can safely use Nginx's forwarded client address.
app.set("trust proxy", "loopback");
app.use(helmet());
app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
if (env.NODE_ENV !== "test") app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));
app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  // Realtime microphone frames have their own authenticated, route-local limit.
  skip: (req) => req.method === "POST" && /\/api\/v1\/agents\/talk\/sessions\/[^/]+\/audio(?:\?|$)/.test(req.originalUrl),
}));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/integrations/google", googleIntegrationRoutes);
app.use("/api/v1/mcp", openClawMcpRoutes);
app.use("/api/v1/agents", agentChatRoutes);
app.use("/api/v1/agents/talk", agentTalkRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

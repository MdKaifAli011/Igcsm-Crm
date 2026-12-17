import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import * as controller from "../controllers/agentTalk.controller.js";

const router = Router();
router.use(authenticate, requireAdmin);
router.post("/sessions", controller.createSession);
router.post("/sessions/:sessionId/audio", rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false }), controller.audio);
router.get("/sessions/:sessionId/events", controller.events);
router.delete("/sessions/:sessionId", controller.closeSession);
export default router;

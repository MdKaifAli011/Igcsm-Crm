import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import * as controller from "../controllers/agentTalk.controller.js";

const router = Router();
router.use(authenticate, requireAdmin);
router.post("/sessions", controller.createSession);
router.post("/sessions/:sessionId/offer", (req, res, next) => {
  let body = "";
  req.setEncoding("utf8");
  req.on("data", (chunk) => { body += chunk; if (body.length > 256_000) req.destroy(); });
  req.on("end", () => { req.body = body; next(); });
}, controller.offer);
router.get("/sessions/:sessionId/events", controller.events);
router.delete("/sessions/:sessionId", controller.closeSession);
export default router;

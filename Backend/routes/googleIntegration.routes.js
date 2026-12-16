import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import * as controller from "../controllers/googleIntegration.controller.js";

const router = Router();
router.get("/callback", controller.callback);
router.use(authenticate, requireAdmin);
router.get("/status", controller.getStatus);
router.post("/connect", controller.startConnection);
router.delete("/connection", controller.disconnect);
router.post("/openclaw-token", controller.createOpenClawToken);
router.delete("/openclaw-token", controller.revokeOpenClawToken);

export default router;

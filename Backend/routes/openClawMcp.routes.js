import { Router } from "express";
import { authenticateOpenClawMcp } from "../middleware/authenticateOpenClawMcp.js";
import { handleOpenClawMcpRequest } from "../services/openClawMcp.service.js";

const router = Router();
router.use(authenticateOpenClawMcp);
router.post("/", handleOpenClawMcpRequest);
router.get("/", (_req, res) => res.status(405).set("Allow", "POST").end());
router.delete("/", (_req, res) => res.status(405).set("Allow", "POST").end());

export default router;

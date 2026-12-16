import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { validate } from "../middleware/validate.js";
import * as controller from "../controllers/agentChat.controller.js";

const schema = z.object({
  agent: z.enum(["digital-marketing-lead", "seo-website-growth", "content-blog", "social-media", "meta-ads", "website-leads-crm", "analytics-reporting"]),
  message: z.string().trim().min(1).max(4000),
  conversationId: z.string().regex(/^[a-zA-Z0-9_-]{8,80}$/),
  stream: z.boolean().optional(),
}).strict();

const router = Router();
router.post("/message", authenticate, requireAdmin, validate(schema), controller.send);
export default router;

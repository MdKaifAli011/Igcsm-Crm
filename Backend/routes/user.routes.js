import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../middleware/authenticate.js";
import { validate } from "../middleware/validate.js";
import * as controller from "../controllers/user.controller.js";

const updateSchema = z.object({ name: z.string().trim().min(2).max(100) }).strict();
const router = Router();
router.use(authenticate);
router.get("/me", controller.getCurrentUser);
router.patch("/me", validate(updateSchema), controller.updateCurrentUser);
export default router;

import { Router } from "express";
import { z } from "zod";
import { validate } from "../middleware/validate.js";
import * as controller from "../controllers/auth.controller.js";

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().toLowerCase(),
  password: z.string().min(8).max(128),
}).strict();
const loginSchema = z.object({ email: z.email().toLowerCase(), password: z.string().min(1).max(128) }).strict();

const router = Router();
router.post("/register", validate(registerSchema), controller.register);
router.post("/login", validate(loginSchema), controller.login);
export default router;

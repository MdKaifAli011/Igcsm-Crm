import { asyncHandler } from "../utils/asyncHandler.js";
import * as authService from "../services/auth.service.js";

export const register = asyncHandler(async (req, res) => res.status(201).json({ data: await authService.register(req.body) }));
export const login = asyncHandler(async (req, res) => res.json({ data: await authService.login(req.body) }));

import { asyncHandler } from "../utils/asyncHandler.js";
import * as userService from "../services/user.service.js";

export const getCurrentUser = asyncHandler(async (req, res) => res.json({ data: await userService.getCurrentUser(req.user.id) }));
export const updateCurrentUser = asyncHandler(async (req, res) => res.json({ data: await userService.updateCurrentUser(req.user.id, req.body) }));

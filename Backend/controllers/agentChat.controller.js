import { asyncHandler } from "../utils/asyncHandler.js";
import { sendAgentMessage } from "../services/agentChat.service.js";

export const send = asyncHandler(async (req, res) => {
  const data = await sendAgentMessage(req.user.id, req.body);
  res.json({ data });
});

import { env } from "../config/env.js";
import * as googleIntegration from "../services/googleIntegration.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const getStatus = asyncHandler(async (req, res) => {
  res.json({ data: await googleIntegration.getGoogleConnectionStatus(req.user.id) });
});

export const startConnection = asyncHandler(async (req, res) => {
  const authorizationUrl = await googleIntegration.createGoogleAuthorizationUrl(req.user.id);
  res.json({ data: { authorizationUrl } });
});

export const callback = asyncHandler(async (req, res) => {
  const result = new URL("/settings/integrations", env.FRONTEND_ORIGIN);
  try {
    await googleIntegration.completeGoogleAuthorization({
      code: req.query.code,
      state: req.query.state,
      googleError: req.query.error,
    });
    result.searchParams.set("google", "connected");
  } catch (error) {
    console.error("Google OAuth callback failed:", error.message);
    result.searchParams.set("google", "error");
    result.searchParams.set("reason", error.statusCode && error.statusCode < 500 ? "consent" : "configuration");
  }
  res.redirect(303, result.toString());
});

export const disconnect = asyncHandler(async (req, res) => {
  await googleIntegration.disconnectGoogle(req.user.id);
  res.status(204).end();
});

export const createOpenClawToken = asyncHandler(async (req, res) => {
  const token = await googleIntegration.createOpenClawMcpToken(req.user.id);
  res.status(201).json({ data: { token } });
});

export const revokeOpenClawToken = asyncHandler(async (req, res) => {
  await googleIntegration.revokeOpenClawMcpToken(req.user.id);
  res.status(204).end();
});

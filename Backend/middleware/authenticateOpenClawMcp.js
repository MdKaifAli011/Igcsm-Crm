import { createHash } from "node:crypto";
import GoogleIntegration from "../models/GoogleIntegration.js";

export async function authenticateOpenClawMcp(req, res, next) {
  try {
    const [scheme, token] = (req.headers.authorization || "").split(" ");
    if (scheme !== "Bearer" || !token || !token.startsWith("igcsm_mcp_")) {
      return res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "A valid CRM MCP bearer token is required" });
    }
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const integration = await GoogleIntegration.findOne({ openClawTokenHash: tokenHash }).select("userId").lean();
    if (!integration) return res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "Invalid or revoked CRM MCP token" });
    req.googleIntegrationUserId = integration.userId.toString();
    res.set("Cache-Control", "no-store");
    next();
  } catch (error) {
    next(error);
  }
}

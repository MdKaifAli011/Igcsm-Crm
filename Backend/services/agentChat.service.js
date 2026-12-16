import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const agents = {
  "digital-marketing-lead": { id: "main", name: "Digital Marketing Lead" },
  "seo-website-growth": { id: "bot-937efd46-a3e8-4564-8c85-ca648571ce8a", name: "SEO & Website Growth" },
  "analytics-reporting": { id: "bot-1fa2f460-7aba-4353-b6eb-cc43123b67bc", name: "Analytics & Reporting" },
};

export async function sendAgentMessage(userId, { agent, message, conversationId }) {
  const target = agents[agent];
  if (!target) throw new ApiError(400, "Voice chat is currently enabled for Digital Marketing Lead, SEO & Website Growth, and Analytics & Reporting only");
  if (!env.OPENCLAW_GATEWAY_CHAT_URL || !env.OPENCLAW_GATEWAY_TOKEN) {
    throw new ApiError(503, "OpenClaw chat is not configured. Set OPENCLAW_GATEWAY_CHAT_URL and OPENCLAW_GATEWAY_TOKEN in the backend environment.");
  }
  let endpoint;
  try {
    endpoint = new URL("/v1/chat/completions", env.OPENCLAW_GATEWAY_CHAT_URL);
  } catch {
    throw new ApiError(503, "OPENCLAW_GATEWAY_CHAT_URL must be an HTTPS Gateway base URL");
  }
  if (endpoint.protocol !== "https:" && endpoint.hostname !== "localhost" && endpoint.hostname !== "127.0.0.1") {
    throw new ApiError(503, "OpenClaw Gateway URL must use HTTPS");
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${env.OPENCLAW_GATEWAY_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `openclaw/${target.id}`,
        user: `igcsm-crm:${userId}:${conversationId}`,
        messages: [{ role: "user", content: message }],
        stream: false,
        max_completion_tokens: 1200,
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new ApiError(response.status === 401 || response.status === 403 ? response.status : 502, payload.error?.message || `OpenClaw request failed (${response.status})`);
    const reply = payload.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) throw new ApiError(502, "OpenClaw returned an empty reply");
    return { agent: target.name, reply: reply.trim() };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === "AbortError") throw new ApiError(504, "The agent took too long to reply. Please try again.");
    throw new ApiError(502, "Could not reach the OpenClaw Gateway. Check its URL and private network access.");
  } finally {
    clearTimeout(timeout);
  }
}

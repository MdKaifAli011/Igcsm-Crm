import { z } from "zod";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { appendTalkAudio, closeTalkSession, createTalkSession, subscribeTalkEvents } from "../services/openClawTalk.service.js";

const agents = ["digital-marketing-lead", "seo-website-growth", "content-blog", "social-media", "meta-ads", "website-leads-crm", "analytics-reporting"];
const sessionBody = z.object({ agent: z.enum(agents) }).strict();

export const createSession = asyncHandler(async (req, res) => {
  const { agent } = sessionBody.parse(req.body);
  const data = await createTalkSession(req.user.id, { agent });
  res.status(201).json({ data });
});

export const audio = asyncHandler(async (req, res) => {
  const { audioBase64 } = req.body || {};
  if (typeof audioBase64 !== "string" || audioBase64.length > 40_000 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(audioBase64)) {
    throw new ApiError(400, "A valid base64 PCM audio chunk is required");
  }
  await appendTalkAudio(req.params.sessionId, req.user.id, audioBase64);
  res.status(202).json({ data: { accepted: true } });
});

export async function events(req, res) {
  try {
    const unsubscribe = subscribeTalkEvents(req.params.sessionId, req.user.id, (event) => {
      if (!res.writableEnded) res.write(`event: talk\ndata: ${JSON.stringify(event)}\n\n`);
    });
    res.status(200).set({ "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.flushHeaders();
    const keepalive = setInterval(() => { if (!res.writableEnded) res.write(": keepalive\n\n"); }, 20000);
    res.on("close", () => { clearInterval(keepalive); unsubscribe(); });
  } catch (error) {
    if (!res.headersSent) res.status(error.statusCode || 500).json({ error: { message: error.message || "Could not attach to Talk events", details: error.details } });
    else res.end();
  }
}

export const closeSession = asyncHandler(async (req, res) => {
  await closeTalkSession(req.params.sessionId, req.user.id);
  res.status(204).end();
});

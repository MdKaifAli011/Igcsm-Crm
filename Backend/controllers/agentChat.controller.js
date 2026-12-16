import { asyncHandler } from "../utils/asyncHandler.js";
import { sendAgentMessage } from "../services/agentChat.service.js";

export const send = asyncHandler(async (req, res) => {
  if (!req.body.stream) {
    const data = await sendAgentMessage(req.user.id, req.body);
    return res.json({ data });
  }

  res.status(200).set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  const abortController = new AbortController();
  let closed = false;
  res.on("close", () => {
    if (!res.writableEnded) {
      closed = true;
      abortController.abort();
    }
  });
  const emit = (event, data) => {
    if (!closed && !res.writableEnded) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const data = await sendAgentMessage(req.user.id, req.body, {
      signal: abortController.signal,
      onDelta: (text) => emit("delta", { text }),
    });
    emit("done", { data });
  } catch (error) {
    emit("error", { message: error.message || "The agent could not reply." });
  } finally {
    if (!res.writableEnded) res.end();
  }
});

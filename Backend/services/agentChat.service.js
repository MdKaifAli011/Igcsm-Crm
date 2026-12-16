import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const agents = {
  "digital-marketing-lead": { id: "main", name: "Digital Marketing Lead" },
  "seo-website-growth": { id: "bot-937efd46-a3e8-4564-8c85-ca648571ce8a", name: "SEO & Website Growth" },
  "content-blog": { id: "bot-349dfeb2-0cf6-4bf7-a399-88f102d48fa9", name: "Content & Blog" },
  "social-media": { id: "bot-e1b0d288-11c8-4ced-aa6e-5a0a6c8f3b96", name: "Social Media" },
  "meta-ads": { id: "bot-96279e9f-5ac4-4813-80f9-e7ff287c83ce", name: "Meta Ads" },
  "website-leads-crm": { id: "bot-aa3758cf-b851-4efa-8dd2-58a157e49c42", name: "Website Leads & CRM" },
  "analytics-reporting": { id: "bot-1fa2f460-7aba-4353-b6eb-cc43123b67bc", name: "Analytics & Reporting" },
};

function imageFrom(value) {
  if (typeof value !== "string") return null;
  if (/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(value) && value.length <= 12_000_000) return value;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function extractReply(message, payload) {
  const images = new Set();
  const textParts = [];
  const addImage = (value) => {
    const safe = imageFrom(value);
    if (safe) images.add(safe);
  };

  const parseText = (source) => source.replace(/!\[([^\]]*)\]\((https:\/\/[^\s)]+|data:image\/(?:png|jpe?g|webp|gif);base64,[^\s)]+)\)/gi, (_match, alt, imageSource) => {
    addImage(imageSource);
    return alt ? `[Image: ${alt}]` : "";
  });

  if (typeof message.content === "string") {
    const text = parseText(message.content);
    textParts.push(text);
  } else if (Array.isArray(message.content)) {
    for (const part of message.content) {
      if (typeof part?.text === "string") textParts.push(parseText(part.text));
      if (part?.type === "image" || part?.type === "image_url") {
        addImage(part.data || part.image_url?.url || part.url);
        if (part.data && part.mimeType && !part.data.startsWith("data:")) addImage(`data:${part.mimeType};base64,${part.data}`);
      }
    }
  }

  const attachments = [
    ...(Array.isArray(message.images) ? message.images : []),
    ...(Array.isArray(message.attachments) ? message.attachments : []),
    ...(Array.isArray(payload?.images) ? payload.images : []),
    ...(Array.isArray(payload?.attachments) ? payload.attachments : []),
  ];
  for (const item of attachments) {
    if (typeof item === "string") addImage(item);
    else {
      addImage(item?.url || item?.data || item?.image_url?.url || item?.mediaUrl);
      if (item?.mimeType && (item?.base64 || item?.base64Data || item?.content_base64)) {
        addImage(`data:${item.mimeType};base64,${item.base64 || item.base64Data || item.content_base64}`);
      }
    }
  }

  return { reply: textParts.join("\n").trim(), images: [...images].slice(0, 4) };
}

function looksLikeImageRequest(message) {
  return /\b(create|generate|draw|design|make|edit|produce)\b/i.test(message)
    && /\b(image|picture|photo|illustration|artwork|poster|banner|graphic|thumbnail|logo|visual|ad creative)\b/i.test(message);
}

async function invokeImageTool(endpoint, target, prompt, signal) {
  const invoke = async (action, args = {}) => {
    const response = await fetch(endpoint, {
      method: "POST",
      signal,
      headers: { Authorization: `Bearer ${env.OPENCLAW_GATEWAY_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ tool: "image_generate", action, args, agentId: target.id, sessionKey: "main" }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.ok === false) {
      const detail = payload.error?.message || `OpenClaw image tool is unavailable (${response.status})`;
      throw new ApiError(response.status === 401 || response.status === 403 ? response.status : 503, detail);
    }
    return payload.result ?? payload;
  };

  let result = await invoke("generate", { prompt, count: 1 });
  let parsed = extractReply(result, result);
  if (parsed.images.length) return { ...parsed, reply: parsed.reply || "I created the image you requested." };

  const receipt = JSON.stringify(result);
  const taskId = result?.taskId || result?.task?.id || result?.details?.taskId || receipt.match(/\b(?:taskId|task_id)\b["'\s:=]+([a-z0-9_-]+)/i)?.[1];
  if (!taskId) throw new ApiError(503, "OpenClaw started no visible image result. Check that an image provider is configured and enabled.");

  const deadline = Date.now() + 220000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    result = await invoke("status");
    parsed = extractReply(result, result);
    if (parsed.images.length) return { ...parsed, reply: parsed.reply || "I created the image you requested." };
    const state = String(result?.status || result?.state || "").toLowerCase();
    if (["failed", "error", "cancelled", "canceled"].includes(state)) {
      throw new ApiError(502, result?.error || result?.message || "OpenClaw could not generate the image.");
    }
  }
  throw new ApiError(504, "Image generation is taking too long. Check the OpenClaw image task and try again.");
}

export async function sendAgentMessage(userId, { agent, message, conversationId, stream = false }, { onDelta, signal } = {}) {
  const target = agents[agent];
  if (!target) throw new ApiError(400, "Unknown Digital Marketing agent");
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
  const timeout = setTimeout(() => controller.abort(), 240000);
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener("abort", abortFromCaller, { once: true });
  try {
    if (looksLikeImageRequest(message)) {
      const endpoint = new URL("/tools/invoke", env.OPENCLAW_GATEWAY_CHAT_URL);
      const result = await invokeImageTool(endpoint, target, message, controller.signal);
      return { agent: target.name, ...result };
    }

    const departmentLeadGuidance = target.id === "main"
      ? " You coordinate this department: for team-wide or cross-channel updates, delegate to the relevant available specialist agents, compare their findings, and return one prioritized summary. Do not claim a specialist was consulted unless the delegation actually happened."
      : " Stay within your specialist responsibility and give the department lead a concise, source-aware result.";
    const response = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${env.OPENCLAW_GATEWAY_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: `openclaw/${target.id}`,
        user: `igcsm-crm:${userId}:${conversationId}`,
        messages: [
          { role: "system", content: `You are ${target.name}, a named specialist in the IGCSM Foundation Digital Marketing department. Identify yourself by this name, never as ChatGPT or a generic AI. Answer in a concise, conversational way suitable for being read aloud. Use only tools and data actually available to you; clearly say when a connection or source is unavailable. If the user asks you to create, generate, draw, design, or edit an image, use the image_generate tool when available. Return generated images as image attachments in your final response and include a short caption. Never claim an image was created if no image attachment was produced.${departmentLeadGuidance}` },
          { role: "user", content: message },
        ],
        stream: Boolean(stream && onDelta),
        max_completion_tokens: 1200,
      }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new ApiError(response.status === 401 || response.status === 403 ? response.status : 502, payload.error?.message || `OpenClaw request failed (${response.status})`);
    }

    if (stream && onDelta && response.headers.get("content-type")?.includes("text/event-stream")) {
      if (!response.body) throw new ApiError(502, "OpenClaw opened a stream without a response body");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let reply = "";
      let lastPayload = {};
      const consumeLine = (line) => {
        if (!line.startsWith("data:")) return;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") return;
        let chunk;
        try { chunk = JSON.parse(data); } catch { return; }
        lastPayload = chunk;
        const delta = chunk.choices?.[0]?.delta?.content;
        const text = typeof delta === "string" ? delta : Array.isArray(delta)
          ? delta.map((part) => part?.text || "").join("")
          : "";
        if (text) {
          reply += text;
          onDelta(text);
        }
      };
      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";
        lines.forEach(consumeLine);
        if (done) break;
      }
      if (buffer) consumeLine(buffer);
      const lastMessage = lastPayload.choices?.[0]?.message;
      const parsed = extractReply(lastMessage || { content: reply }, lastPayload);
      const result = { reply: parsed.reply || reply, images: parsed.images };
      if (!result.reply && !result.images.length) throw new ApiError(502, "OpenClaw returned an empty reply");
      return { agent: target.name, ...result };
    }

    const payload = await response.json().catch(() => ({}));
    const messageResult = payload.choices?.[0]?.message;
    const result = messageResult ? extractReply(messageResult, payload) : { reply: "", images: [] };
    if (!result.reply && !result.images.length) throw new ApiError(502, "OpenClaw returned an empty reply");
    return { agent: target.name, ...result };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === "AbortError") throw new ApiError(504, "The agent took too long to reply. Please try again.");
    throw new ApiError(502, "Could not reach the OpenClaw Gateway. Check its URL and private network access.");
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}

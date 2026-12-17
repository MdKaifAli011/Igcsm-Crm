import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const agentIds = {
  "digital-marketing-lead": "main",
  "seo-website-growth": "bot-937efd46-a3e8-4564-8c85-ca648571ce8a",
  "content-blog": "bot-349dfeb2-0cf6-4bf7-a399-88f102d48fa9",
  "social-media": "bot-e1b0d288-11c8-4ced-aa6e-5a0a6c8f3b96",
  "meta-ads": "bot-96279e9f-5ac4-4813-80f9-e7ff287c83ce",
  "website-leads-crm": "bot-aa3758cf-b851-4efa-8dd2-58a157e49c42",
  "analytics-reporting": "bot-1fa2f460-7aba-4353-b6eb-cc43123b67bc",
};
const sessions = new Map();
const identityPath = process.env.OPENCLAW_DEVICE_IDENTITY_PATH || join(process.cwd(), ".openclaw-device.json");

function gatewayUrl() {
  if (env.OPENCLAW_GATEWAY_WS_URL) return env.OPENCLAW_GATEWAY_WS_URL;
  const url = new URL(env.OPENCLAW_GATEWAY_CHAT_URL);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.pathname = "/";
  url.search = "";
  return url.href;
}

function gatewayHttpBase() {
  // The broker token returned by talk.client.create belongs to that Gateway.
  // Prefer a private HTTP route when configured, otherwise use the WSS host.
  const url = new URL(env.OPENCLAW_GATEWAY_HTTP_URL || env.OPENCLAW_GATEWAY_WS_URL || env.OPENCLAW_GATEWAY_CHAT_URL);
  if (url.protocol === "wss:") url.protocol = "https:";
  else if (url.protocol === "ws:") url.protocol = "http:";
  url.pathname = "/";
  url.search = "";
  url.hash = "";
  return url;
}

async function loadIdentity() {
  try { return JSON.parse(await readFile(identityPath, "utf8")); } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const rawPublic = publicKey.export({ format: "der", type: "spki" }).subarray(-32);
  const identity = {
    deviceId: createHash("sha256").update(rawPublic).digest("hex"),
    publicKey: rawPublic.toString("base64url"),
    privateKey: privateKey.export({ format: "pem", type: "pkcs8" }).toString(),
  };
  await mkdir(join(identityPath, ".."), { recursive: true, mode: 0o700 });
  await writeFile(identityPath, JSON.stringify(identity), { mode: 0o600, flag: "wx" });
  await chmod(identityPath, 0o600);
  return identity;
}

function sendFrame(socket, frame) {
  if (socket.readyState !== WebSocket.OPEN) throw new ApiError(503, "OpenClaw Gateway connection closed");
  socket.send(JSON.stringify(frame));
}

async function connectGateway() {
  if (!env.OPENCLAW_GATEWAY_CHAT_URL || !env.OPENCLAW_GATEWAY_TOKEN) throw new ApiError(503, "OpenClaw Gateway URL and token must be configured on the backend");
  if (typeof globalThis.WebSocket !== "function") throw new ApiError(503, "The backend Node.js runtime must provide WebSocket (Node.js 20.10 or newer)");
  const socket = new globalThis.WebSocket(gatewayUrl());
  const identity = await loadIdentity();
  const pending = new Map();
  let challenge;
  let hello;
  let seq = 0;
  let readyResolve;
  let readyReject;
  const ready = new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; });
  const timeout = setTimeout(() => readyReject(new ApiError(504, "OpenClaw Gateway handshake timed out")), 20000);

  socket.addEventListener("message", (event) => {
    let frame;
    try { frame = JSON.parse(String(event.data)); } catch { return; }
    if (frame.type === "event" && frame.event === "connect.challenge") {
      challenge = frame.payload;
      const client = { id: "gateway-client", version: "1.0.0", platform: "linux", mode: "backend", deviceFamily: "server" };
      const role = "operator";
      const scopes = ["operator.talk"];
      const signedAtMs = Number(challenge?.ts);
      const nonce = String(challenge?.nonce || "");
      if (!Number.isSafeInteger(signedAtMs) || signedAtMs < 0 || !nonce) { readyReject(new ApiError(502, "OpenClaw sent an invalid device challenge")); return; }
      const payload = ["v3", identity.deviceId, client.id, client.mode, role, scopes.join(","), String(signedAtMs), env.OPENCLAW_GATEWAY_TOKEN, nonce, client.platform, client.deviceFamily].join("|");
      const privateKey = createPrivateKey(identity.privateKey);
      const publicKey = createPublicKey(privateKey).export({ format: "der", type: "spki" }).subarray(-32).toString("base64url");
      const signature = sign(null, Buffer.from(payload, "utf8"), privateKey).toString("base64url");
      sendFrame(socket, { type: "req", id: `connect-${++seq}`, method: "connect", params: {
        minProtocol: 4, maxProtocol: 4, client, role, scopes, caps: [], commands: [], permissions: {},
        auth: { token: env.OPENCLAW_GATEWAY_TOKEN }, locale: "en-US", userAgent: "igcsm-crm/1.0.0",
        device: { id: identity.deviceId, publicKey, signature, signedAt: signedAtMs, nonce },
      } });
      return;
    }
    if (frame.type === "res" && String(frame.id).startsWith("connect-")) {
      if (!frame.ok) {
        const details = frame.error?.details || {};
        const error = new ApiError(403, `OpenClaw device authorization required (${details.code || frame.error?.message || "connect rejected"}). Approve device ${identity.deviceId}${details.requestId ? ` with request ${details.requestId}` : ""}.`, { deviceId: identity.deviceId, requestId: details.requestId || "" });
        error.deviceId = identity.deviceId;
        error.requestId = details.requestId;
        readyReject(error);
      } else {
        hello = frame.payload;
        readyResolve({ socket, hello });
      }
      clearTimeout(timeout);
      return;
    }
    const entry = pending.get(frame.id);
    if (entry && frame.type === "res") {
      pending.delete(frame.id);
      frame.ok ? entry.resolve(frame.payload) : entry.reject(new ApiError(502, frame.error?.message || "OpenClaw Talk request failed"));
      return;
    }
    if (frame.type === "event" && frame.event) {
      socket.emit?.("gateway-event", frame);
      socket.dispatchEvent(new CustomEvent("gateway-event", { detail: frame }));
    }
  });
  socket.addEventListener("error", () => readyReject(new ApiError(503, "Could not connect to the OpenClaw Gateway WebSocket")), { once: true });
  socket.addEventListener("close", () => {
    for (const item of pending.values()) item.reject(new ApiError(503, "OpenClaw Gateway connection closed"));
    pending.clear();
  });
  try {
    await ready;
  } catch (error) {
    clearTimeout(timeout);
    socket.close();
    throw error;
  }
  return {
    socket,
    hello,
    request(method, params) {
      const id = `rpc-${++seq}`;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        sendFrame(socket, { type: "req", id, method, params });
        setTimeout(() => {
          const item = pending.get(id);
          if (item) { pending.delete(id); item.reject(new ApiError(504, `OpenClaw ${method} timed out`)); }
        }, 30000).unref?.();
      });
    },
  };
}

export async function createTalkSession(userId, { agent }) {
  if (!agentIds[agent]) throw new ApiError(400, "Unknown Talk agent");
  if (sessions.size >= 12) throw new ApiError(429, "The CRM voice room has reached its active session limit");
  const connection = await connectGateway();
  const sessionKey = `agent:${agentIds[agent]}:main`;
  try {
    const result = await connection.request("talk.client.create", {
      mode: "realtime", transport: "webrtc", brain: "agent-consult", sessionKey,
      capabilities: ["gateway-control-v1"],
    });
    if (result.clientControl?.owner !== "gateway" || !result.clientSecret || !result.offerUrl || !result.voiceSessionId) {
      throw new ApiError(502, "OpenClaw did not return a Gateway-controlled WebRTC session. Check the Talk provider and Gateway version.");
    }
    const id = randomUUID();
    const session = { id, userId: String(userId), agent, sessionKey, voiceSessionId: result.voiceSessionId,
      clientSecret: result.clientSecret, offerUrl: result.offerUrl, connection, listeners: new Set(), createdAt: Date.now() };
    sessions.set(id, session);
    connection.socket.addEventListener("gateway-event", (event) => {
      const frame = event.detail;
      if (frame.event === "talk.event" && frame.payload?.voiceSessionId === session.voiceSessionId) {
        for (const listener of session.listeners) listener(frame.payload);
        if (frame.payload.talkEvent?.type === "session.closed") closeTalkSession(id, userId).catch(() => {});
      }
    });
    return { sessionId: id, voiceSessionId: session.voiceSessionId, agent, ready: true };
  } catch (error) {
    connection.socket.close();
    throw error;
  }
}

function requireSession(id, userId) {
  const session = sessions.get(id);
  if (!session || session.userId !== String(userId)) throw new ApiError(404, "Talk session not found");
  return session;
}

export async function exchangeTalkOffer(id, userId, offer) {
  const session = requireSession(id, userId);
  const endpoint = new URL(session.offerUrl, gatewayHttpBase());
  const response = await fetch(endpoint, { method: "POST", headers: { Authorization: `Bearer ${session.clientSecret}`, "Content-Type": "application/sdp" }, body: offer, signal: AbortSignal.timeout(30000) });
  const answer = await response.text();
  if (!response.ok) {
    let gatewayMessage = answer;
    try {
      const payload = JSON.parse(answer);
      gatewayMessage = payload?.error?.message || payload?.message || payload?.error || answer;
    } catch { /* Gateway may return a plain-text proxy/provider error. */ }
    if (typeof gatewayMessage !== "string") gatewayMessage = JSON.stringify(gatewayMessage);
    gatewayMessage = gatewayMessage
      .replace(/Bearer\s+[^\s"']+/gi, "Bearer [redacted]")
      .replace(/sk-[A-Za-z0-9_-]{12,}/g, "[redacted API key]")
      .replace(/(token|secret)(\s*[=:]\s*)[^\s,;"']+/gi, "$1$2[redacted]")
      .slice(0, 240);
    const details = { upstreamStatus: response.status, gatewayMessage: gatewayMessage || "No error details returned" };
    const statusCode = response.status === 401 || response.status === 403 ? 502 : response.status;
    throw new ApiError(statusCode, `OpenClaw WebRTC offer was rejected (${response.status}).`, details);
  }
  return answer;
}

export function subscribeTalkEvents(id, userId, listener) {
  const session = requireSession(id, userId);
  session.listeners.add(listener);
  return () => session.listeners.delete(listener);
}

export async function closeTalkSession(id, userId) {
  const session = sessions.get(id);
  if (!session || session.userId !== String(userId)) return;
  sessions.delete(id);
  try { await session.connection.request("talk.client.close", { sessionKey: session.sessionKey, voiceSessionId: session.voiceSessionId }); } catch { /* Gateway may already have ended the call */ }
  session.connection.socket.close();
}

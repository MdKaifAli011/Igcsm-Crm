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
    const result = await connection.request("talk.session.create", {
      mode: "realtime", transport: "gateway-relay", brain: "agent-consult", sessionKey,
    });
    const gatewaySessionId = result.sessionId || result.relaySessionId;
    if (!gatewaySessionId) {
      throw new ApiError(502, "OpenClaw did not return a Gateway-relay Talk session. Update the Gateway and check its realtime Talk configuration.");
    }
    const id = randomUUID();
    const gatewaySessionIds = [...new Set([result.sessionId, result.relaySessionId, result.voiceSessionId].filter((value) => typeof value === "string" && value))];
    const session = { id, userId: String(userId), agent, sessionKey, gatewaySessionId,
      gatewaySessionIds,
      connection, listeners: new Set(), createdAt: Date.now() };
    sessions.set(id, session);
    let didWarnAboutEventId = false;
    connection.socket.addEventListener("gateway-event", (event) => {
      const frame = event.detail;
      const payload = frame.payload || {};
      const talkEvent = payload.talkEvent || payload;
      if (frame.event !== "talk.event") return;
      const eventSessionIds = [payload.sessionId, payload.relaySessionId, payload.voiceSessionId, talkEvent.sessionId, talkEvent.relaySessionId, talkEvent.voiceSessionId].filter((value) => typeof value === "string" && value);
      const eventType = talkEvent.type || payload.type || "unknown";
      if (!eventSessionIds.some((eventId) => session.gatewaySessionIds.includes(eventId))) {
        if (!didWarnAboutEventId) {
          didWarnAboutEventId = true;
          console.warn("OpenClaw Talk event did not match its CRM session", { eventType, receivedSessionIds: eventSessionIds, expectedSessionIds: session.gatewaySessionIds });
        }
        return;
      }
      for (const listener of session.listeners) listener(payload);
      if (eventType === "session.closed" || payload.type === "close") closeTalkSession(id, userId).catch(() => {});
    });
    return { sessionId: id, agent, ready: true, transport: "gateway-relay" };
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

export async function appendTalkAudio(id, userId, audioBase64) {
  const session = requireSession(id, userId);
  return session.connection.request("talk.session.appendAudio", {
    sessionId: session.gatewaySessionId,
    audioBase64,
  });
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
  try { await session.connection.request("talk.session.close", { sessionId: session.gatewaySessionId }); } catch { /* Gateway may already have ended the call */ }
  session.connection.socket.close();
}

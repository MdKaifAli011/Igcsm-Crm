import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "../config/env.js";
import GoogleIntegration from "../models/GoogleIntegration.js";
import GoogleOAuthState from "../models/GoogleOAuthState.js";
import { ApiError } from "../utils/ApiError.js";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const REQUIRED_SCOPES = [
  "https://www.googleapis.com/auth/webmasters.readonly",
  "https://www.googleapis.com/auth/analytics.readonly",
];

function requireOAuthConfig() {
  if (!env.GOOGLE_OAUTH_CLIENT_ID || !env.GOOGLE_OAUTH_CLIENT_SECRET || !env.GOOGLE_OAUTH_REDIRECT_URI) {
    throw new ApiError(503, "Google OAuth is not configured on the backend yet");
  }
  let callback;
  try {
    callback = new URL(env.GOOGLE_OAUTH_REDIRECT_URI);
  } catch {
    throw new ApiError(503, "GOOGLE_OAUTH_REDIRECT_URI must be a valid URL");
  }
  if (callback.protocol !== "https:" && callback.hostname !== "localhost" && callback.hostname !== "127.0.0.1") {
    throw new ApiError(503, "The Google OAuth callback must use HTTPS outside local development");
  }
  getEncryptionKey();
}

function getEncryptionKey() {
  if (!/^[a-f0-9]{64}$/i.test(env.GOOGLE_TOKEN_ENCRYPTION_KEY)) {
    throw new ApiError(503, "GOOGLE_TOKEN_ENCRYPTION_KEY must be 32 random bytes encoded as 64 hexadecimal characters");
  }
  return Buffer.from(env.GOOGLE_TOKEN_ENCRYPTION_KEY, "hex");
}

function encryptTokens(tokens) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(tokens), "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

function decryptTokens(value) {
  const [ivText, tagText, ciphertextText] = value.split(".");
  if (!ivText || !tagText || !ciphertextText) throw new ApiError(500, "Stored Google credentials are invalid");
  const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(ciphertextText, "base64url")),
    decipher.final(),
  ]).toString("utf8");
  return JSON.parse(plaintext);
}

const hash = (value) => createHash("sha256").update(value).digest("hex");
const base64Url = (value) => Buffer.from(value).toString("base64url");

export async function createGoogleAuthorizationUrl(userId) {
  requireOAuthConfig();
  const state = randomBytes(32).toString("base64url");
  const codeVerifier = randomBytes(48).toString("base64url");
  const codeChallenge = base64Url(createHash("sha256").update(codeVerifier).digest());

  await GoogleOAuthState.create({
    stateHash: hash(state),
    userId,
    codeVerifier,
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });

  const params = new URLSearchParams({
    client_id: env.GOOGLE_OAUTH_CLIENT_ID,
    redirect_uri: env.GOOGLE_OAUTH_REDIRECT_URI,
    response_type: "code",
    scope: REQUIRED_SCOPES.join(" "),
    access_type: "offline",
    include_granted_scopes: "true",
    prompt: "consent",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

export async function completeGoogleAuthorization({ code, state, googleError }) {
  requireOAuthConfig();
  if (!state) throw new ApiError(400, "Google authorization state is missing");

  const stateRecord = await GoogleOAuthState.findOneAndDelete({ stateHash: hash(state) }).select("+codeVerifier");
  if (!stateRecord || stateRecord.expiresAt <= new Date()) {
    throw new ApiError(400, "Google authorization expired. Start the connection again.");
  }
  if (googleError) throw new ApiError(400, "Google access was cancelled or denied");
  if (!code) throw new ApiError(400, "Google did not return an authorization code");

  const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_OAUTH_CLIENT_ID,
      client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
      code,
      code_verifier: stateRecord.codeVerifier,
      grant_type: "authorization_code",
      redirect_uri: env.GOOGLE_OAUTH_REDIRECT_URI,
    }),
  });
  const tokens = await tokenResponse.json().catch(() => ({}));
  if (!tokenResponse.ok || !tokens.access_token) {
    console.error("Google OAuth token exchange failed with status", tokenResponse.status);
    throw new ApiError(502, "Google could not complete the connection. Check the OAuth client and callback URL.");
  }

  const grantedScopes = (tokens.scope || "").split(" ").filter(Boolean);
  const missingScopes = REQUIRED_SCOPES.filter((scope) => !grantedScopes.includes(scope));
  if (missingScopes.length) throw new ApiError(403, "Google did not grant all required read-only permissions");

  const existing = await GoogleIntegration.findOne({ userId: stateRecord.userId }).select("+tokenCiphertext");
  if (!tokens.refresh_token && existing) {
    const previousTokens = decryptTokens(existing.tokenCiphertext);
    tokens.refresh_token = previousTokens.refresh_token;
  }
  if (!tokens.refresh_token) {
    throw new ApiError(502, "Google did not return offline access. Reconnect and approve the requested access.");
  }

  const accessTokenExpiresAt = tokens.expires_in
    ? new Date(Date.now() + Number(tokens.expires_in) * 1000)
    : null;
  tokens.expiry_date = accessTokenExpiresAt?.getTime() || null;
  await GoogleIntegration.findOneAndUpdate(
    { userId: stateRecord.userId },
    {
      userId: stateRecord.userId,
      tokenCiphertext: encryptTokens(tokens),
      scopes: grantedScopes,
      connectedAt: new Date(),
      accessTokenExpiresAt,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
  );
}

export async function getGoogleConnectionStatus(userId) {
  const record = await GoogleIntegration.findOne({ userId }).select("scopes connectedAt accessTokenExpiresAt openClawTokenCreatedAt").lean();
  if (!record) return { connected: false, openClawMcpTokenActive: false };
  return {
    connected: true,
    scopes: record.scopes,
    connectedAt: record.connectedAt,
    accessTokenExpiresAt: record.accessTokenExpiresAt,
    openClawMcpTokenActive: Boolean(record.openClawTokenCreatedAt),
  };
}

export async function createOpenClawMcpToken(userId) {
  const record = await GoogleIntegration.findOne({ userId });
  if (!record) throw new ApiError(409, "Connect Google before creating an OpenClaw token");
  const token = `igcsm_mcp_${randomBytes(32).toString("base64url")}`;
  record.openClawTokenHash = hash(token);
  record.openClawTokenCreatedAt = new Date();
  await record.save();
  return token;
}

export async function revokeOpenClawMcpToken(userId) {
  await GoogleIntegration.updateOne(
    { userId },
    { $set: { openClawTokenHash: null, openClawTokenCreatedAt: null } },
  );
}

export async function getGoogleAccessToken(userId) {
  const record = await GoogleIntegration.findOne({ userId }).select("+tokenCiphertext");
  if (!record) throw new ApiError(409, "Google is not connected for this CRM account");
  const credentials = decryptTokens(record.tokenCiphertext);
  if (credentials.expiry_date && Number(credentials.expiry_date) > Date.now() + 60_000) {
    return credentials.access_token;
  }

  const refreshedResponse = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_OAUTH_CLIENT_ID,
      client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
      refresh_token: credentials.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const refreshed = await refreshedResponse.json().catch(() => ({}));
  if (!refreshedResponse.ok || !refreshed.access_token) {
    throw new ApiError(401, "Google access expired. Reconnect the Google account.");
  }

  const updatedCredentials = {
    ...credentials,
    ...refreshed,
    refresh_token: credentials.refresh_token,
    expiry_date: Date.now() + Number(refreshed.expires_in || 3600) * 1000,
  };
  record.tokenCiphertext = encryptTokens(updatedCredentials);
  record.accessTokenExpiresAt = new Date(updatedCredentials.expiry_date);
  await record.save();
  return updatedCredentials.access_token;
}

export async function disconnectGoogle(userId) {
  await GoogleIntegration.deleteOne({ userId });
}

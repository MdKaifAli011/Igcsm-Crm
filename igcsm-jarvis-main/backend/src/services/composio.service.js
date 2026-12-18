const { getComposioClient } = require("../config/clients");

const COMPOSIO_APP_MAP = {
  "meta-ads": "facebook",
  "google-analytics": "google_analytics",
  "google-search-console": "google_search_console",
  gmail: "gmail",
  "google-sheets": "googlesheets",
  notion: "notion",
};

function normalizeToolkit(appName = "") {
  const key = String(appName).toLowerCase().trim();
  return COMPOSIO_APP_MAP[key] || key.replace(/-/g, "_");
}

const sessionCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

function clearSessionCache(userId = "default-admin") {
  sessionCache.delete(userId);
}

async function createConnectionLink({
  userId = "default-admin",
  appName,
  redirectUrl,
}) {
  clearSessionCache(userId);
  const composio = getComposioClient();
  if (!composio) {
    return {
      configured: false,
      message: "COMPOSIO_API_KEY is not set in backend/.env yet.",
      redirectUrl: null,
    };
  }

  const toolkit = normalizeToolkit(appName);

  try {
    const session = await composio.create(userId);
    const connectionRequest = await session.authorize(toolkit, {
      callbackUrl:
        redirectUrl ||
        `${process.env.FRONTEND_URL || "http://localhost:3000"}/integrations`,
    });

    return {
      configured: true,
      connectionId: connectionRequest?.id || null,
      redirectUrl: connectionRequest?.redirectUrl || null,
    };
  } catch (err) {
    const detail =
      err?.response?.data?.message ||
      err?.message ||
      `Could not start Composio OAuth for ${toolkit}.`;
    throw new Error(detail);
  }
}

async function getConnectedApps(userId = "default-admin") {
  const composio = getComposioClient();
  if (!composio) {
    return { configured: false, accounts: [] };
  }

  try {
    const res = await composio.connectedAccounts.list({
      userIds: [userId],
    });
    const items = res?.items || res || [];
    return {
      configured: true,
      accounts: Array.isArray(items)
        ? items.map((acc) => ({
            id: acc.id,
            appName: acc.toolkit?.slug || acc.appName || "unknown",
            status: acc.status,
          }))
        : [],
    };
  } catch (err) {
    return {
      configured: true,
      accounts: [],
      warning: err?.message || "Failed to fetch live Composio accounts",
    };
  }
}

async function getSessionAndTools(userId = "default-admin", allowedApps = []) {
  const composio = getComposioClient();
  if (!composio) return { composio: null, session: null, tools: [] };

  const toolkits = allowedApps.map(normalizeToolkit).filter(Boolean);
  const cacheKey = `${userId}:${toolkits.sort().join(",")}`;
  const cached = sessionCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return { composio, session: cached.session, tools: cached.tools };
  }

  try {
    const session = toolkits.length
      ? await composio.create(userId, { toolkits })
      : await composio.create(userId);
    const tools = await session.tools();
    const safeTools = Array.isArray(tools) ? tools.slice(0, 20) : [];
    sessionCache.set(cacheKey, { session, tools: safeTools, ts: Date.now() });
    return {
      composio,
      session,
      tools: safeTools,
    };
  } catch {
    return { composio, session: null, tools: [] };
  }
}

async function getToolsForApp({ userId = "default-admin", apps = [] }) {
  if (!apps.length) return [];
  const { tools } = await getSessionAndTools(userId);
  return tools;
}

async function sendApprovedEmail({
  userId = "default-admin",
  to,
  subject,
  body,
}) {
  const composio = getComposioClient();
  if (!composio) {
    throw new Error("COMPOSIO_API_KEY is not configured");
  }
  const result = await composio.tools.execute("GMAIL_SEND_EMAIL", {
    userId,
    arguments: {
      recipient_email: to,
      subject,
      body,
    },
  });
  return result;
}

module.exports = {
  createConnectionLink,
  getConnectedApps,
  getToolsForApp,
  getSessionAndTools,
  sendApprovedEmail,
};

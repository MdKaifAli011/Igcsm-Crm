const {
  createConnectionLink,
  getConnectedApps,
} = require("../services/composio.service");
const {
  listAppConnections,
  upsertAppConnection,
} = require("../services/supabase.service");

async function listIntegrations(req, res, next) {
  try {
    const userId = req.query.userId || "default-admin";
    const [dbResult, composioResult] = await Promise.all([
      listAppConnections(userId),
      getConnectedApps(userId),
    ]);

    res.json({
      ok: true,
      storage: dbResult.source,
      composioConfigured: composioResult.configured,
      connections: dbResult.connections,
      liveAccounts: composioResult.accounts,
    });
  } catch (err) {
    next(err);
  }
}

async function connectIntegration(req, res, next) {
  try {
    const { userId = "default-admin", appName, redirectUrl } = req.body;
    if (!appName) {
      return res.status(400).json({ ok: false, error: "appName is required" });
    }

    const result = await createConnectionLink({ userId, appName, redirectUrl });

    await upsertAppConnection({
      userId,
      appName,
      composioConnectionId: result.connectionId,
      status: result.configured ? "pending" : "demo_connected",
    });

    res.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listIntegrations,
  connectIntegration,
};

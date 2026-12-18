const {
  MARKETING_AGENTS,
  findMarketingAgent,
} = require("../agents/marketing.agents");
const { getToolsForApp } = require("../services/composio.service");
const { runAgentWithGemini } = require("../services/gemini.service");
const { saveTask } = require("../services/supabase.service");

async function listAgents(req, res) {
  res.json({
    ok: true,
    department: "digital-marketing",
    agents: MARKETING_AGENTS,
  });
}

async function runAgentTask(req, res, next) {
  try {
    const {
      userId = "default-admin",
      userName = "Kaif",
      agentId = "01",
      appName = "General",
      prompt,
    } = req.body;

    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ ok: false, error: "prompt is required" });
    }

    const agent = findMarketingAgent(agentId);
    const tools = await getToolsForApp({
      userId,
      apps: appName !== "General" ? [appName] : agent.allowedApps.slice(0, 1),
    });

    const aiResult = await runAgentWithGemini({
      agent,
      userId,
      userName,
      appName,
      prompt: prompt.trim(),
    });

    const saved = await saveTask({
      user_id: userId,
      department_slug: "digital-marketing",
      agent_code: agent.code,
      agent_name: agent.name,
      app_name: appName,
      prompt: prompt.trim(),
      summary: aiResult.summary,
      raw_result: {
        geminiConfigured: aiResult.configured,
        toolCount: tools.length,
        requiresApproval: agent.requiresApproval,
      },
      status: agent.requiresApproval ? "needs_approval" : "completed",
    });

    res.json({
      ok: true,
      storage: saved.source,
      geminiConfigured: aiResult.configured,
      task: saved.task,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAgents,
  runAgentTask,
};

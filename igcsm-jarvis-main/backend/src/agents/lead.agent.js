const { MARKETING_AGENTS, findMarketingAgent } = require("./marketing.agents");
const { runAgentWithGemini } = require("../services/gemini.service");
const { listTasks } = require("../services/supabase.service");

const EXPLICIT_AGENT_NAMES = [
  { code: "01", names: ["maya"] },
  { code: "02", names: ["aarav", "arav"] },
  { code: "03", names: ["riya", "ria"] },
  { code: "04", names: ["neha"] },
  { code: "05", names: ["kabir", "kabeer"] },
  { code: "06", names: ["vikram"] },
  { code: "07", names: ["ananya", "aanya"] },
  { code: "08", names: ["jarvis"] },
];

const AGENT_KEYWORDS = [
  { code: "02", keywords: ["seo", "website", "ranking", "rank", "url", "clicks", "impressions", "indexing", "sgtu"] },
  { code: "03", keywords: ["content", "blog", "article", "draft"] },
  { code: "04", keywords: ["social", "instagram", "facebook", "reel", "post"] },
  { code: "05", keywords: ["meta ads", "ads", "ad spend", "campaign", "roas"] },
  { code: "06", keywords: ["crm", "leads", "website leads", "follow-up"] },
  { code: "07", keywords: ["analytics", "reporting", "traffic", "metrics", "ga4"] },
  { code: "08", keywords: ["desktop", "chrome", "notepad", "screenshot", "volume", "kholo", "system", "laptop", "calculator", "youtube", "song", "gaana", "music", "video", "play", "skip", "new tab", "close tab", "scroll"] },
  { code: "01", keywords: ["lead", "digital marketing", "summary", "overall"] },
];

function isStandupRequest(text = "") {
  const lower = text.toLowerCase();
  return (
    lower.includes("standup") ||
    lower.includes("one by one") ||
    lower.includes("everyone report") ||
    lower.includes("all team") ||
    lower.includes("full report")
  );
}

const lastActiveAgentByUser = new Map();

function detectTargetAgent(text = "", userId = "default-admin", fallbackCode = null) {
  const lower = text.toLowerCase();

  // 1. Always prioritize explicit agent name if spoken
  for (const entry of EXPLICIT_AGENT_NAMES) {
    if (entry.names.some((n) => new RegExp(`\\b${n}\\b`, "i").test(lower))) {
      const matched = findMarketingAgent(entry.code);
      lastActiveAgentByUser.set(userId, matched.code);
      return matched;
    }
  }

  // 2. Otherwise match by task/domain keywords
  for (const entry of AGENT_KEYWORDS) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      const matched = findMarketingAgent(entry.code);
      lastActiveAgentByUser.set(userId, matched.code);
      return matched;
    }
  }
  if (fallbackCode) {
    const matched = findMarketingAgent(fallbackCode);
    lastActiveAgentByUser.set(userId, matched.code);
    return matched;
  }
  const previousCode = lastActiveAgentByUser.get(userId);
  if (previousCode) {
    return findMarketingAgent(previousCode);
  }
  return MARKETING_AGENTS[0];
}

async function generateStandupReports({ userId = "default-admin", userName = "Kaif" }) {
  const { tasks } = await listTasks(userId);

  const reports = await Promise.all(
    MARKETING_AGENTS.map(async (agent) => {
      const recentForAgent = tasks.filter((t) => t.agent_code === agent.code).slice(0, 2);
      const contextSummary = recentForAgent.length
        ? recentForAgent.map((t) => t.summary).join(" | ")
        : "No new tasks logged today yet.";

      const ai = await runAgentWithGemini({
        agent,
        userName,
        appName: "Boardroom Standup",
        prompt: `Give a short 2-sentence spoken standup update for ${userName} in a natural conversational tone. Recent activity: ${contextSummary}`,
      });

      return {
        code: agent.code,
        name: agent.name,
        initials: agent.initials,
        voiceId: agent.voiceId,
        requiresApproval: agent.requiresApproval,
        script: ai.summary,
      };
    })
  );

  return reports;
}

module.exports = {
  isStandupRequest,
  detectTargetAgent,
  generateStandupReports,
};

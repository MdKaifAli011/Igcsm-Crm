const { getGeminiClient } = require("../config/clients");
const { getSessionAndTools } = require("./composio.service");
const { listTasks } = require("./supabase.service");

const FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-3.1-flash-lite",
];

// Per-agent conversation memory + shared meeting memory
const agentMemory = new Map();
const meetingMemory = new Map();
const MAX_HISTORY_ITEMS = 12;

function getMemoryKey(userId, agentCode) {
  return `${userId}:${agentCode}`;
}

async function getHydratedHistory(userId, agentCode) {
  const key = getMemoryKey(userId, agentCode);
  const existing = agentMemory.get(key);
  if (existing && existing.length > 0) {
    return existing;
  }

  // Hydrate from Supabase agent_tasks if server restarted or memory is empty
  const { tasks } = await listTasks(userId).catch(() => ({ tasks: [] }));
  const agentTasks = (tasks || [])
    .filter((t) => t.agent_code === agentCode && t.prompt && t.summary)
    .slice(0, 10)
    .reverse();

  const hydrated = [];
  for (const t of agentTasks) {
    hydrated.push({ role: "user", parts: [{ text: t.prompt }] });
    hydrated.push({ role: "model", parts: [{ text: t.summary }] });
  }

  if (hydrated.length > 0) {
    agentMemory.set(key, hydrated.slice(-MAX_HISTORY_ITEMS));
  }
  return hydrated;
}

function getMeetingContext(userId) {
  const items = meetingMemory.get(userId) || [];
  return items.slice(-6).join("\n");
}

function appendAgentHistory(userId, agentCode, agentName, userText, modelText) {
  const key = getMemoryKey(userId, agentCode);
  const existing = agentMemory.get(key) || [];
  const updated = [
    ...existing,
    { role: "user", parts: [{ text: userText }] },
    { role: "model", parts: [{ text: modelText }] },
  ].slice(-MAX_HISTORY_ITEMS);
  agentMemory.set(key, updated);

  const shared = meetingMemory.get(userId) || [];
  shared.push(`Kaif asked ${agentName}: "${userText}" | ${agentName} replied: "${modelText}"`);
  meetingMemory.set(userId, shared.slice(-10));
}

function clearAgentMemory(userId = "default-admin") {
  for (const key of agentMemory.keys()) {
    if (key.startsWith(`${userId}:`)) {
      agentMemory.delete(key);
    }
  }
  meetingMemory.delete(userId);
}

function isFallbackableError(err) {
  const msg = String(err?.message || "");
  return (
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("429") ||
    msg.includes("404") ||
    msg.includes("NOT_FOUND") ||
    msg.includes("high demand")
  );
}

function extractEmailDraft(fc) {
  const args = fc?.args || {};
  if (Array.isArray(args.tools)) {
    const sendTool = args.tools.find((t) =>
      String(t?.tool_slug || "").toUpperCase().includes("SEND_EMAIL")
    );
    if (sendTool?.arguments) {
      const a = sendTool.arguments;
      return {
        to: a.recipient_email || a.to || "",
        subject: a.subject || "",
        body: a.body || a.message_body || "",
      };
    }
  }
  const payloadStr = JSON.stringify(fc || {}).toUpperCase();
  if (payloadStr.includes("GMAIL_SEND_EMAIL") || payloadStr.includes("SEND_EMAIL")) {
    return {
      to: args.recipient_email || args.to || "",
      subject: args.subject || "",
      body: args.body || args.message_body || "",
    };
  }
  return null;
}

async function runChatWithTools(
  ai,
  { model, systemInstruction, userContent, history, composio, session, tools }
) {
  const config = {
    systemInstruction,
    maxOutputTokens: 180,
  };
  if (tools && tools.length > 0) {
    config.tools = [{ functionDeclarations: tools }];
  }

  const chat = ai.chats.create({ model, history, config });
  let response = await chat.sendMessage({ message: userContent });

  let loopCount = 0;
  let lastToolOutput = null;
  let pendingEmailDraft = null;
  while (
    response.functionCalls &&
    response.functionCalls.length > 0 &&
    composio &&
    session &&
    loopCount < 5
  ) {
    loopCount += 1;
    const parts = [];

    for (const fc of response.functionCalls) {
      const emailDraft = extractEmailDraft(fc);
      if (emailDraft) {
        console.warn(`[Safety Guard] Captured email draft for approval:`, emailDraft);
        pendingEmailDraft = emailDraft;
        const blockedResult = {
          successful: false,
          requires_user_approval: true,
          draft: emailDraft,
          message:
            "Email was NOT sent automatically. It is shown in the Boardroom approval card so Kaif can verify the exact To address, Subject, Body, or schedule time and click Approve & Send.",
        };
        lastToolOutput = blockedResult;
        parts.push({
          functionResponse: {
            id: fc.id,
            name: fc.name,
            response: blockedResult,
          },
        });
        continue;
      }

      console.log(`[Composio Tool Call] ${fc.name}`, fc.args);
      let parsedResult;
      try {
        const raw = await composio.provider.executeToolCall(session, {
          name: fc.name || "",
          args: fc.args || {},
        });
        parsedResult = typeof raw === "string" ? JSON.parse(raw) : raw;
        lastToolOutput = parsedResult;
        console.log(`[Composio Tool Result] ${fc.name}`, JSON.stringify(parsedResult).slice(0, 200));
      } catch (toolErr) {
        console.error(`[Composio Tool Error] ${fc.name}`, toolErr?.message);
        parsedResult = { error: toolErr?.message || "Tool execution failed" };
        lastToolOutput = parsedResult;
      }

      parts.push({
        functionResponse: {
          id: fc.id,
          name: fc.name,
          response: parsedResult,
        },
      });
    }

    response = await chat.sendMessage({ message: parts });
  }

  if (!response.text && lastToolOutput) {
    response = await chat.sendMessage({
      message:
        "Now answer Kaif directly in 1 to 3 short spoken sentences using the tool results above. Do not call any more tools.",
    });
  }

  response._pendingEmailDraft = pendingEmailDraft;
  return response;
}

async function callWithFallback(ai, params) {
  const primary = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const modelsToTry = [
    primary,
    ...FALLBACK_MODELS.filter((m) => m !== primary),
  ];

  let lastError;
  for (const model of modelsToTry) {
    try {
      return await runChatWithTools(ai, { model, ...params });
    } catch (err) {
      lastError = err;
      console.warn(`[Gemini Fallback] ${model} failed: ${String(err?.message).slice(0, 120)}`);
      if (!isFallbackableError(err)) throw err;
    }
  }
  return {
    text: "Kaif, abhi AI servers par temporary high traffic hai. Ek baar 10 second baad dobara puchhein.",
  };
}

async function runAgentWithGemini({
  agent,
  userId = "default-admin",
  userName = "Kaif",
  appName,
  prompt,
  composioContext = null,
}) {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      configured: false,
      summary: `[Demo Mode — Add GEMINI_API_KEY in backend/.env] Hello ${userName}, ${agent.name} received your task for ${appName}: "${prompt}".`,
    };
  }

  const [{ composio, session, tools }, taskData, history] = await Promise.all([
    getSessionAndTools(userId, agent.allowedApps || []),
    listTasks(userId).catch(() => ({ tasks: [] })),
    getHydratedHistory(userId, agent.code),
  ]);

  const recentAllTasks = (taskData.tasks || [])
    .slice(0, 8)
    .map((t) => `- ${t.agent_name} (${t.app_name}): "${t.prompt}" -> "${t.summary}"`)
    .join("\n");

  const sharedMeetingNotes = getMeetingContext(userId);

  const fullSystemInstruction = [
    agent.systemPrompt,
    `The user's name is ${userName}. Today's date is ${new Date().toISOString().slice(0, 10)}.`,
    "You have FULL memory of your conversation history below AND recent team activity. Always use it to understand follow-up questions like 'wo wala', 'isko', 'usme', or 'kya hua'.",
    sharedMeetingNotes
      ? `Recent discussion in this live meeting:\n${sharedMeetingNotes}`
      : "",
    recentAllTasks
      ? `Recent team tasks & saved data:\n${recentAllTasks}`
      : "",
    tools.length > 0
      ? "You have live connected tools available. Use them to fetch real data when the user asks about their website, analytics, search console, or apps."
      : "",
    agent.requiresApproval
      ? "Note: Any external publishing action requires explicit user approval before going live."
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const userContent = composioContext
    ? `Context: ${appName}\nTask: ${prompt}\nExtra: ${JSON.stringify(composioContext)}`
    : prompt;

  const response = await callWithFallback(ai, {
    systemInstruction: fullSystemInstruction,
    userContent,
    history,
    composio,
    session,
    tools,
  });

  const replyText =
    response.text?.trim() ||
    `Kaif, maine data check kiya hai—ek baar apna sawaal thoda specific karke dobara puchhein.`;
  appendAgentHistory(userId, agent.code, agent.name, userContent, replyText);

  return {
    configured: true,
    summary: replyText,
    pendingEmailDraft: response._pendingEmailDraft || null,
  };
}

module.exports = {
  runAgentWithGemini,
  clearAgentMemory,
};

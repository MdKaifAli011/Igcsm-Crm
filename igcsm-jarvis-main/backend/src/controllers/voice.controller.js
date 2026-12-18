const {
  isStandupRequest,
  detectTargetAgent,
  generateStandupReports,
} = require("../agents/lead.agent");
const { runAgentWithGemini } = require("../services/gemini.service");
const { saveTask } = require("../services/supabase.service");
const { synthesizeSpeech } = require("../services/voice.service");

async function speakText(req, res, next) {
  try {
    const { text, voiceId } = req.body;
    const audio = await synthesizeSpeech({ text, voiceId });
    res.json({ ok: true, ...audio });
  } catch (err) {
    next(err);
  }
}

async function askBoardroom(req, res, next) {
  try {
    const {
      transcript,
      userId = "default-admin",
      userName = "Kaif",
      targetAgentCode = null,
      includeAudio = false,
    } = req.body;

    if (!transcript || !transcript.trim()) {
      return res.status(400).json({ ok: false, error: "transcript is required" });
    }

    if (isStandupRequest(transcript)) {
      const reports = await generateStandupReports({ userId, userName });
      const withAudio = await Promise.all(
        reports.map(async (item) => {
          try {
            const audio = await synthesizeSpeech({
              text: item.script,
              voiceId: item.voiceId,
            });
            return { ...item, audioBase64: audio.base64, mimeType: audio.mimeType };
          } catch {
            return { ...item, audioBase64: null };
          }
        })
      );

      return res.json({
        ok: true,
        mode: "standup",
        responses: withAudio,
      });
    }

    const agent = detectTargetAgent(transcript, userId, targetAgentCode);

    if (agent.code === "08") {
      const desktopUrl =
        process.env.DESKTOP_AGENT_URL || "http://127.0.0.1:5001";
      let desktopReply = "";
      let desktopActions = [];
      let requiresApproval = false;

      try {
        const resp = await fetch(`${desktopUrl}/run`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(45000),
          body: JSON.stringify({
            command: transcript.trim(),
            user_name: userName,
            use_vision: true,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data.detail || "Desktop agent error");
        }
        desktopReply = data.message || "Done.";
        desktopActions = data.actions || [];
        requiresApproval = Boolean(data.requires_approval);
      } catch (err) {
        const isTimeout =
          err?.name === "TimeoutError" || err?.name === "AbortError";
        desktopReply = isTimeout
          ? `${userName}, desktop task me zyada time lag gaya—ek chhota step karke bolein.`
          : `${userName}, Desktop Agent abhi offline hai. desktop-agent folder me Python server start karein.`;
      }

      saveTask({
        user_id: userId,
        department_slug: "digital-marketing",
        agent_code: agent.code,
        agent_name: agent.name,
        app_name: "Windows Desktop (PyAutoGUI)",
        prompt: transcript.trim(),
        summary: desktopReply,
        raw_result: { desktopActions, requiresApproval },
        status: requiresApproval ? "needs_approval" : "completed",
      }).catch((err) => console.error("Desktop saveTask error:", err.message));

      let audio = { base64: null, mimeType: "audio/mpeg" };
      if (includeAudio) {
        try {
          audio = await synthesizeSpeech({
            text: desktopReply,
            voiceId: agent.voiceId,
          });
        } catch {
          // Fallback if TTS fails
        }
      }

      return res.json({
        ok: true,
        mode: "desktop",
        responses: [
          {
            code: agent.code,
            name: agent.name,
            initials: agent.initials,
            voiceId: agent.voiceId,
            requiresApproval,
            script: desktopReply,
            audioBase64: audio.base64,
            mimeType: audio.mimeType,
          },
        ],
      });
    }

    const ai = await runAgentWithGemini({
      agent,
      userId,
      userName,
      appName: "IGCSM Digital Marketing Meeting",
      prompt: transcript.trim(),
    });

    const saved = await saveTask({
      user_id: userId,
      department_slug: "digital-marketing",
      agent_code: agent.code,
      agent_name: agent.name,
      app_name: ai.pendingEmailDraft ? "Gmail" : "Voice Boardroom",
      prompt: transcript.trim(),
      summary: ai.summary,
      raw_result: {
        voiceCommand: true,
        pendingEmail: ai.pendingEmailDraft || null,
      },
      status:
        ai.pendingEmailDraft || agent.requiresApproval
          ? "needs_approval"
          : "completed",
    });

    let audio = { base64: null, mimeType: "audio/mpeg" };
    if (includeAudio) {
      try {
        audio = await synthesizeSpeech({
          text: ai.summary,
          voiceId: agent.voiceId,
        });
      } catch {
        // Fallback gracefully if TTS is offline
      }
    }

    return res.json({
      ok: true,
      mode: "direct",
      taskId: saved.task?.id || null,
      pendingEmail: ai.pendingEmailDraft || null,
      responses: [
        {
          code: agent.code,
          name: agent.name,
          initials: agent.initials,
          voiceId: agent.voiceId,
          requiresApproval: agent.requiresApproval,
          script: ai.summary,
          audioBase64: audio.base64,
          mimeType: audio.mimeType,
        },
      ],
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  speakText,
  askBoardroom,
};

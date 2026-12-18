const { listTasks, updateTaskStatus } = require("../services/supabase.service");
const { sendApprovedEmail } = require("../services/composio.service");

const scheduledTimers = new Map();

async function getTasks(req, res, next) {
  try {
    const userId = req.query.userId || "default-admin";
    const result = await listTasks(userId);
    res.json({
      ok: true,
      storage: result.source,
      tasks: result.tasks,
    });
  } catch (err) {
    next(err);
  }
}

async function approveTask(req, res, next) {
  try {
    const { id } = req.params;
    const {
      decision = "approved",
      userId = "default-admin",
      emailOverride = null,
      scheduledFor = null,
    } = req.body;

    if (decision === "rejected" || decision === "cancelled") {
      const existingTimer = scheduledTimers.get(id);
      if (existingTimer) {
        clearTimeout(existingTimer);
        scheduledTimers.delete(id);
      }
      const result = await updateTaskStatus(id, decision);
      return res.json({ ok: true, storage: result.source, task: result.task });
    }

    if (scheduledFor && emailOverride?.to) {
      const targetTime = new Date(scheduledFor).getTime();
      const delayMs = targetTime - Date.now();
      if (Number.isNaN(targetTime) || delayMs <= 0) {
        return res.status(400).json({
          ok: false,
          error: "Please pick a valid future date & time to schedule.",
        });
      }

      const timer = setTimeout(async () => {
        try {
          await sendApprovedEmail({
            userId,
            to: emailOverride.to.trim(),
            subject: emailOverride.subject || "",
            body: emailOverride.body || "",
          });
          await updateTaskStatus(id, "completed");
        } catch (err) {
          console.error(`Scheduled email ${id} failed:`, err.message);
          await updateTaskStatus(id, "failed").catch(() => {});
        } finally {
          scheduledTimers.delete(id);
        }
      }, delayMs);

      scheduledTimers.set(id, timer);
      const result = await updateTaskStatus(id, "scheduled");
      return res.json({
        ok: true,
        storage: result.source,
        scheduledFor,
        task: result.task,
      });
    }

    let sendResult = null;
    if (emailOverride && emailOverride.to) {
      sendResult = await sendApprovedEmail({
        userId,
        to: emailOverride.to.trim(),
        subject: emailOverride.subject || "",
        body: emailOverride.body || "",
      });
    }

    const result = await updateTaskStatus(
      id,
      emailOverride ? "completed" : "approved"
    );
    res.json({
      ok: true,
      storage: result.source,
      task: result.task,
      sendResult,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getTasks,
  approveTask,
};

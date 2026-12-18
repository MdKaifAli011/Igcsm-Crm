const { getSupabaseAdmin } = require("../config/clients");

// In-memory fallback when Supabase .env keys are not yet configured
const memoryTasks = [];
const memoryConnections = new Map();

async function listTasks(userId = "default-admin") {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      source: "memory",
      tasks: memoryTasks.filter((t) => t.user_id === userId),
    };
  }

  const { data, error } = await supabase
    .from("agent_tasks")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new Error(`Supabase listTasks error: ${error.message}`);
  return { source: "supabase", tasks: data || [] };
}

async function saveTask(taskPayload) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const record = {
      id: `local-${Date.now()}`,
      created_at: new Date().toISOString(),
      ...taskPayload,
    };
    memoryTasks.unshift(record);
    return { source: "memory", task: record };
  }

  const { data, error } = await supabase
    .from("agent_tasks")
    .insert(taskPayload)
    .select()
    .single();

  if (error) throw new Error(`Supabase saveTask error: ${error.message}`);
  return { source: "supabase", task: data };
}

async function listAppConnections(userId = "default-admin") {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const rows = [];
    for (const [key, val] of memoryConnections.entries()) {
      if (key.startsWith(`${userId}:`)) rows.push(val);
    }
    return { source: "memory", connections: rows };
  }

  const { data, error } = await supabase
    .from("app_connections")
    .select("*")
    .eq("user_id", userId);

  if (error) {
    throw new Error(`Supabase listAppConnections error: ${error.message}`);
  }
  return { source: "supabase", connections: data || [] };
}

async function upsertAppConnection({
  userId = "default-admin",
  appName,
  composioConnectionId,
  status = "connected",
}) {
  const supabase = getSupabaseAdmin();
  const payload = {
    user_id: userId,
    app_name: appName,
    composio_connection_id: composioConnectionId || null,
    status,
    connected_at: status === "connected" ? new Date().toISOString() : null,
  };

  if (!supabase) {
    memoryConnections.set(`${userId}:${appName}`, payload);
    return { source: "memory", connection: payload };
  }

  const { data, error } = await supabase
    .from("app_connections")
    .upsert(payload, { onConflict: "user_id,app_name" })
    .select()
    .single();

  if (error) {
    throw new Error(`Supabase upsertAppConnection error: ${error.message}`);
  }
  return { source: "supabase", connection: data };
}

async function updateTaskStatus(taskId, status) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const idx = memoryTasks.findIndex((t) => t.id === taskId);
    if (idx === -1) throw new Error("Task not found");
    memoryTasks[idx] = { ...memoryTasks[idx], status };
    return { source: "memory", task: memoryTasks[idx] };
  }

  const { data, error } = await supabase
    .from("agent_tasks")
    .update({ status })
    .eq("id", taskId)
    .select()
    .single();

  if (error) throw new Error(`Supabase updateTaskStatus error: ${error.message}`);
  return { source: "supabase", task: data };
}

module.exports = {
  listTasks,
  saveTask,
  updateTaskStatus,
  listAppConnections,
  upsertAppConnection,
};

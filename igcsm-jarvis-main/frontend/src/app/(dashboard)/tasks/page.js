"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  Check,
  Clock,
  RefreshCw,
  X,
} from "lucide-react";

import { apiRequest } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const FILTERS = [
  { key: "all", label: "All Tasks" },
  { key: "scheduled", label: "Scheduled" },
  { key: "needs_approval", label: "Needs Approval" },
  { key: "completed", label: "Completed" },
];

export default function TasksAutomationsPage() {
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest("/api/tasks");
      setTasks(data.tasks || []);
    } catch {
      // Backend offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const channel = supabase
      .channel("tasks_page_realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "agent_tasks" },
        () => loadTasks()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadTasks]);

  const handleAction = async (task, decision) => {
    try {
      await apiRequest(`/api/tasks/${task.id}/approve`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          emailOverride:
            decision === "approved" ? task.raw_result?.pendingEmail || null : null,
        }),
      });
      toast.success(`Task ${decision}`);
      loadTasks();
    } catch (err) {
      toast.error("Action failed", { description: err.message });
    }
  };

  const filteredTasks =
    filter === "all" ? tasks : tasks.filter((t) => t.status === filter);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Tasks & Automations
          </h1>
          <p className="text-sm text-muted-foreground">
            Track scheduled emails, pending approvals, and all completed agent tasks.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadTasks}
          disabled={loading}
          className="rounded-xl"
        >
          <RefreshCw className={`mr-2 size-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card/70 p-1.5">
        {FILTERS.map((item) => (
          <Button
            key={item.key}
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setFilter(item.key)}
            className={cn(
              "h-8 rounded-lg px-3 text-xs font-medium",
              filter === item.key
                ? "bg-foreground text-background hover:bg-foreground/90 hover:text-background"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <Card className="rounded-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarClock className="size-4 text-emerald-500" />
            {FILTERS.find((f) => f.key === filter)?.label} ({filteredTasks.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead>App</TableHead>
                <TableHead>Instruction</TableHead>
                <TableHead>Result / Draft</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredTasks.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    No tasks found in this view.
                  </TableCell>
                </TableRow>
              ) : (
                filteredTasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell className="font-medium">
                      {task.agent_code} — {task.agent_name}
                    </TableCell>
                    <TableCell>{task.app_name}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">
                      {task.prompt}
                    </TableCell>
                    <TableCell className="max-w-[280px] truncate text-xs">
                      {task.raw_result?.pendingEmail
                        ? `To: ${task.raw_result.pendingEmail.to} | ${task.raw_result.pendingEmail.subject}`
                        : task.summary}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="gap-1 capitalize">
                        <Clock className="size-3" />
                        {task.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {task.status === "needs_approval" && (
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="outline"
                            className="size-7 rounded-lg text-emerald-500"
                            onClick={() => handleAction(task, "approved")}
                            title="Approve"
                          >
                            <Check className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            className="size-7 rounded-lg text-destructive"
                            onClick={() => handleAction(task, "rejected")}
                            title="Reject"
                          >
                            <X className="size-3.5" />
                          </Button>
                        </div>
                      )}
                      {task.status === "scheduled" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 rounded-lg text-xs text-destructive"
                          onClick={() => handleAction(task, "cancelled")}
                        >
                          Cancel
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  Plug,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { apiRequest } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase";
import { RunTaskDialog } from "@/components/features/run-task-dialog";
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

export default function OverviewPage() {
  const [tasks, setTasks] = useState([]);
  const [storageMode, setStorageMode] = useState("checking");
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest("/api/tasks");
      setTasks(data.tasks || []);
      setStorageMode(data.storage || "memory");
    } catch {
      setStorageMode("offline");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();

    const supabase = getSupabaseClient();
    if (!supabase) return;

    const channel = supabase
      .channel("agent_tasks_realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "agent_tasks" },
        () => {
          loadTasks();
        }
      )
      .subscribe();

    const handleApproval = async (taskId, decision) => {
    try {
      await apiRequest(`/api/tasks/${taskId}/approve`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      toast.success(`Task ${decision}`);
      loadTasks();
    } catch (err) {
      toast.error("Could not update task", { description: err.message });
    }
  };

  return () => {
      supabase.removeChannel(channel);
    };
  }, [loadTasks]);

  const handleApproval = async (taskId, decision) => {
    try {
      await apiRequest(`/api/tasks/${taskId}/approve`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      toast.success(`Task ${decision}`);
      loadTasks();
    } catch (err) {
      toast.error("Could not update task", { description: err.message });
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            IGCSM Command Center
          </h1>
          <p className="text-sm text-muted-foreground">
            Digital Marketing Department overview, connected apps, and saved agent reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setDialogOpen(true)}
            className="rounded-xl"
          >
            <Plus className="mr-2 size-4" />
            Run New Task
          </Button>
          <Button
            render={<Link href="/departments/digital-marketing" />}
            nativeButton={false}
            className="rounded-xl"
          >
            Open Digital Marketing Boardroom
            <ArrowRight className="ml-2 size-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Department
            </CardTitle>
            <Bot className="size-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Digital Marketing</div>
            <p className="mt-1 text-xs text-muted-foreground">
              7 specialist agents configured
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              App Integrations
            </CardTitle>
            <Plug className="size-4 text-teal-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Composio Ready</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Connect Meta Ads, GA4, Gmail & Sheets
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Database Sync
            </CardTitle>
            <CheckCircle2 className="size-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold capitalize">{storageMode}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {storageMode === "supabase"
                ? "Live Supabase Realtime active"
                : "Start Express backend or add Supabase keys"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-2xl">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Saved Agent Task Results</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={loadTasks}
            disabled={loading}
          >
            <RefreshCw
              className={`mr-2 size-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent</TableHead>
                <TableHead>App</TableHead>
                <TableHead>Prompt</TableHead>
                <TableHead>AI Summary</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasks.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-8 text-center text-sm text-muted-foreground"
                  >
                    No tasks saved yet. Click &quot;Run New Task&quot; to test
                    Gemini + Composio + Database flow.
                  </TableCell>
                </TableRow>
              ) : (
                tasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell className="font-medium">
                      {task.agent_code} — {task.agent_name}
                    </TableCell>
                    <TableCell>{task.app_name}</TableCell>
                    <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">
                      {task.prompt}
                    </TableCell>
                    <TableCell className="max-w-[280px] truncate text-xs">
                      {task.summary}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary" className="gap-1 capitalize">
                          <Clock className="size-3" />
                          {task.status}
                        </Badge>
                        {task.status === "needs_approval" && (
                          <>
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-7 rounded-lg text-emerald-500"
                              onClick={() => handleApproval(task.id, "approved")}
                              title="Approve"
                            >
                              <Check className="size-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-7 rounded-lg text-destructive"
                              onClick={() => handleApproval(task.id, "rejected")}
                              title="Reject"
                            >
                              <X className="size-3.5" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">
                      {task.created_at
                        ? new Date(task.created_at).toLocaleTimeString()
                        : "Just now"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <RunTaskDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onTaskCreated={() => loadTasks()}
      />
    </div>
  );
}

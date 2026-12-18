"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Sparkles } from "lucide-react";

import { apiRequest } from "@/lib/api";
import { DIGITAL_MARKETING_AGENTS } from "@/lib/marketing-agents";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const APP_OPTIONS = [
  "General",
  "Gmail",
  "Meta Ads",
  "Google Analytics",
  "Google Search Console",
  "Google Sheets",
  "Notion",
];

export function RunTaskDialog({
  open,
  onOpenChange,
  defaultAgentCode = "01",
  onTaskCreated,
}) {
  const [agentCode, setAgentCode] = useState(defaultAgentCode);
  const [appName, setAppName] = useState("General");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (defaultAgentCode) setAgentCode(defaultAgentCode);
  }, [defaultAgentCode]);

  const activeAgent =
    DIGITAL_MARKETING_AGENTS.find((a) => a.code === agentCode) ||
    DIGITAL_MARKETING_AGENTS[0];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!prompt.trim()) {
      toast.error("Please enter a task prompt");
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest("/api/agents/run", {
        method: "POST",
        body: JSON.stringify({
          agentId: agentCode,
          appName,
          prompt: prompt.trim(),
        }),
      });

      toast.success(`${activeAgent.name} completed the task`, {
        description: data.geminiConfigured
          ? `Saved to ${data.storage}`
          : "Saved in demo mode (add GEMINI_API_KEY for live AI).",
      });

      setPrompt("");
      onOpenChange(false);
      onTaskCreated?.(data.task);
    } catch (err) {
      toast.error("Could not run task", {
        description: `${err.message}. Make sure Express backend is running on port 5000.`,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-emerald-500" />
            Run Task with {activeAgent.name}
          </DialogTitle>
          <DialogDescription>
            {activeAgent.description}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Agent
              </label>
              <select
                value={agentCode}
                onChange={(e) => setAgentCode(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                {DIGITAL_MARKETING_AGENTS.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Connected App
              </label>
              <select
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                {APP_OPTIONS.map((app) => (
                  <option key={app} value={app}>
                    {app}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Task Instruction
            </label>
            <Textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Summarize today's Meta Ads spend and top 3 performing campaigns..."
              className="rounded-xl"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="rounded-xl">
              {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
              Run Task
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

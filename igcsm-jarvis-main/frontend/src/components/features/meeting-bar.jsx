"use client";

import { Mic, MicOff, PhoneOff, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MeetingBar({
  departmentName = "Digital Marketing",
  agentCount = 7,
  micActive,
  onToggleMic,
  onLeave,
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/80 px-4 py-3 backdrop-blur">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-foreground">{departmentName}</span>
      </div>

      <div className="flex items-center gap-3">
        <Button
          type="button"
          size="icon"
          variant={micActive ? "default" : "outline"}
          onClick={onToggleMic}
          aria-label={micActive ? "Mute microphone" : "Unmute microphone"}
          className={cn(
            "size-10 rounded-full transition-all",
            micActive
              ? "bg-emerald-500 text-white hover:bg-emerald-600 shadow-md shadow-emerald-500/25"
              : "bg-muted/60 hover:bg-muted"
          )}
        >
          {micActive ? <Mic className="size-4" /> : <MicOff className="size-4" />}
        </Button>

        <Button
          type="button"
          variant="destructive"
          onClick={onLeave}
          className="h-10 gap-2 rounded-full px-5 text-xs font-semibold shadow-sm"
        >
          <PhoneOff className="size-4" />
          <span>Leave</span>
        </Button>
      </div>

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Users className="size-3.5" />
        <span>{agentCount} agents</span>
      </div>
    </div>
  );
}

"use client";

import { AudioLines, Bot, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function AgentCard({
  agent,
  isThinking,
  isSpeaking,
  isSelected,
  onSelect,
}) {
  return (
    <Card
      onClick={() => onSelect?.(agent)}
      className={cn(
        "group relative cursor-pointer overflow-hidden rounded-xl border bg-card/90 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md",
        agent.borderClass,
        isThinking &&
          "border-amber-400/80 ring-2 ring-amber-400/40 shadow-md shadow-amber-500/15",
        isSpeaking &&
          "border-emerald-500 ring-2 ring-emerald-500 shadow-lg shadow-emerald-500/25",
        !isSpeaking &&
          !isThinking &&
          isSelected &&
          "border-emerald-500/60 ring-1 ring-emerald-500/40"
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-80",
          agent.glowClass
        )}
      />

      <CardContent className="relative flex min-h-[104px] flex-col justify-between p-2.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] font-medium text-muted-foreground">
            {agent.code}
          </span>

          <div className="flex items-center gap-1">
            {isThinking ? (
              <Badge className="gap-1 rounded px-1.5 py-0 text-[9px] font-semibold border border-amber-400/50 bg-amber-500/15 text-amber-500">
                <Loader2 className="size-2.5 animate-spin" />
                Thinking
              </Badge>
            ) : isSpeaking ? (
              <Badge className="gap-1 rounded px-1.5 py-0 text-[9px] font-semibold border border-emerald-500/50 bg-emerald-500/20 text-emerald-500">
                <AudioLines className="size-2.5 animate-pulse" />
                Speaking
              </Badge>
            ) : agent.isLead ? (
              <Badge className="rounded px-1.5 py-0 text-[9px] font-semibold tracking-wide border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                LEAD
              </Badge>
            ) : (
              <span className="flex size-4 items-center justify-center rounded text-muted-foreground/70">
                <Bot className="size-3" />
              </span>
            )}
          </div>
        </div>

        <div className="my-1 flex flex-col items-center text-center">
          <div className="relative mb-1.5">
            <div
              className={cn(
                "flex size-9 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm transition-transform",
                agent.avatarBg,
                isThinking && "animate-pulse ring-2 ring-amber-400",
                isSpeaking && "scale-110 ring-2 ring-emerald-400"
              )}
            >
              {agent.initials}
            </div>
            <span
              className={cn(
                "absolute -bottom-0.5 -right-0.5 flex size-3.5 items-center justify-center rounded-full border border-card bg-emerald-950 text-emerald-400",
                isThinking && "bg-amber-500 text-white animate-pulse",
                isSpeaking && "animate-pulse bg-emerald-500 text-white"
              )}
            >
              <AudioLines className="size-2" />
            </span>
          </div>

          <h3 className="text-xs font-semibold leading-tight text-foreground">
            {agent.name}
          </h3>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {agent.role || agent.description}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

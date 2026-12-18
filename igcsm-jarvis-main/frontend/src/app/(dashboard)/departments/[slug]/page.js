"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AudioLines, Check, Loader2, Mail, Send, Volume2, X } from "lucide-react";

import { apiRequest } from "@/lib/api";
import {
  DIGITAL_MARKETING_AGENTS,
  detectFrontendAgentCode,
  hasAgentWakeWord,
} from "@/lib/marketing-agents";
import { AgentCard } from "@/components/features/agent-card";
import { MeetingBar } from "@/components/features/meeting-bar";
import { RunTaskDialog } from "@/components/features/run-task-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

function getTimeGreeting(userName = "Kaif") {
  const hour = new Date().getHours();
  const part =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return `${part} ${userName}! Digital Marketing team is ready.`;
}

function startThinkingChime() {
  if (typeof window === "undefined") return () => {};
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return () => {};

  const ctx = new AudioCtx();
  const playTone = () => {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.12);

      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
    } catch {
      // Ignore audio context autoplay errors
    }
  };

  playTone();
  const intervalId = setInterval(playTone, 1400);

  return () => {
    clearInterval(intervalId);
    ctx.close().catch(() => {});
  };
}

export default function DepartmentBoardroomPage() {
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [thinkingCode, setThinkingCode] = useState(null);
  const [speakingCode, setSpeakingCode] = useState(null);
  const [caption, setCaption] = useState("");
  const [greetingText, setGreetingText] = useState("");
  const [voiceInput, setVoiceInput] = useState("");
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingEmail, setPendingEmail] = useState(null);
  const [pendingTaskId, setPendingTaskId] = useState(null);
  const [scheduleTime, setScheduleTime] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [hdVoice, setHdVoice] = useState(true);
  const [officeMode, setOfficeMode] = useState(true);

  const audioRef = useRef(null);
  const recognitionRef = useRef(null);
  const cancelledRef = useRef(false);
  const stopChimeRef = useRef(null);
  const handsFreeRef = useRef(false);
  const lastSpokenCodeRef = useRef(null);

  const interruptCurrentSpeech = () => {
    cancelledRef.current = true;
    stopChimeRef.current?.();
    stopChimeRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingCode(null);
  };

  const playGreetingVoice = async (text) => {
    try {
      setSpeakingCode("01");
      const data = await apiRequest("/api/voice/speak", {
        method: "POST",
        body: JSON.stringify({
          text,
          voiceId: "en-IN-NeerjaNeural",
        }),
      });
      if (data.base64) {
        const audio = new Audio(
          `data:${data.mimeType || "audio/mpeg"};base64,${data.base64}`
        );
        audioRef.current = audio;
        audio.onended = () => setSpeakingCode(null);
        audio.onerror = () => setSpeakingCode(null);
        await audio.play();
      } else {
        setSpeakingCode(null);
      }
    } catch {
      setSpeakingCode(null);
    }
  };

  useEffect(() => {
    const msg = getTimeGreeting("Kaif");
    setGreetingText(msg);
    setCaption(`Maya: ${msg}`);
    playGreetingVoice(msg);

    return () => {
      stopChimeRef.current?.();
      audioRef.current?.pause();
    };
  }, []);

  const playResponsesSequentially = async (responses) => {
    cancelledRef.current = false;

    for (const item of responses) {
      if (cancelledRef.current) break;

      setThinkingCode(null);
      setSpeakingCode(item.code);
      lastSpokenCodeRef.current = item.code;
      setCaption(`${item.name}: ${item.script}`);

      if (item.audioBase64) {
        await new Promise((resolve) => {
          const audio = new Audio(
            `data:${item.mimeType || "audio/mpeg"};base64,${item.audioBase64}`
          );
          audio.playbackRate = 1.08;
          audioRef.current = audio;
          audio.onended = resolve;
          audio.onerror = resolve;
          audio.play().catch(resolve);
        });
      } else if (typeof window !== "undefined" && window.speechSynthesis) {
        await new Promise((resolve) => {
          const utter = new SpeechSynthesisUtterance(item.script);
          utter.rate = 1.08;
          utter.onend = resolve;
          utter.onerror = resolve;
          window.speechSynthesis.speak(utter);
        });
      } else {
        await new Promise((r) => setTimeout(r, 1200));
      }
    }

    setThinkingCode(null);
    setSpeakingCode(null);
  };

  const sendBoardroomCommand = async (transcript) => {
    if (!transcript.trim()) return;
    interruptCurrentSpeech();

    const explicitCode = detectFrontendAgentCode(transcript);
    const targetCode =
      explicitCode !== "01" || transcript.toLowerCase().includes("maya")
        ? explicitCode
        : lastSpokenCodeRef.current || "01";

    const targetAgent =
      DIGITAL_MARKETING_AGENTS.find((a) => a.code === targetCode) ||
      DIGITAL_MARKETING_AGENTS[0];

    setBusy(true);
    setThinkingCode(targetCode);
    setCaption(`${targetAgent.name} is thinking about "${transcript.trim()}"...`);
    if (targetCode !== "08") {
      stopChimeRef.current = startThinkingChime();
    }

    try {
      const data = await apiRequest("/api/voice/ask", {
        method: "POST",
        body: JSON.stringify({
          transcript: transcript.trim(),
          userName: "Kaif",
          targetAgentCode: targetCode,
          includeAudio: hdVoice,
        }),
      });

      stopChimeRef.current?.();
      stopChimeRef.current = null;
      setBusy(false);

      if (data.pendingEmail) {
        setPendingEmail(data.pendingEmail);
        setPendingTaskId(data.taskId || null);
      }

      await playResponsesSequentially(data.responses || []);
      if (handsFreeRef.current && !cancelledRef.current) {
        startListening();
      }
    } catch (err) {
      stopChimeRef.current?.();
      stopChimeRef.current = null;
      setThinkingCode(null);
      setBusy(false);
      toast.error("Boardroom voice request failed", {
        description: `${err.message}. Ensure Express backend is running on port 5000.`,
      });
    }
  };

  const startListening = async () => {
    const SpeechRecognition =
      typeof window !== "undefined" &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      toast.info("Browser speech recognition unavailable", {
        description: "Use the command bar below to ask agents or start standup.",
      });
      return;
    }

    // Activate browser noise suppression & echo cancellation on the mic
    if (navigator?.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            noiseSuppression: true,
            echoCancellation: true,
            autoGainControl: true,
          },
        });
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        // Ignore if mic permission is handled directly by SpeechRecognition
      }
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;

    recognition.onstart = () => setMicActive(true);
    recognition.onend = () => setMicActive(false);
    recognition.onerror = () => setMicActive(false);
    recognition.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || "";
      if (!spoken) return;

      if (officeMode && !hasAgentWakeWord(spoken)) {
        setCaption(`Ignored background voice: "${spoken}" (Say agent name like Maya/Jarvis)`);
        if (handsFreeRef.current && !cancelledRef.current) {
          setTimeout(() => startListening(), 200);
        }
        return;
      }

      setVoiceInput(spoken);
      sendBoardroomCommand(spoken);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      // Ignore if already started
    }
  };

  const handleToggleMic = () => {
    // If an agent is currently speaking, clicking Mic interrupts them immediately & listens!
    if (speakingCode) {
      interruptCurrentSpeech();
      handsFreeRef.current = true;
      startListening();
      return;
    }

    if (micActive || handsFreeRef.current) {
      handsFreeRef.current = false;
      recognitionRef.current?.stop();
      setMicActive(false);
      return;
    }

    handsFreeRef.current = true;
    startListening();
  };

  const handleLeave = () => {
    cancelledRef.current = true;
    handsFreeRef.current = false;
    stopChimeRef.current?.();
    stopChimeRef.current = null;
    recognitionRef.current?.stop();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setMicActive(false);
    setThinkingCode(null);
    setSpeakingCode(null);
    setCaption("");
    toast.warning("Left Digital Marketing boardroom");
  };

  const handleApproveEmail = async () => {
    if (!pendingEmail?.to) {
      toast.error("Recipient email is required");
      return;
    }
    setSendingEmail(true);
    try {
      if (pendingTaskId) {
        await apiRequest(`/api/tasks/${pendingTaskId}/approve`, {
          method: "POST",
          body: JSON.stringify({
            decision: "approved",
            emailOverride: pendingEmail,
            scheduledFor: scheduleTime || null,
          }),
        });
      }
      if (scheduleTime) {
        toast.success(`Email scheduled for ${new Date(scheduleTime).toLocaleString()}`);
        setCaption(
          `Maya: Email scheduled for ${pendingEmail.to}. You can track it on the Tasks & Automations page.`
        );
      } else {
        toast.success(`Email sent to ${pendingEmail.to}`);
        setCaption(`Maya: Email successfully sent to ${pendingEmail.to}.`);
      }
      setPendingEmail(null);
      setPendingTaskId(null);
      setScheduleTime("");
    } catch (err) {
      toast.error("Failed to process email", { description: err.message });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleRejectEmail = async () => {
    if (pendingTaskId) {
      await apiRequest(`/api/tasks/${pendingTaskId}/approve`, {
        method: "POST",
        body: JSON.stringify({ decision: "rejected" }),
      }).catch(() => {});
    }
    setPendingEmail(null);
    setPendingTaskId(null);
    toast.info("Email draft cancelled");
  };

  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (!voiceInput.trim() || busy) return;
    const text = voiceInput;
    setVoiceInput("");
    sendBoardroomCommand(text);
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col justify-between rounded-3xl border border-border bg-card/40 p-4 shadow-sm md:p-6">
      <div>
        {greetingText && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-border bg-card/70 px-3.5 py-2 text-xs">
            <span className="font-medium text-foreground">{greetingText}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => playGreetingVoice(greetingText)}
              className="h-7 gap-1.5 rounded-lg px-2 text-xs text-emerald-500"
            >
              <Volume2 className="size-3.5" />
              Replay Greeting
            </Button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {DIGITAL_MARKETING_AGENTS.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              isThinking={thinkingCode === agent.code}
              isSpeaking={speakingCode === agent.code}
              isSelected={
                !thinkingCode && !speakingCode && selectedAgent?.id === agent.id
              }
              onSelect={(clicked) => {
                setSelectedAgent(clicked);
                setTaskDialogOpen(true);
              }}
            />
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {pendingEmail && (
          <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-500">
                <Mail className="size-4" />
                <span>Review & Approve Email Before Sending</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7"
                onClick={handleRejectEmail}
              >
                <X className="size-3.5" />
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                value={pendingEmail.to}
                onChange={(e) =>
                  setPendingEmail({ ...pendingEmail, to: e.target.value })
                }
                placeholder="To (e.g. hello.mdkaifali@gmail.com)"
                className="h-9 rounded-lg bg-card text-xs"
              />
              <Input
                value={pendingEmail.subject}
                onChange={(e) =>
                  setPendingEmail({ ...pendingEmail, subject: e.target.value })
                }
                placeholder="Subject"
                className="h-9 rounded-lg bg-card text-xs"
              />
            </div>
            <Textarea
              rows={3}
              value={pendingEmail.body}
              onChange={(e) =>
                setPendingEmail({ ...pendingEmail, body: e.target.value })
              }
              placeholder="Email body..."
              className="rounded-lg bg-card text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">
                  Schedule (optional):
                </span>
                <Input
                  type="datetime-local"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                  className="h-8 w-auto rounded-lg bg-card text-xs"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRejectEmail}
                  className="rounded-lg"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={sendingEmail}
                  onClick={handleApproveEmail}
                  className="rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {sendingEmail ? (
                    <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                  ) : (
                    <Check className="mr-1.5 size-3.5" />
                  )}
                  {scheduleTime ? "Schedule Email" : "Approve & Send"}
                </Button>
              </div>
            </div>
          </div>
        )}

        {caption && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-foreground">
            {busy ? (
              <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-emerald-500" />
            ) : (
              <AudioLines className="mt-0.5 size-4 shrink-0 text-emerald-500" />
            )}
            <p className="leading-relaxed">{caption}</p>
          </div>
        )}

        <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
          <Input
            value={voiceInput}
            onChange={(e) => setVoiceInput(e.target.value)}
            disabled={busy}
            placeholder='Speak via Mic or type: "Start standup" or "Aarav, sgtu.ac.in clicks"'
            className="h-10 rounded-xl bg-card"
          />
          <Button
            type="submit"
            disabled={busy}
            className="h-10 rounded-xl px-4"
          >
            {busy ? (
              <Loader2 className="mr-2 size-3.5 animate-spin" />
            ) : (
              <Send className="mr-2 size-3.5" />
            )}
            Ask
          </Button>
        </form>

        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setOfficeMode((v) => !v)}
            className="h-7 rounded-lg px-2.5 text-[11px] text-muted-foreground"
          >
            Office Guard: {officeMode ? "ON (Needs Agent Name)" : "OFF"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setHdVoice((v) => !v)}
            className="h-7 rounded-lg px-2.5 text-[11px] text-muted-foreground"
          >
            Voice: {hdVoice ? "HD (Edge Neural)" : "Instant (0ms)"}
          </Button>
        </div>

        <MeetingBar
          departmentName="Digital Marketing"
          agentCount={DIGITAL_MARKETING_AGENTS.length}
          micActive={micActive}
          onToggleMic={handleToggleMic}
          onLeave={handleLeave}
        />
      </div>

      <RunTaskDialog
        open={taskDialogOpen}
        onOpenChange={setTaskDialogOpen}
        defaultAgentCode={selectedAgent?.code || "01"}
      />
    </div>
  );
}

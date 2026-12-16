"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AudioLines, Bot, Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff, UsersRound, Volume2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { digitalMarketingGroups, digitalMarketingLead } from "@/lib/digital-marketing-agents";

const basePath = "/departments/digital-marketing";

const departmentAgents = [
  { ...digitalMarketingLead, number: "01", groupId: "leadership", groupTitle: "Department lead" },
  ...digitalMarketingGroups.flatMap((group) => group.agents.map((agent) => ({
    ...agent,
    groupId: group.id,
    groupTitle: group.title,
  }))),
];

const voiceAgents = departmentAgents.filter((item) => ["digital-marketing-lead", "seo-website-growth", "analytics-reporting"].includes(item.slug));
const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/api/v1").replace(/\/$/, "");

function VoiceRoom({ focusedAgent, onActiveAgent }) {
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const recognition = useRef(null);
  const conversationId = useRef("");
  const initialAgent = voiceAgents.some((item) => item.slug === focusedAgent?.slug) ? focusedAgent.slug : "digital-marketing-lead";
  const activeAgent = useRef(initialAgent);

  useEffect(() => {
    conversationId.current ||= globalThis.crypto?.randomUUID?.() || `crm-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    if (focusedAgent && voiceAgents.some((item) => item.slug === focusedAgent.slug)) activeAgent.current = focusedAgent.slug;
    return () => recognition.current?.stop();
  }, [focusedAgent]);

  function routeTranscript(text) {
    const clean = text.trim();
    const match = voiceAgents.find((item) => clean.toLowerCase().includes(item.name.toLowerCase()));
    const target = match?.slug || activeAgent.current;
    const message = match ? clean.replace(new RegExp(match.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "").replace(/^[,\s:.-]+/, "").trim() : clean;
    if (match) activeAgent.current = target;
    onActiveAgent(target);
    if (!message) {
      setTranscript(`Listening to ${voiceAgents.find((item) => item.slug === target)?.name}. Please say your request.`);
      return;
    }
    setTranscript(clean);
    void sendMessage(target, message);
  }

  async function sendMessage(agent, message) {
    setBusy(true); setError(""); setReply("");
    try {
      const token = window.sessionStorage.getItem("igcsm_access_token");
      if (!token) throw new Error("Please sign in again to talk to your CRM agents.");
      const response = await fetch(`${apiBase}/agents/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ agent, message, conversationId: conversationId.current }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "The agent could not reply.");
      setReply(result.data.reply);
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(result.data.reply));
      }
    } catch (sendError) { setError(sendError.message); }
    finally { setBusy(false); }
  }

  function startListening() {
    setError("");
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setError("Voice input needs a browser with speech recognition. Try Chrome."); return; }
    const instance = new SpeechRecognition();
    instance.lang = "en-IN"; instance.interimResults = true; instance.continuous = false;
    instance.onresult = (event) => {
      const text = Array.from(event.results).map((result) => result[0].transcript).join(" ");
      setTranscript(text);
      if (event.results[event.results.length - 1].isFinal) routeTranscript(text);
    };
    instance.onerror = (event) => { setListening(false); setError(event.error === "not-allowed" ? "Allow microphone access in your browser to use voice." : `Voice input error: ${event.error}`); };
    instance.onend = () => setListening(false);
    recognition.current = instance; setListening(true); instance.start();
  }

  return <section className="rounded-2xl border border-border bg-card p-5 shadow-sm" aria-label="Talk to digital marketing agents">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold">Talk to your team</h2><p className="mt-1 text-sm text-muted-foreground">Say an agent’s name, then your request. Example: “SEO & Website Growth, check SGTU Search Console.”</p></div>
      <button type="button" onClick={listening ? () => recognition.current?.stop() : startListening} disabled={busy} className={`inline-flex h-12 items-center gap-2 rounded-full px-5 font-semibold text-white transition ${listening ? "animate-pulse bg-red-600" : "bg-emerald-700 hover:bg-emerald-800"}`} aria-pressed={listening}>
        {listening ? <MicOff size={18} /> : <Mic size={18} />}{listening ? "Stop listening" : busy ? "Agent is replying…" : "Talk to an agent"}
      </button>
    </div>
    <div className="mt-4 flex flex-wrap gap-2">{voiceAgents.map((item) => <button key={item.slug} type="button" onClick={() => { activeAgent.current = item.slug; onActiveAgent(item.slug); }} className={`rounded-full border px-3 py-1.5 text-sm ${activeAgent.current === item.slug ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" : "border-border text-muted-foreground"}`}>{item.name}</button>)}</div>
    {transcript && <p className="mt-4 rounded-xl bg-muted p-3 text-sm"><strong>You:</strong> {transcript}</p>}
    {reply && <div className="mt-3 rounded-xl border border-emerald-600/20 bg-emerald-50/60 p-4 text-sm dark:bg-emerald-950/30"><p className="mb-1 flex items-center gap-2 font-semibold"><Volume2 size={15} /> {voiceAgents.find((item) => item.slug === activeAgent.current)?.name}</p>{reply}</div>}
    {error && <p role="alert" className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
  </section>;
}

function initials(name) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function AgentTile({ agent, index, selected }) {
  const isLead = agent.number === "01";
  return (
    <Link
      href={`${basePath}/${agent.slug}`}
      aria-current={selected ? "page" : undefined}
      aria-label={`Open ${agent.name} agent room`}
      className={`room-agent-tile ${isLead ? "room-agent-tile-lead" : ""} ${selected ? "room-agent-tile-selected" : ""}`}
      style={{ "--agent-hue": (index * 41 + 145) % 360 }}
    >
      <div className="room-agent-tile-top">
        <span className="room-agent-number">{agent.number}</span>
        {isLead ? <span className="room-agent-lead-tag">Lead</span> : <Bot size={16} className="room-agent-bot-icon" />}
      </div>
      <span className="room-agent-avatar" aria-hidden="true">
        <span>{initials(agent.name)}</span>
        <i><AudioLines size={13} /></i>
      </span>
      <span className="room-agent-info">
        <strong>{agent.name}</strong>
        <small>{agent.focus}</small>
      </span>
    </Link>
  );
}

function RoomControls() {
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [sharing, setSharing] = useState(false);

  return (
    <footer className="room-controls">
      <div className="room-control-context">
        <span className="room-control-live-dot" />
        <span>Digital Marketing</span>
      </div>
      <div className="room-control-actions" role="group" aria-label="Room controls">
        <button type="button" className={`room-control-button ${micOn ? "" : "room-control-muted"}`} onClick={() => setMicOn((value) => !value)} aria-label={micOn ? "Mute microphone" : "Turn on microphone"} aria-pressed={!micOn} title={micOn ? "Mute microphone" : "Turn on microphone"}>
          {micOn ? <Mic size={19} /> : <MicOff size={19} />}
        </button>
        <button type="button" className={`room-control-button ${cameraOn ? "" : "room-control-muted"}`} onClick={() => setCameraOn((value) => !value)} aria-label={cameraOn ? "Turn off camera" : "Turn on camera"} aria-pressed={!cameraOn} title={cameraOn ? "Turn off camera" : "Turn on camera"}>
          {cameraOn ? <Video size={19} /> : <VideoOff size={19} />}
        </button>
        <button type="button" className={`room-control-button ${sharing ? "room-control-sharing" : ""}`} onClick={() => setSharing((value) => !value)} aria-label={sharing ? "Stop presenting" : "Present now"} aria-pressed={sharing} title={sharing ? "Stop presenting" : "Present now"}>
          <MonitorUp size={19} />
        </button>
        <Link href="/dashboard" className="room-leave-button" aria-label="Leave room" title="Leave room">
          <PhoneOff size={19} />
          <span>Leave</span>
        </Link>
      </div>
      <div className="room-control-count"><UsersRound size={16} /><span>{departmentAgents.length} agents</span></div>
    </footer>
  );
}

export function DigitalMarketingWorkspace({ agent = null }) {
  const [activeAgent, setActiveAgent] = useState(voiceAgents.some((item) => item.slug === agent?.slug) ? agent.slug : "digital-marketing-lead");
  return (
    <main className="dashboard-main digital-room-main">
      <header className="digital-room-header">
        <div>
          <p className="digital-room-eyebrow"><span className="digital-room-eyebrow-icon"><Bot size={14} /></span> Digital Marketing department</p>
          <h1>{agent ? agent.name : "Digital Marketing team"}</h1>
        </div>
        <div className="digital-room-header-count"><UsersRound size={16} /><span>{departmentAgents.length} agents</span></div>
      </header>

      <section className="digital-room" aria-label="Digital Marketing agent meeting room">
        <VoiceRoom focusedAgent={agent} onActiveAgent={setActiveAgent} />
        <div className="room-stage-heading">
          <div>
            <h2>Department team</h2>
            <p>{agent ? agent.description : "One department lead coordinates six focused specialists."}</p>
          </div>
          {agent && <span className="room-focused-agent"><span /> {agent.groupTitle}</span>}
        </div>

        <Tabs defaultValue="all" className="room-agent-tabs">
          <TabsList className="room-agent-filters">
            <TabsTrigger value="all">All team</TabsTrigger>
            {digitalMarketingGroups.map((group) => <TabsTrigger key={group.id} value={group.id}>{group.title}</TabsTrigger>)}
          </TabsList>
          <TabsContent value="all" className="room-agent-grid">
            {departmentAgents.map((member, index) => <AgentTile key={member.slug} agent={member} index={index} selected={agent?.slug === member.slug || activeAgent === member.slug} />)}
          </TabsContent>
          {digitalMarketingGroups.map((group) => (
            <TabsContent key={group.id} value={group.id} className="room-agent-grid">
              {group.agents.map((member) => {
                const index = departmentAgents.findIndex((item) => item.slug === member.slug);
                return <AgentTile key={member.slug} agent={{ ...member, groupTitle: group.title }} index={index} selected={agent?.slug === member.slug} />;
              })}
            </TabsContent>
          ))}
        </Tabs>

        <RoomControls />
      </section>
    </main>
  );
}

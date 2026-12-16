"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AudioLines, Bot, Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff, UsersRound, Volume2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiBase } from "@/lib/api";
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

const voiceAgents = departmentAgents;
const agentAvatarSlugs = new Set([
  "seo-website-growth", "content-blog", "social-media", "meta-ads", "website-leads-crm", "analytics-reporting",
]);
function VoiceRoom({ focusedAgent, onActiveAgent }) {
  const [talkMode, setTalkMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [conversation, setConversation] = useState([]);
  const [error, setError] = useState("");
  const [greeting, setGreeting] = useState("");
  const recognition = useRef(null);
  const requestAbort = useRef(null);
  const talkModeRef = useRef(false);
  const busyRef = useRef(false);
  const restartTimer = useRef(null);
  const conversationId = useRef("");
  const initialAgent = voiceAgents.some((item) => item.slug === focusedAgent?.slug) ? focusedAgent.slug : "digital-marketing-lead";
  const activeAgent = useRef(initialAgent);

  useEffect(() => {
    conversationId.current ||= globalThis.crypto?.randomUUID?.() || `crm-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
    if (focusedAgent && voiceAgents.some((item) => item.slug === focusedAgent.slug)) activeAgent.current = focusedAgent.slug;
    return () => { clearTimeout(restartTimer.current); recognition.current?.stop(); requestAbort.current?.abort(); window.speechSynthesis?.cancel(); };
  }, [focusedAgent]);

  function resumeListening() {
    if (!talkModeRef.current || busyRef.current || !recognition.current) return;
    restartTimer.current = setTimeout(() => {
      try { recognition.current?.start(); setListening(true); } catch { /* browser may still be closing the prior capture */ }
    }, 350);
  }

  function routeTranscript(text) {
    const clean = text.trim();
    const spokenNames = {
      "digital-marketing-lead": ["digital marketing lead", "marketing lead", "lead agent"],
      "seo-website-growth": ["seo and website growth", "seo & website growth", "seo agent", "seo"],
      "content-blog": ["content and blog", "content & blog", "content agent", "blog agent"],
      "social-media": ["social media", "social agent", "socials"],
      "meta-ads": ["meta ads", "facebook ads", "instagram ads", "meta agent"],
      "website-leads-crm": ["website leads and crm", "website leads & crm", "crm agent", "website leads"],
      "analytics-reporting": ["analytics and reporting", "analytics & reporting", "analytics agent", "analytics"],
    };
    const normalized = clean.toLowerCase().replace(/\s*&\s*/g, " and ");
    const match = voiceAgents.find((item) => [item.name.toLowerCase(), ...(spokenNames[item.slug] || [])]
      .some((spoken) => normalized.includes(spoken.toLowerCase().replace(/\s*&\s*/g, " and "))));
    const target = match?.slug || activeAgent.current;
    const matchedName = match && [match.name, ...(spokenNames[match.slug] || [])].find((spoken) => normalized.includes(spoken.toLowerCase().replace(/\s*&\s*/g, " and ")));
    const message = matchedName ? clean.replace(new RegExp(matchedName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "").replace(/^[,\s:.-]+/, "").trim() : clean;
    if (match) activeAgent.current = target;
    onActiveAgent(target);
    if (!message) {
      setTranscript(`Listening to ${voiceAgents.find((item) => item.slug === target)?.name}. Please say your request.`);
      return;
    }
    setTranscript(clean);
    setConversation((items) => [...items, { id: `user-${Date.now()}`, role: "user", name: "You", text: message }]);
    void sendMessage(target, message);
  }

  async function sendMessage(agent, message) {
    setBusy(true); busyRef.current = true; setError("");
    const entryId = `agent-${Date.now()}`;
    let streamedReply = "";
    let spokenBuffer = "";
    const speechQueue = [];
    let speechActive = false;
    let streamFinished = false;
    const finishTurn = () => {
      if (streamFinished && !speechActive && speechQueue.length === 0) {
        setSpeaking(false); setBusy(false); busyRef.current = false; resumeListening();
      }
    };
    const speakNext = () => {
      if (!("speechSynthesis" in window)) { finishTurn(); return; }
      const phrase = speechQueue.shift();
      if (!phrase) { speechActive = false; finishTurn(); return; }
      const isHindi = /[\u0900-\u097f]/.test(phrase);
      const language = isHindi ? "hi" : "en";
      const utterance = new SpeechSynthesisUtterance(phrase);
      const voices = window.speechSynthesis.getVoices();
      const matchingVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith(language));
      const preferred = matchingVoices[voiceAgents.findIndex((item) => item.slug === agent) % Math.max(matchingVoices.length, 1)];
      if (preferred) utterance.voice = preferred;
      utterance.lang = preferred?.lang || (isHindi ? "hi-IN" : "en-IN");
      utterance.rate = 0.96;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => { speechActive = false; speakNext(); };
      utterance.onerror = (event) => {
        speechActive = false;
        if (talkModeRef.current && event.error !== "canceled" && event.error !== "interrupted") {
          setError(isHindi ? "Hindi voice playback is unavailable in this browser. Enable a Hindi speech voice and try again." : "Voice playback failed. Check your browser audio output and try again.");
        }
        speakNext();
      };
      speechActive = true;
      window.speechSynthesis.speak(utterance);
    };
    const queueSpeech = (text, flush = false) => {
      if (!("speechSynthesis" in window)) return;
      spokenBuffer += text;
      const parts = spokenBuffer.split(/(?<=[.!?।])\s+/u);
      if (parts.length > 1) {
        spokenBuffer = parts.pop() || "";
        speechQueue.push(...parts.map((part) => part.trim()).filter(Boolean));
      }
      if (flush && spokenBuffer.trim()) {
        speechQueue.push(spokenBuffer.trim());
        spokenBuffer = "";
      }
      if (!speechActive && speechQueue.length) speakNext();
    };
    try {
      const token = window.sessionStorage.getItem("igcsm_access_token");
      if (!token) throw new Error("Please sign in again to talk to your CRM agents.");
      requestAbort.current = new AbortController();
      const response = await fetch(`${apiBase}/agents/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ agent, message, conversationId: conversationId.current, stream: true }),
        signal: requestAbort.current.signal,
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error?.message || "The agent could not reply.");
      }
      const agentName = voiceAgents.find((item) => item.slug === agent)?.name || "Agent";
      setConversation((items) => [...items, { id: entryId, role: "agent", agentSlug: agent, name: agentName, text: "", images: [] }]);

      if (response.headers.get("content-type")?.includes("text/event-stream") && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let eventName = "message";
        let finalData = null;
        const handleEvent = (block) => {
          let data = "";
          for (const line of block.split(/\r?\n/)) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            else if (line.startsWith("data:")) data += line.slice(5).trim();
          }
          if (!data) return;
          const payload = JSON.parse(data);
          if (eventName === "delta" && payload.text) {
            streamedReply += payload.text;
            setConversation((items) => items.map((entry) => entry.id === entryId ? { ...entry, text: streamedReply } : entry));
            queueSpeech(payload.text);
          } else if (eventName === "done") finalData = payload.data;
          else if (eventName === "error") throw new Error(payload.message || "The agent could not reply.");
          eventName = "message";
        };
        while (true) {
          const { value, done } = await reader.read();
          buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
          const blocks = buffer.split(/\r?\n\r?\n/);
          buffer = blocks.pop() || "";
          blocks.forEach(handleEvent);
          if (done) break;
        }
        if (buffer.trim()) handleEvent(buffer);
        const reply = finalData?.reply || streamedReply || "Here is the image you requested.";
        if (!streamedReply) {
          streamedReply = reply;
          setConversation((items) => items.map((entry) => entry.id === entryId ? { ...entry, text: reply } : entry));
          queueSpeech(reply);
        }
        setConversation((items) => items.map((entry) => entry.id === entryId ? { ...entry, text: reply, images: finalData?.images || [] } : entry));
        queueSpeech("", true);
        streamFinished = true;
        finishTurn();
      } else {
        const result = await response.json();
        const data = result.data;
        const reply = data.reply || "Here is the image you requested.";
        streamedReply = reply;
        setConversation((items) => items.map((entry) => entry.id === entryId ? { ...entry, text: reply, images: data.images || [] } : entry));
        queueSpeech(reply, true);
        streamFinished = true;
        finishTurn();
      }
    } catch (sendError) {
      if (sendError.name !== "AbortError") setError(sendError.message);
      streamFinished = true;
      if (!speechActive && speechQueue.length === 0) finishTurn();
    } finally { requestAbort.current = null; }
  }

  function startListening() {
    setError("");
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setError("Voice input needs a browser with speech recognition. Try Chrome."); return; }
    const instance = recognition.current || new SpeechRecognition();
    instance.lang = "en-IN"; instance.interimResults = true; instance.continuous = true;
    instance.onresult = (event) => {
      const text = Array.from(event.results).map((result) => result[0].transcript).join(" ");
      setTranscript(text);
      if (event.results[event.results.length - 1].isFinal) {
        instance.stop();
        if (!busyRef.current) routeTranscript(text);
      }
    };
    instance.onerror = (event) => {
      setListening(false); talkModeRef.current = false; setTalkMode(false);
      setError(event.error === "not-allowed" ? "Allow microphone access in your browser to use voice." : `Voice input error: ${event.error}`);
    };
    instance.onend = () => { setListening(false); resumeListening(); };
    recognition.current = instance; talkModeRef.current = true; setTalkMode(true); setListening(true); instance.start();
  }

  function toggleTalk() {
    if (talkModeRef.current) {
      talkModeRef.current = false; setTalkMode(false); setListening(false); setSpeaking(false); busyRef.current = false; setBusy(false);
      requestAbort.current?.abort(); requestAbort.current = null;
      clearTimeout(restartTimer.current); recognition.current?.stop(); window.speechSynthesis?.cancel();
      return;
    }
    startListening();
  }

  return <section className="rounded-2xl border border-border bg-card p-5 shadow-sm" aria-label="Talk to digital marketing agents">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold">{greeting}, talk to your team</h2><p className="mt-1 text-sm text-muted-foreground">Say a specialist’s name, then your request. The reply appears here as text and is spoken aloud. Example: “SEO, check SGTU Search Console.”</p></div>
      <button type="button" onClick={toggleTalk} className={`inline-flex h-12 items-center gap-2 rounded-full px-5 font-semibold text-white transition ${talkMode ? "animate-pulse bg-red-600" : "bg-emerald-700 hover:bg-emerald-800"}`} aria-pressed={talkMode}>
        {talkMode ? <MicOff size={18} /> : <Mic size={18} />}{talkMode ? "End voice chat" : busy ? "Agent is replying…" : "Start voice chat"}
      </button>
    </div>
    <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><span className={`h-2 w-2 rounded-full ${speaking ? "animate-pulse bg-emerald-500" : listening ? "animate-pulse bg-red-500" : busy ? "animate-pulse bg-amber-500" : "bg-muted-foreground/40"}`} />{speaking ? `${voiceAgents.find((item) => item.slug === activeAgent.current)?.name} is speaking` : listening ? "Listening — say an agent’s name or ask your selected agent" : busy ? "Your agent is thinking" : "Voice chat is off"}</p>
    <div className="mt-4 flex flex-wrap gap-2">{voiceAgents.map((item) => <button key={item.slug} type="button" onClick={() => { activeAgent.current = item.slug; onActiveAgent(item.slug); }} className={`rounded-full border px-3 py-1.5 text-sm ${activeAgent.current === item.slug ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" : "border-border text-muted-foreground"}`}>{item.name}</button>)}</div>
    {transcript && <p className="mt-4 rounded-xl bg-muted p-3 text-sm"><strong>Heard:</strong> {transcript}</p>}
    {conversation.length > 0 && <div className="mt-4 grid max-h-[28rem] gap-3 overflow-y-auto pr-1" aria-live="polite">{conversation.map((entry) => <article key={entry.id} className={`rounded-xl p-4 text-sm ${entry.role === "agent" ? "border border-emerald-600/20 bg-emerald-50/60 dark:bg-emerald-950/30" : "bg-muted"}`}><p className="mb-1 flex items-center gap-2 font-semibold">{entry.role === "agent" && <>{agentAvatarSlugs.has(entry.agentSlug) && <img src={`/agents/${entry.agentSlug}.webp`} alt="" className="size-7 rounded-full border border-border object-cover" onError={(event) => { event.currentTarget.hidden = true; }} />}<Volume2 size={15} /></>}{entry.name}</p>{entry.text && <p className="whitespace-pre-wrap leading-relaxed">{entry.text}</p>}{entry.images?.length > 0 && <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">{entry.images.map((src, index) => <a key={`${entry.id}-image-${index}`} href={src} target="_blank" rel="noreferrer" className="overflow-hidden rounded-lg border border-border bg-background"><img src={src} alt={`${entry.name} generated image ${index + 1}`} className="max-h-80 w-full object-contain" loading="lazy" /></a>)}</div>}</article>)}</div>}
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
        {agentAvatarSlugs.has(agent.slug) && <img
          src={`/agents/${agent.slug}.webp`}
          alt=""
          loading="lazy"
          onError={(event) => { event.currentTarget.hidden = true; }}
        />}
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
                return <AgentTile key={member.slug} agent={{ ...member, groupTitle: group.title }} index={index} selected={agent?.slug === member.slug || activeAgent === member.slug} />;
              })}
            </TabsContent>
          ))}
        </Tabs>

        <RoomControls />
      </section>
    </main>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AudioLines, Bot, Mic, MicOff, PhoneOff, UsersRound } from "lucide-react";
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
function VoiceRoom({ focusedAgent, onActiveAgent, onTalkModeChange, onBusyChange, onSpeakingAgentChange, micMuted, onMicMutedChange, toggleTalkRef }) {
  const [talkMode, setTalkMode] = useState(false);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [images, setImages] = useState([]);
  const [error, setError] = useState("");
  const [greeting, setGreeting] = useState("");
  const remoteAudio = useRef(null);
  const peerConnection = useRef(null);
  const mediaStream = useRef(null);
  const eventAbort = useRef(null);
  const talkSessionId = useRef("");
  const startAttempt = useRef(0);
  const talkModeRef = useRef(false);
  const micMutedRef = useRef(micMuted);
  const initialAgent = voiceAgents.some((item) => item.slug === focusedAgent?.slug) ? focusedAgent.slug : "digital-marketing-lead";
  const activeAgent = useRef(initialAgent);

  useEffect(() => { micMutedRef.current = micMuted; }, [micMuted]);

  useEffect(() => {
    const hour = new Date().getHours();
    setGreeting(hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");
    if (focusedAgent && voiceAgents.some((item) => item.slug === focusedAgent.slug)) activeAgent.current = focusedAgent.slug;
    return () => {
      startAttempt.current += 1;
      talkModeRef.current = false;
      eventAbort.current?.abort();
      mediaStream.current?.getTracks().forEach((track) => track.stop());
      peerConnection.current?.close();
      if (talkSessionId.current) {
        const token = window.sessionStorage.getItem("igcsm_access_token");
        if (token) fetch(`${apiBase}/agents/talk/sessions/${talkSessionId.current}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` }, keepalive: true }).catch(() => {});
      }
    };
  }, [focusedAgent]);

  async function stopTalk() {
    startAttempt.current += 1;
    talkModeRef.current = false;
    setTalkMode(false);
    setListening(false);
    setSpeaking(false);
    micMutedRef.current = false;
    onMicMutedChange(false);
    setBusy(false);
    eventAbort.current?.abort();
    eventAbort.current = null;
    mediaStream.current?.getTracks().forEach((track) => track.stop());
    mediaStream.current = null;
    peerConnection.current?.close();
    peerConnection.current = null;
    if (remoteAudio.current) remoteAudio.current.srcObject = null;
    const sessionId = talkSessionId.current;
    talkSessionId.current = "";
    const token = window.sessionStorage.getItem("igcsm_access_token");
    if (sessionId && token) fetch(`${apiBase}/agents/talk/sessions/${sessionId}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
  }

  function readError(result, fallback) {
    const error = result?.error;
    const details = error?.details;
    if (details?.deviceId) {
      const approval = details.requestId ? ` Run openclaw devices approve ${details.requestId} on the Gateway.` : " Run openclaw devices list on the Gateway and approve the pending CRM device request.";
      return `OpenClaw is waiting for this CRM server to be paired.${approval}`;
    }
    return error?.message || fallback;
  }

  async function startTalk() {
    const attempt = ++startAttempt.current;
    setError("");
    setBusy(true);
    try {
      const token = window.sessionStorage.getItem("igcsm_access_token");
      if (!token) throw new Error("Please sign in again to start a voice meeting.");
      if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) throw new Error("This browser does not support WebRTC voice. Update Chrome and try again.");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (attempt !== startAttempt.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      mediaStream.current = stream;

      const sessionResponse = await fetch(`${apiBase}/agents/talk/sessions`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ agent: activeAgent.current }),
      });
      const sessionResult = await sessionResponse.json().catch(() => ({}));
      if (!sessionResponse.ok) throw new Error(readError(sessionResult, "OpenClaw could not start the Talk session."));
      const sessionId = sessionResult.data?.sessionId;
      if (!sessionId) throw new Error("OpenClaw did not return a Talk session.");
      if (attempt !== startAttempt.current) {
        fetch(`${apiBase}/agents/talk/sessions/${sessionId}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
        return;
      }
      talkSessionId.current = sessionId;
      talkModeRef.current = true;

      const pc = new RTCPeerConnection();
      peerConnection.current = pc;
      pc.ontrack = (event) => {
        const remoteStream = event.streams[0] || new MediaStream([event.track]);
        if (remoteAudio.current && remoteStream) {
          remoteAudio.current.srcObject = remoteStream;
          remoteAudio.current.play().catch(() => setError("Click the microphone button again to allow audio playback."));
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" && talkModeRef.current) {
          setError("The realtime voice connection was interrupted. End the meeting and reconnect.");
          void stopTalk();
        }
      };
      stream.getAudioTracks().forEach((track) => {
        track.addEventListener("ended", () => {
          if (talkModeRef.current) {
            setError("Your microphone was disconnected. Reconnect it and start the meeting again.");
            void stopTalk();
          }
        }, { once: true });
        pc.addTrack(track, stream);
      });

      const abort = new AbortController();
      eventAbort.current = abort;
      fetch(`${apiBase}/agents/talk/sessions/${sessionId}/events`, { headers: { Authorization: `Bearer ${token}` }, signal: abort.signal })
        .then(async (response) => {
          if (!response.ok || !response.body) return;
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          while (talkModeRef.current) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const blocks = buffer.split(/\r?\n\r?\n/);
            buffer = blocks.pop() || "";
            for (const block of blocks) {
              const data = block.split(/\r?\n/).find((line) => line.startsWith("data:"))?.slice(5).trim();
              if (!data) continue;
              try {
                const payload = JSON.parse(data);
                const eventType = payload.talkEvent?.type || payload.type;
                if (eventType === "output.audio.started") setSpeaking(true);
                if (["output.audio.done", "turn.ended", "turn.cancelled"].includes(eventType)) setSpeaking(false);
                const items = payload.images || payload.talkEvent?.images || [];
                if (Array.isArray(items)) setImages((current) => [...current, ...items.filter((item) => typeof item === "string" && !current.includes(item))]);
              } catch { /* Ignore non-JSON Talk events. */ }
            }
          }
        }).catch((eventError) => { if (eventError.name !== "AbortError" && talkModeRef.current) setError("The meeting event connection was lost."); });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (pc.iceGatheringState !== "complete") await new Promise((resolve, reject) => {
        const timer = setTimeout(() => { pc.removeEventListener("icegatheringstatechange", check); reject(new Error("WebRTC network setup timed out. Check the server firewall and try again.")); }, 12000);
        const check = () => { if (pc.iceGatheringState === "complete") { clearTimeout(timer); pc.removeEventListener("icegatheringstatechange", check); resolve(); } };
        pc.addEventListener("icegatheringstatechange", check);
      });
      const offerResponse = await fetch(`${apiBase}/agents/talk/sessions/${sessionId}/offer`, {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/sdp" }, body: pc.localDescription.sdp,
      });
      const answer = await offerResponse.text();
      if (!offerResponse.ok) {
        let failure = {};
        try { failure = JSON.parse(answer); } catch { /* Older backend versions return plain text. */ }
        const details = failure.error?.details;
        const upstream = details?.upstreamStatus ? `Gateway returned ${details.upstreamStatus}` : `OpenClaw returned ${offerResponse.status}`;
        const reason = details?.gatewayMessage || failure.error?.message || "Check the OpenClaw Gateway logs for the realtime offer error.";
        throw new Error(`${upstream}: ${reason}`);
      }
      await pc.setRemoteDescription({ type: "answer", sdp: answer });
      setTalkMode(true);
      setListening(true);
      setBusy(false);
    } catch (startError) {
      if (attempt !== startAttempt.current) return;
      const text = startError.message || "";
      setError(["NotAllowedError", "PermissionDeniedError"].includes(startError.name) || /microphone|not-allowed|permission/i.test(text)
        ? "Allow microphone access in your browser, then start the meeting again."
        : ["NotFoundError", "DevicesNotFoundError", "NotReadableError", "TrackStartError"].includes(startError.name)
          ? "No working microphone was found. Connect or select a microphone, then try again."
        : /webRTC|handshake|401|403/i.test(text)
          ? text
          : text || "The realtime voice meeting could not start. Check your connection and try again.");
      await stopTalk();
    }
  }

  function toggleMicrophone() {
    if (talkModeRef.current && mediaStream.current) {
      const tracks = mediaStream.current.getAudioTracks();
      if (!tracks.length) {
        setError("No active microphone track is available. Reconnect the meeting and allow microphone access.");
        return;
      }
      const nextMuted = tracks.some((track) => track.enabled);
      tracks.forEach((track) => { track.enabled = !nextMuted; });
      micMutedRef.current = nextMuted;
      onMicMutedChange(nextMuted);
      remoteAudio.current?.play().catch(() => {});
    } else if (busy) void stopTalk();
    else void startTalk();
  }

  toggleTalkRef.current = toggleMicrophone;
  useEffect(() => onTalkModeChange(talkMode), [talkMode, onTalkModeChange]);
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);
  useEffect(() => onSpeakingAgentChange(speaking ? activeAgent.current : null), [speaking, onSpeakingAgentChange]);

  return <section className="rounded-2xl border border-border bg-card p-5 shadow-sm" aria-label="Talk to digital marketing agents">
    <audio ref={remoteAudio} autoPlay playsInline className="sr-only" aria-label="OpenClaw realtime voice" />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-semibold">{greeting}, talk to your team</h2><p className="mt-1 text-sm text-muted-foreground">Join with the meeting mic and speak naturally. The active agent is highlighted; generated images appear here when the agent returns them.</p></div>
    </div>
    <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><span className={`h-2 w-2 rounded-full ${speaking ? "animate-pulse bg-emerald-500" : listening && !micMuted ? "animate-pulse bg-red-500" : busy ? "animate-pulse bg-amber-500" : "bg-muted-foreground/40"}`} />{speaking ? `${voiceAgents.find((item) => item.slug === activeAgent.current)?.name} is speaking` : talkMode && micMuted ? "Microphone muted — click the mic to turn it on" : listening ? "Connected — talk naturally or say a specialist’s name" : busy ? "Connecting to the realtime voice room" : "Voice meeting is off"}</p>
    <div className="mt-4 flex flex-wrap gap-2">{voiceAgents.map((item) => <button key={item.slug} type="button" onClick={() => { activeAgent.current = item.slug; onActiveAgent(item.slug); }} className={`rounded-full border px-3 py-1.5 text-sm ${activeAgent.current === item.slug ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100" : "border-border text-muted-foreground"}`}>{item.name}</button>)}</div>
    {images.length > 0 && <div className="meeting-image-stage" aria-label="Images generated by the team">{images.map((src, index) => <a key={`${src}-${index}`} href={src} target="_blank" rel="noreferrer" className="meeting-generated-image"><img src={src} alt={`Image generated by ${voiceAgents.find((item) => item.slug === activeAgent.current)?.name || "the team"}`} loading="lazy" /><span>Generated by {voiceAgents.find((item) => item.slug === activeAgent.current)?.name || "the team"}</span></a>)}</div>}
    {error && <p role="alert" className="mt-3 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
  </section>;
}

function initials(name) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function AgentTile({ agent, index, selected, speaking }) {
  const isLead = agent.number === "01";
  return (
    <Link
      href={`${basePath}/${agent.slug}`}
      aria-current={selected ? "page" : undefined}
      aria-label={`Open ${agent.name} agent room`}
      className={`room-agent-tile ${isLead ? "room-agent-tile-lead" : ""} ${selected ? "room-agent-tile-selected" : ""} ${speaking ? "room-agent-tile-speaking" : ""}`}
      style={{ "--agent-hue": (index * 41 + 145) % 360 }}
    >
      <div className="room-agent-tile-top">
        <span className="room-agent-number">{agent.number}</span>
        {isLead ? <span className="room-agent-lead-tag">Lead</span> : <Bot size={16} className="room-agent-bot-icon" />}
      </div>
      <span className="room-agent-avatar" aria-hidden="true">
        <span>{initials(agent.name)}</span>
        <i className={speaking ? "room-agent-speaking-icon" : ""}><AudioLines size={13} /></i>
      </span>
      <span className="room-agent-info">
        <strong>{agent.name}</strong>
        <small>{agent.focus}</small>
      </span>
    </Link>
  );
}

function RoomControls({ talkMode, busy, micMuted, onToggleTalk }) {
  return (
    <footer className="room-controls">
      <div className="room-control-context">
        <span className="room-control-live-dot" />
        <span>Digital Marketing</span>
      </div>
      <div className="room-control-actions" role="group" aria-label="Room controls">
        <button type="button" className={`room-control-button ${talkMode && micMuted ? "room-control-muted" : ""}`} onClick={onToggleTalk} aria-label={talkMode ? (micMuted ? "Turn microphone on" : "Mute microphone") : busy ? "Cancel voice connection" : "Join voice meeting"} aria-pressed={talkMode && !micMuted} title={talkMode ? (micMuted ? "Turn microphone on" : "Mute microphone") : busy ? "Cancel voice connection" : "Join voice meeting"}>
          {talkMode && micMuted ? <MicOff size={19} /> : <Mic size={19} />}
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
  const [talkMode, setTalkMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [speakingAgent, setSpeakingAgent] = useState(null);
  const toggleTalkRef = useRef(null);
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
        <VoiceRoom focusedAgent={agent} onActiveAgent={setActiveAgent} onTalkModeChange={setTalkMode} onBusyChange={setBusy} onSpeakingAgentChange={setSpeakingAgent} micMuted={micMuted} onMicMutedChange={setMicMuted} toggleTalkRef={toggleTalkRef} />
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
            {departmentAgents.map((member, index) => <AgentTile key={member.slug} agent={member} index={index} selected={agent?.slug === member.slug || activeAgent === member.slug} speaking={speakingAgent === member.slug} />)}
          </TabsContent>
          {digitalMarketingGroups.map((group) => (
            <TabsContent key={group.id} value={group.id} className="room-agent-grid">
              {group.agents.map((member) => {
                const index = departmentAgents.findIndex((item) => item.slug === member.slug);
                return <AgentTile key={member.slug} agent={{ ...member, groupTitle: group.title }} index={index} selected={agent?.slug === member.slug || activeAgent === member.slug} speaking={speakingAgent === member.slug} />;
              })}
            </TabsContent>
          ))}
        </Tabs>

        <RoomControls talkMode={talkMode} busy={busy} micMuted={micMuted} onToggleTalk={() => toggleTalkRef.current?.()} />
      </section>
    </main>
  );
}

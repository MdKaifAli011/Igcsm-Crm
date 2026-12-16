"use client";

import { useState } from "react";
import Link from "next/link";
import { AudioLines, Bot, Mic, MicOff, MonitorUp, PhoneOff, Video, VideoOff, UsersRound } from "lucide-react";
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
            {departmentAgents.map((member, index) => <AgentTile key={member.slug} agent={member} index={index} selected={agent?.slug === member.slug} />)}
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

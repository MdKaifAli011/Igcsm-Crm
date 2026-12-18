# IGCSM AI Command Center & Voice Boardroom — Project Plan

## 1. Project Overview
A full-stack, multi-agent company command center for **IGCSM Foundation**.
**V1 Scope:** Built **100% focused on the Digital Marketing Department** (1 Lead + 6 specialist sub-agents) so we launch fast and cleanly. The database and backend are designed dynamically so additional departments (HR, IT, Finance, etc.) can be added later with zero architectural changes.

With this system, you can:
1. Connect Digital Marketing apps (Meta Ads, Google Analytics, Google Search Console, Gmail, Google Sheets, CRM, Social Media, etc.) via **Composio**.
2. Run tasks using **Google Gemini (Free Tier)** across the **7 Digital Marketing agents**.
3. Store all task results, synced app data, and marketing reports in **Supabase (PostgreSQL)**.
4. Interact through a **Dark Mode & Light Mode** dashboard matching your reference UI, built with **Next.js (JavaScript)** and **shadcn/ui** (`@shadcnblocks/theme/whatsapp`).
5. Conduct live **voice-controlled "Boardroom" meetings** where the **Digital Marketing Lead (`01`)** coordinates the 6 specialist agents, agents report one by one, speak in distinct natural voices, call you by your name, and answer when you call any agent by name.

---

## 2. Branding & Theme Specifications
* **Company Logo:** Stored at `assets/igcsm-logo.png` (copied to `frontend/public/igcsm-logo.png` in Phase 1). Displayed inside a clean rounded white container at the top of the sidebar (both expanded and collapsed icon-only modes).
* **Dual Theme (Dark Mode + Light Mode):**
  * Powered by `@shadcnblocks/theme/whatsapp` + `next-themes`.
  * Instant toggle button (Sun/Moon icon) in the top-right header bar.
  * **Dark Mode:** Deep dark emerald/slate surface with subtle colored radial glows on each agent card.
  * **Light Mode:** Clean crisp light surface with soft tinted agent cards and dark readable typography.

---

## 3. UI & Layout Specification (From Reference Design)

### A. Collapsible Left Sidebar (`shadcn` Sidebar)
* **Expanded & Collapsed (Icon-only) Modes:** Toggleable via the sidebar icon in the top bar.
* **Header:** IGCSM Foundation logo badge.
* **Navigation Groups:**
  * **Workspace:** `Overview` (marketing metrics, saved task data table, quick actions)
  * **Departments:** `Digital Marketing` (dynamically loaded from Supabase—currently focused on Digital Marketing; future departments appear here automatically when added)
  * **Workspace settings:** `Integrations` (Composio app connections)
* **Footer:** User profile switcher (`AD` / `Admin` — `Workspace owner`).

### B. Top Header Bar
* **Left:** Sidebar collapse toggle + Breadcrumb (`Departments > Digital Marketing`).
* **Right:**
  * `Search workspace` bar with `Ctrl K` shortcut (`shadcn` Command palette).
  * **Light / Dark Mode toggle** button.
  * **Notifications** bell icon with active indicator dot.

### C. Digital Marketing Department & Boardroom View
* **Sub-Team Filter Tabs (`shadcn` Tabs/Pills):**
  * `All team` | `SEO & Website` | `Content & Blog` | `Social Media` | `Meta Ads` | `Website Leads & CRM` | `Analytics & Reporting`
* **Numbered Agent Cards Grid (`01` to `07`):**
  * **`01` Digital Marketing Lead** (`DM` green circle avatar, `LEAD` badge, active emerald border highlight) — *"Coordinates the department and gives you one clear answer"*
  * **`02` SEO & Website Growth** (`S&` teal circle avatar) — *"Search performance, indexing, technical SEO, website improvements"*
  * **`03` Content & Blog** (`C&` blue circle avatar) — *"Blog ideas, briefs, drafts, titles, and meta descriptions"*
  * **`04` Social Media** (`SM` purple circle avatar) — *"Organic Facebook and Instagram content; publishing requires approval"*
  * **`05` Meta Ads** (`MA` pink/magenta circle avatar) — *"Campaigns, spend, reach, conversions, and cost per result"*
  * **`06` Website Leads & CRM** (`WL` red circle avatar) — *"Lead capture, source tracking, data quality, and follow-up status"*
  * **`07` Analytics & Reporting** (`A&` orange/amber circle avatar) — *"Website traffic, social performance, ad results, and CRM leads"*
  * Each card includes a live audio waveform indicator, bot/status icon, and subtle matching radial glow.
* **Bottom Meeting Control Bar:**
  * **Left:** Live status green dot + `Digital Marketing`.
  * **Center:** **Mic button** (voice command control) + Red **Leave** button (exit standup/meeting).
  * **Right:** `7 agents`.

### D. Overview & Integrations Views
* **Overview / Tasks Table:** Clean `shadcn` Data Table showing all saved results from Supabase (App used, Agent, Prompt, AI Summary, Status, Timestamp) with search, filters, and detail view.
* **Integrations Page:** App connection cards (Meta Ads, Google Analytics, Google Search Console, Gmail, Google Sheets, Instagram/Facebook, CRM/Notion) showing Connected/Disconnected status with one-click Composio OAuth connect.

---

## 4. Confirmed Tech Stack

| Layer | Technology | Notes |
| :--- | :--- | :--- |
| **Frontend Framework** | **Next.js (JavaScript mode)** | App Router, `.js`/`.jsx` only (no TypeScript) |
| **UI & Theme** | **shadcn/ui + Tailwind CSS + `next-themes`** | Theme: `@shadcnblocks/theme/whatsapp`; all UI components installed via `npx shadcn add` (no manual UI component creation) |
| **Backend Server** | **Node.js + Express.js (JavaScript)** | Completely separate `backend/` service |
| **Database & Auth** | **Supabase (PostgreSQL)** | Auth, Database, JSONB storage, and Realtime table updates |
| **AI Brain** | **Google Gemini (Free Tier)** | `gemini-2.5-flash` / `gemini-2.0-flash` via Google AI Studio API |
| **App Integrations** | **Composio** | Managed OAuth, token refresh, and 1,500+ app toolkits |
| **Voice (Phase 4)** | **Web Speech / Deepgram + `edge-tts`** | Free natural human-like voices per agent |

---

## 5. Modern Company Folder Structure (Frontend & Backend Separate)

```text
igcsm-jarvis/
├── PLAN.md
├── assets/
│   └── igcsm-logo.png                # Stored IGCSM Foundation logo
├── frontend/                         # Next.js (JavaScript) + shadcn/ui
│   ├── public/
│   │   └── igcsm-logo.png            # Copied from assets/
│   └── src/
│       ├── app/
│       │   ├── (auth)/               # Login & Signup pages
│       │   └── (dashboard)/          # Collapsible Sidebar + Top Header Layout
│       │       ├── page.js           # Workspace Overview + Saved Tasks Data Table
│       │       ├── departments/[slug]/page.js # Dynamic Department Boardroom (V1: digital-marketing)
│       │       └── integrations/     # Connect/Disconnect Apps via Composio
│       ├── components/
│       │   ├── ui/                   # Auto-installed shadcn components ONLY
│       │   ├── theme-provider.js     # Dark & Light mode provider (next-themes)
│       │   └── features/             # AppSidebar, TopBar, AgentCard, MeetingBar, DataTable
│       ├── hooks/                    # Auth, Supabase Realtime, Voice Mic, Theme hooks
│       └── lib/                      # Supabase client & Express API helper
│
└── backend/                          # Express.js (JavaScript) API & Agent Engine
    └── src/
        ├── config/                   # Env loader, Supabase Admin, Gemini, Composio clients
        ├── routes/
        │   ├── auth.routes.js        # Session & profile verification
        │   ├── integrations.routes.js# Composio OAuth URL, callback, connected apps list
        │   ├── agents.routes.js      # Execute tasks, Lead/Moderator routing, standup reports
        │   ├── reports.routes.js     # Fetch/filter saved tasks & department summaries
        │   └── voice.routes.js       # Speech-to-Text / Text-to-Speech (edge-tts)
        ├── controllers/              # Request handling & response formatting
        ├── services/
        │   ├── composio.service.js   # Per-user OAuth & app tool execution
        │   ├── gemini.service.js     # Gemini Free Tier LLM + function/tool calling
        │   ├── supabase.service.js   # Database reads/writes
        │   └── voice.service.js      # Audio generation with distinct agent voices
        ├── agents/
        │   ├── lead.agent.js         # Digital Marketing Lead (01) coordinator & name-based routing
        │   └── marketing.agents.js   # Definitions & prompt templates for 02–07 specialist agents
        ├── middlewares/              # Supabase JWT auth guard, error handler, CORS
        └── server.js                 # Express app entry point
```

---

## 6. Supabase Database Schema Plan (Dynamic for Future Departments)

1. **`profiles`** — `id` (UUID), `full_name` (so agents call you by name), `role` (`Workspace owner`), `company_name` (`IGCSM Foundation`), `created_at`.
2. **`departments`** — `id`, `slug` (`digital-marketing`), `name` (`Digital Marketing`), `is_active` (Boolean — easy to add HR/IT later), `created_at`.
3. **`agents`** — `id`, `department_id`, `code` (`01`–`07`), `name`, `initials`, `accent_color`, `description`, `is_lead` (Boolean), `requires_approval` (Boolean — e.g., `true` for Social Media publishing), `voice_id`, `system_prompt` (strictly forbids saying "I am Gemini/ChatGPT"), `allowed_apps` (JSONB).
4. **`app_connections`** — `id`, `user_id`, `app_name`, `composio_connection_id`, `status` (`connected`/`disconnected`), `connected_at`.
5. **`agent_tasks`** — `id`, `user_id`, `department_id`, `agent_id`, `app_name`, `prompt`, `summary`, `raw_result` (JSONB), `status` (`pending`/`running`/`completed`/`failed`), `created_at`.
6. **`department_reports`** — `id`, `user_id`, `department_id`, `agent_id`, `report_date`, `highlights` (conversational script for voice standup), `metrics` (JSONB), `created_at`.

---

## 7. Phased Execution Plan (Digital Marketing V1)

### Phase 1: Clean Scaffolding, Logo & Dual-Theme UI Setup
- [ ] Scaffold `frontend/` using `create-next-app` (JavaScript, Tailwind CSS, App Router).
- [ ] Copy `assets/igcsm-logo.png` into `frontend/public/igcsm-logo.png`.
- [ ] Initialize `shadcn` and apply theme: `npx shadcn add @shadcnblocks/theme/whatsapp`.
- [ ] Install `next-themes` for **Dark Mode + Light Mode** switching.
- [ ] Install all required `shadcn` components via CLI (`sidebar`, `button`, `card`, `table`, `input`, `dialog`, `badge`, `avatar`, `tabs`, `scroll-area`, `dropdown-menu`, `command`, `sonner`, `tooltip`).
- [ ] Build the exact **Collapsible Sidebar + Top Header (Breadcrumb, `Ctrl K` Search, Theme Toggle, Bell)** + **Digital Marketing Agent Grid (`01`–`07`) + Bottom Meeting Bar** layout matching your screenshots.
- [ ] Initialize `backend/` with Express.js and install core packages (`express`, `cors`, `dotenv`, `@supabase/supabase-js`, `@google/genai`, `composio-core`).

### Phase 2: Core Loop (Connect App → Gemini AI → Save to Supabase → Display Table)
- [ ] Set up Supabase Auth (Login/Signup) and database tables, seeded with the **Digital Marketing** department and its **7 agents**.
- [ ] Build the **Integrations** page + Express Composio routes to connect/disconnect marketing apps.
- [ ] Build the **Run Task** flow: User prompt → Express → Gemini Free Model + Composio tool execution → Save result to `agent_tasks`.
- [ ] Display saved results in the **Overview / Tasks Data Table** with Supabase Realtime updates.

### Phase 3: Digital Marketing Multi-Agent Coordination
- [ ] Wire `01` **Digital Marketing Lead** to coordinate `02`–`07` specialist agents and return one clear synthesized answer.
- [ ] Enforce approval guard on `04` **Social Media** (*"publishing requires approval"*).
- [ ] Connect sub-team filter tabs (`All team`, `SEO & Website`, `Content & Blog`, `Social Media`, `Meta Ads`, `Website Leads & CRM`, `Analytics & Reporting`) to live agent tasks and reports.

### Phase 4: Voice Control & Live Standup Meeting
- [ ] Activate the bottom **Mic** & **Leave** controls in the Digital Marketing Boardroom.
- [ ] Add voice command capture + name/role detection (e.g., *"Start standup"* or *"Meta Ads, what is today's spend?"*).
- [ ] Integrate `edge-tts` in Express so each of the 7 agents speaks in a distinct, natural human-like voice with live active-card glow in both Dark & Light modes.

---

## 8. Accounts & Keys Needed Before Phase 2
1. **Supabase** project URL, Anon Key, and Service Role Key (Free tier).
2. **Google AI Studio** API Key for Gemini (Free tier).
3. **Composio** API Key (`composio.dev` free tier).

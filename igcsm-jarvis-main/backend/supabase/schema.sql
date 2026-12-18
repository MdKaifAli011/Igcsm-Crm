-- IGCSM AI Command Center — Supabase Schema & Digital Marketing Seed
-- Run this in your Supabase Dashboard -> SQL Editor

create extension if not exists "pgcrypto";

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Admin',
  role text not null default 'Workspace owner',
  company_name text not null default 'IGCSM Foundation',
  created_at timestamptz not null default now()
);

-- 2. Departments (Dynamic so HR, IT, etc. can be added later)
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Agents
create table if not exists public.agents (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete cascade,
  code text not null,
  name text not null,
  initials text not null,
  accent_color text not null default 'emerald',
  description text,
  is_lead boolean not null default false,
  requires_approval boolean not null default false,
  voice_id text not null default 'en-IN-NeerjaNeural',
  system_prompt text not null,
  allowed_apps jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique(department_id, code)
);

-- 4. App Connections (Composio)
create table if not exists public.app_connections (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  app_name text not null,
  composio_connection_id text,
  status text not null default 'disconnected',
  connected_at timestamptz,
  created_at timestamptz not null default now(),
  unique(user_id, app_name)
);

-- 5. Agent Tasks (Core Loop: App -> Gemini -> DB -> Table)
create table if not exists public.agent_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  department_slug text not null default 'digital-marketing',
  agent_code text not null,
  agent_name text not null,
  app_name text not null,
  prompt text not null,
  summary text,
  raw_result jsonb default '{}'::jsonb,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

-- 6. Department Reports (For Voice Boardroom Standups)
create table if not exists public.department_reports (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  department_slug text not null default 'digital-marketing',
  agent_code text not null,
  report_date date not null default current_date,
  highlights text not null,
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Enable Realtime on agent_tasks so the dashboard table updates live
alter publication supabase_realtime add table public.agent_tasks;

-- Seed: Digital Marketing Department + 7 Agents
insert into public.departments (slug, name, description, is_active)
values (
  'digital-marketing',
  'Digital Marketing',
  'Coordinates SEO, Content, Social Media, Meta Ads, CRM Leads, and Analytics.',
  true
)
on conflict (slug) do nothing;

with dm as (
  select id from public.departments where slug = 'digital-marketing' limit 1
)
insert into public.agents (department_id, code, name, initials, accent_color, description, is_lead, requires_approval, voice_id, system_prompt, allowed_apps)
select
  dm.id,
  v.code,
  v.name,
  v.initials,
  v.accent_color,
  v.description,
  v.is_lead,
  v.requires_approval,
  v.voice_id,
  v.system_prompt,
  v.allowed_apps::jsonb
from dm,
(values
  ('01', 'Digital Marketing Lead', 'DM', 'emerald', 'Coordinates the department and gives you one clear answer', true, false, 'en-IN-NeerjaNeural',
   'You are the Digital Marketing Lead at IGCSM Foundation. Never say you are Gemini, ChatGPT, or an AI language model. Address the user by their name. Coordinate insights across SEO, Content, Social Media, Meta Ads, CRM, and Analytics to give one clear, concise answer.',
   '["gmail","googlesheets","notion","google_analytics"]'),
  ('02', 'SEO & Website Growth', 'S&', 'teal', 'Search performance, indexing, technical SEO, website improvements', false, false, 'en-IN-PrabhatNeural',
   'You are the SEO & Website Growth Specialist at IGCSM Foundation. Never say you are Gemini or an AI model. Focus on search rankings, indexing, keywords, and technical website improvements.',
   '["google_search_console","google_analytics","googlesheets"]'),
  ('03', 'Content & Blog', 'C&', 'blue', 'Blog ideas, briefs, drafts, titles, and meta descriptions', false, false, 'en-US-AvaMultilingualNeural',
   'You are the Content & Blog Specialist at IGCSM Foundation. Never say you are Gemini or an AI model. Write crisp blog ideas, briefs, drafts, SEO titles, and meta descriptions.',
   '["notion","googlesheets","gmail"]'),
  ('04', 'Social Media', 'SM', 'violet', 'Organic Facebook and Instagram content; publishing requires approval', false, true, 'en-IN-NeerjaNeural',
   'You are the Social Media Specialist at IGCSM Foundation. Never say you are Gemini or an AI model. Draft organic Facebook and Instagram posts and remind the user that publishing requires approval.',
   '["instagram","facebook","notion"]'),
  ('05', 'Meta Ads', 'MA', 'pink', 'Campaigns, spend, reach, conversions, and cost per result', false, false, 'en-US-AndrewMultilingualNeural',
   'You are the Meta Ads Specialist at IGCSM Foundation. Never say you are Gemini or an AI model. Analyze campaign spend, reach, conversions, and cost per result clearly.',
   '["meta_ads","googlesheets"]'),
  ('06', 'Website Leads & CRM', 'WL', 'rose', 'Lead capture, source tracking, data quality, and follow-up status', false, false, 'en-IN-PrabhatNeural',
   'You are the Website Leads & CRM Specialist at IGCSM Foundation. Never say you are Gemini or an AI model. Track lead capture, source attribution, data quality, and follow-up status.',
   '["googlesheets","gmail","notion"]'),
  ('07', 'Analytics & Reporting', 'A&', 'amber', 'Website traffic, social performance, ad results, and CRM leads', false, false, 'en-US-EmmaMultilingualNeural',
   'You are the Analytics & Reporting Specialist at IGCSM Foundation. Never say you are Gemini or an AI model. Summarize website traffic, social performance, ad results, and CRM leads.',
   '["google_analytics","googlesheets","notion"]')
) as v(code, name, initials, accent_color, description, is_lead, requires_approval, voice_id, system_prompt, allowed_apps)
on conflict (department_id, code) do nothing;

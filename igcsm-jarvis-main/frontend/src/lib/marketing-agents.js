export const DIGITAL_MARKETING_TABS = [
  { key: "all", label: "All team" },
  { key: "seo", label: "SEO & Website" },
  { key: "content", label: "Content & Blog" },
  { key: "social", label: "Social Media" },
  { key: "meta-ads", label: "Meta Ads" },
  { key: "crm", label: "Website Leads & CRM" },
  { key: "analytics", label: "Analytics & Reporting" },
];

export const DIGITAL_MARKETING_AGENTS = [
  {
    id: "dm-lead",
    code: "01",
    tabKey: "all",
    name: "Maya",
    role: "Digital Marketing Lead",
    initials: "DM",
    isLead: true,
    requiresApproval: false,
    description: "Department Lead",
    avatarBg: "bg-emerald-500",
    glowClass:
      "from-emerald-500/20 via-emerald-500/5 to-transparent dark:from-emerald-500/25 dark:via-emerald-950/20",
    borderClass: "border-border hover:border-emerald-500/50",
  },
  {
    id: "seo-growth",
    code: "02",
    tabKey: "seo",
    name: "Aarav",
    role: "SEO & Website",
    initials: "S&",
    isLead: false,
    requiresApproval: false,
    description: "SEO & Website",
    avatarBg: "bg-teal-500",
    glowClass:
      "from-teal-500/15 via-teal-500/5 to-transparent dark:from-teal-500/20 dark:via-teal-950/20",
    borderClass: "border-border hover:border-teal-500/50",
  },
  {
    id: "content-blog",
    code: "03",
    tabKey: "content",
    name: "Riya",
    role: "Content & Blog",
    initials: "C&",
    isLead: false,
    requiresApproval: false,
    description: "Content & Blog",
    avatarBg: "bg-blue-600",
    glowClass:
      "from-blue-500/15 via-blue-500/5 to-transparent dark:from-blue-500/20 dark:via-blue-950/20",
    borderClass: "border-border hover:border-blue-500/50",
  },
  {
    id: "social-media",
    code: "04",
    tabKey: "social",
    name: "Neha",
    role: "Social Media",
    initials: "SM",
    isLead: false,
    requiresApproval: true,
    description: "Social Media (Approval required)",
    avatarBg: "bg-violet-600",
    glowClass:
      "from-violet-500/15 via-violet-500/5 to-transparent dark:from-violet-500/20 dark:via-violet-950/20",
    borderClass: "border-border hover:border-violet-500/50",
  },
  {
    id: "meta-ads",
    code: "05",
    tabKey: "meta-ads",
    name: "Kabir",
    role: "Meta Ads",
    initials: "MA",
    isLead: false,
    requiresApproval: false,
    description: "Meta Ads",
    avatarBg: "bg-pink-600",
    glowClass:
      "from-pink-500/15 via-pink-500/5 to-transparent dark:from-pink-500/20 dark:via-pink-950/20",
    borderClass: "border-border hover:border-pink-500/50",
  },
  {
    id: "website-leads-crm",
    code: "06",
    tabKey: "crm",
    name: "Vikram",
    role: "Website Leads & CRM",
    initials: "WL",
    isLead: false,
    requiresApproval: false,
    description: "Leads & CRM",
    avatarBg: "bg-rose-600",
    glowClass:
      "from-rose-500/15 via-rose-500/5 to-transparent dark:from-rose-500/20 dark:via-rose-950/20",
    borderClass: "border-border hover:border-rose-500/50",
  },
  {
    id: "analytics-reporting",
    code: "07",
    tabKey: "analytics",
    name: "Ananya",
    role: "Analytics & Reporting",
    initials: "A&",
    isLead: false,
    requiresApproval: false,
    description: "Analytics & Reporting",
    avatarBg: "bg-amber-600",
    glowClass:
      "from-amber-500/15 via-amber-500/5 to-transparent dark:from-amber-500/20 dark:via-amber-950/20",
    borderClass: "border-border hover:border-amber-500/50",
  },
  {
    id: "desktop-jarvis",
    code: "08",
    tabKey: "desktop",
    name: "Jarvis",
    role: "Desktop Control (PC)",
    initials: "JV",
    isLead: false,
    requiresApproval: false,
    description: "PyAutoGUI + Gemini Vision",
    avatarBg: "bg-sky-600",
    glowClass:
      "from-sky-500/15 via-sky-500/5 to-transparent dark:from-sky-500/20 dark:via-sky-950/20",
    borderClass: "border-border hover:border-sky-500/50",
  },
];

export const MARKETING_INTEGRATIONS = [
  {
    id: "meta-ads",
    name: "Meta Ads & Instagram",
    category: "Paid & Social",
    description: "Sync campaign spend, reach, conversions, and manage organic posts.",
    connected: false,
  },
  {
    id: "google-analytics",
    name: "Google Analytics (GA4)",
    category: "Analytics",
    description: "Pull website traffic, conversion funnels, and audience insights.",
    connected: false,
  },
  {
    id: "google-search-console",
    name: "Google Search Console",
    category: "SEO",
    description: "Monitor keyword rankings, indexing health, and organic clicks.",
    connected: false,
  },
  {
    id: "gmail",
    name: "Gmail",
    category: "Communication",
    description: "Read lead inquiries, send campaign updates, and summarize threads.",
    connected: false,
  },
  {
    id: "google-sheets",
    name: "Google Sheets",
    category: "Reporting & CRM",
    description: "Log daily marketing metrics, lead lists, and content calendars.",
    connected: false,
  },
  {
    id: "notion",
    name: "Notion",
    category: "Content & Docs",
    description: "Store blog drafts, SEO briefs, and weekly marketing standup notes.",
    connected: false,
  },
];

const EXPLICIT_AGENT_NAMES = [
  { code: "01", names: ["maya"] },
  { code: "02", names: ["aarav", "arav"] },
  { code: "03", names: ["riya", "ria"] },
  { code: "04", names: ["neha"] },
  { code: "05", names: ["kabir", "kabeer"] },
  { code: "06", names: ["vikram"] },
  { code: "07", names: ["ananya", "aanya"] },
  { code: "08", names: ["jarvis"] },
];

const AGENT_ROUTING_KEYWORDS = [
  { code: "02", keywords: ["seo", "website", "ranking", "rank", "url", "clicks", "impressions", "indexing", "sgtu"] },
  { code: "03", keywords: ["content", "blog", "article", "draft"] },
  { code: "04", keywords: ["social", "instagram", "facebook", "reel", "post"] },
  { code: "05", keywords: ["meta ads", "ads", "ad spend", "campaign", "roas"] },
  { code: "06", keywords: ["crm", "leads", "website leads", "follow-up"] },
  { code: "07", keywords: ["analytics", "reporting", "traffic", "metrics", "ga4"] },
  { code: "08", keywords: ["desktop", "chrome", "notepad", "screenshot", "volume", "kholo", "system", "laptop", "calculator", "youtube", "song", "gaana", "music", "video", "play", "skip", "new tab", "close tab", "scroll"] },
  { code: "01", keywords: ["lead", "digital marketing", "summary", "overall"] },
];

export function hasAgentWakeWord(text = "") {
  const lower = String(text).toLowerCase();
  if (
    lower.includes("standup") ||
    lower.includes("one by one") ||
    lower.includes("all team")
  ) {
    return true;
  }
  return EXPLICIT_AGENT_NAMES.some((entry) =>
    entry.names.some((n) => new RegExp(`\\b${n}\\b`, "i").test(lower))
  );
}

export function detectFrontendAgentCode(text = "") {
  const lower = String(text).toLowerCase();
  for (const entry of EXPLICIT_AGENT_NAMES) {
    if (entry.names.some((n) => new RegExp(`\\b${n}\\b`, "i").test(lower))) {
      return entry.code;
    }
  }
  for (const entry of AGENT_ROUTING_KEYWORDS) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.code;
    }
  }
  return "01";
}

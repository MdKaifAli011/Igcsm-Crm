export const digitalMarketingGroups = [
  {
    id: "seo-web",
    title: "SEO & Web",
    agents: [
      { number: "02", slug: "seo-lead", name: "SEO Lead" },
      { number: "03", slug: "website", name: "Website" },
      { number: "04", slug: "local-seo", name: "Local SEO" },
    ],
  },
  {
    id: "paid-ads",
    title: "Paid Ads",
    agents: [
      { number: "05", slug: "campaign-lead", name: "Campaign Lead" },
      { number: "06", slug: "google-ads", name: "Google Ads" },
      { number: "07", slug: "meta-ads", name: "Meta Ads" },
    ],
  },
  {
    id: "content",
    title: "Content",
    agents: [
      { number: "08", slug: "content", name: "Content Lead" },
      { number: "09", slug: "graphics", name: "Graphics" },
      { number: "10", slug: "video", name: "Video" },
      { number: "11", slug: "social-media", name: "Social Media" },
    ],
  },
  {
    id: "crm-leads",
    title: "CRM & Leads",
    agents: [
      { number: "12", slug: "crm-lead", name: "CRM Lead" },
      { number: "13", slug: "whatsapp", name: "WhatsApp" },
      { number: "14", slug: "ai-calling", name: "AI Calling" },
      { number: "15", slug: "email", name: "Email" },
    ],
  },
  {
    id: "analytics",
    title: "Analytics",
    agents: [
      { number: "16", slug: "analytics", name: "Analytics Lead" },
      { number: "17", slug: "research", name: "Research" },
      { number: "18", slug: "reporting", name: "Reporting" },
    ],
  },
];

export const digitalMarketingLead = {
  slug: "digital-marketing-lead",
  name: "Digital Marketing Lead",
};

export function getDigitalMarketingAgent(slug) {
  if (slug === digitalMarketingLead.slug) {
    return { ...digitalMarketingLead, groupId: "leadership", groupTitle: "Leadership" };
  }

  for (const group of digitalMarketingGroups) {
    const agent = group.agents.find((item) => item.slug === slug);
    if (agent) return { ...agent, groupId: group.id, groupTitle: group.title };
  }

  return null;
}

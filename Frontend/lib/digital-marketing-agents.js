export const digitalMarketingGroups = [
  {
    id: "seo-website",
    title: "SEO & Website",
    agents: [
      {
        number: "02",
        slug: "seo-website-growth",
        name: "SEO & Website Growth",
        description: "Owns Google Search Console insights, technical SEO, and website growth recommendations.",
        focus: "Search performance, indexing, technical SEO, website improvements",
      },
    ],
  },
  {
    id: "content-blog",
    title: "Content & Blog",
    agents: [
      {
        number: "03",
        slug: "content-blog",
        name: "Content & Blog",
        description: "Plans and drafts useful website articles informed by audience needs and SEO research.",
        focus: "Blog ideas, briefs, drafts, titles, and meta descriptions",
      },
    ],
  },
  {
    id: "social-media",
    title: "Social Media",
    agents: [
      {
        number: "04",
        slug: "social-media",
        name: "Social Media",
        description: "Creates the organic Meta content calendar, post copy, and creative briefs.",
        focus: "Organic Facebook and Instagram content; publishing requires approval",
      },
    ],
  },
  {
    id: "meta-ads",
    title: "Meta Ads",
    agents: [
      {
        number: "05",
        slug: "meta-ads",
        name: "Meta Ads",
        description: "Reviews paid campaign performance and recommends changes to improve results.",
        focus: "Campaigns, spend, reach, conversions, and cost per result",
      },
    ],
  },
  {
    id: "website-leads",
    title: "Website Leads & CRM",
    agents: [
      {
        number: "06",
        slug: "website-leads-crm",
        name: "Website Leads & CRM",
        description: "Organizes website inquiries in the CRM and tracks lead source and follow-up status.",
        focus: "Lead capture, source tracking, data quality, and follow-up status",
      },
    ],
  },
  {
    id: "analytics-reporting",
    title: "Analytics & Reporting",
    agents: [
      {
        number: "07",
        slug: "analytics-reporting",
        name: "Analytics & Reporting",
        description: "Combines available channel and CRM data into clear performance reports.",
        focus: "Website traffic, social performance, ad results, and CRM leads",
      },
    ],
  },
];

export const digitalMarketingLead = {
  number: "01",
  slug: "digital-marketing-lead",
  name: "Digital Marketing Lead",
  description: "Understands your request, assigns work to the right specialist, and brings the findings together.",
  focus: "Coordinates the department and gives you one clear answer",
};

export function getDigitalMarketingAgent(slug) {
  if (slug === digitalMarketingLead.slug) {
    return { ...digitalMarketingLead, groupId: "leadership", groupTitle: "Department lead" };
  }

  for (const group of digitalMarketingGroups) {
    const agent = group.agents.find((item) => item.slug === slug);
    if (agent) return { ...agent, groupId: group.id, groupTitle: group.title };
  }

  return null;
}

import { notFound } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardTopbar } from "@/components/dashboard-topbar";
import { DigitalMarketingWorkspace } from "@/components/digital-marketing-workspace";
import { getDigitalMarketingAgent, digitalMarketingGroups, digitalMarketingLead } from "@/lib/digital-marketing-agents";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export function generateStaticParams() {
  return [digitalMarketingLead.slug, ...digitalMarketingGroups.flatMap((group) => group.agents.map((agent) => agent.slug))]
    .map((agent) => ({ agent }));
}

export default async function DigitalMarketingAgentPage({ params }) {
  const { agent: slug } = await params;
  const agent = getDigitalMarketingAgent(slug);
  if (!agent) notFound();

  return (
    <SidebarProvider defaultOpen>
      <AppSidebar />
      <SidebarInset className="dashboard-inset">
        <DashboardTopbar />
        <DigitalMarketingWorkspace agent={agent} />
      </SidebarInset>
    </SidebarProvider>
  );
}

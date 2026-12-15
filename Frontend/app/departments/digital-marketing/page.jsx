import { AppSidebar } from "@/components/app-sidebar";
import { DashboardTopbar } from "@/components/dashboard-topbar";
import { DigitalMarketingWorkspace } from "@/components/digital-marketing-workspace";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

export default function DigitalMarketingPage() {
  return (
    <SidebarProvider defaultOpen>
      <AppSidebar />
      <SidebarInset className="dashboard-inset">
        <DashboardTopbar />
        <DigitalMarketingWorkspace />
      </SidebarInset>
    </SidebarProvider>
  );
}

import { Suspense } from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/features/app-sidebar";
import { TopBar } from "@/components/features/top-bar";

export default function DashboardLayout({ children }) {
  return (
    <SidebarProvider>
      <Suspense fallback={<div className="w-64 shrink-0 border-r border-sidebar-border" />}>
        <AppSidebar />
      </Suspense>
      <SidebarInset className="flex min-h-screen flex-col bg-background">
        <Suspense fallback={<div className="h-14 border-b border-border" />}>
          <TopBar />
        </Suspense>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

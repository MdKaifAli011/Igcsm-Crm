import { ArrowUpRight, Bot, UsersRound } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardTopbar } from "@/components/dashboard-topbar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

function AgentCard({ agent }) {
  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
          <Bot size={20} />
        </span>
        <span className="rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-muted-foreground">Planned</span>
      </div>
      <h3 className="mt-5 text-base font-semibold">{agent.name}</h3>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{agent.description}</p>
    </article>
  );
}

export function DepartmentPage({ department }) {
  return (
    <SidebarProvider defaultOpen>
      <AppSidebar />
      <SidebarInset className="dashboard-inset">
        <DashboardTopbar />
        <main className="dashboard-main">
          <header className="dashboard-header flex items-start justify-between gap-5">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Department workspace</p>
              <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.04em] sm:text-[32px]">{department.title}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{department.description}</p>
            </div>
            <span className="sample-badge">UI preview</span>
          </header>

          <section className="mt-8 rounded-2xl border border-border bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6" aria-labelledby="department-lead-title">
            <div className="flex flex-wrap items-center gap-4">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground"><UsersRound size={21} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">Department lead</p>
                <h2 id="department-lead-title" className="mt-1 text-lg font-semibold">{department.lead}</h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground">Coordinates sub-agents <ArrowUpRight size={14} /></span>
            </div>
          </section>

          <section className="mt-8" aria-labelledby="sub-agents-title">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 id="sub-agents-title" className="text-lg font-semibold">Specialist sub-agents</h2>
                <p className="mt-1 text-sm text-muted-foreground">A simple starting point for this department&apos;s team.</p>
              </div>
              <span className="text-xs text-muted-foreground">{department.agents.length} planned</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {department.agents.map((agent) => <AgentCard key={agent.name} agent={agent} />)}
            </div>
          </section>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Clock3,
  LayoutDashboard,
  MoreHorizontal,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardTopbar } from "@/components/dashboard-topbar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

const summaryCards = [
  { label: "Workspace members", value: "12", change: "+2 this month", trend: "up", icon: UsersRound, color: "green" },
  { label: "Open items", value: "24", change: "4 need attention", trend: "down", icon: LayoutDashboard, color: "teal" },
  { label: "Completed this month", value: "82", change: "+12% from last month", trend: "up", icon: Sparkles, color: "mint" },
];

const weeklyActivity = [
  { day: "Mon", value: 42 }, { day: "Tue", value: 66 }, { day: "Wed", value: 51 },
  { day: "Thu", value: 82 }, { day: "Fri", value: 59 }, { day: "Sat", value: 34 }, { day: "Sun", value: 47 },
];

const recentUpdates = [
  { initials: "AS", name: "Aditi Sharma", detail: "Updated a workspace record", time: "10 min ago", tone: "green" },
  { initials: "RK", name: "Rohan Kumar", detail: "Completed a follow-up", time: "42 min ago", tone: "blue" },
  { initials: "PM", name: "Priya Mehta", detail: "Added a new item", time: "2 hours ago", tone: "orange" },
];

function SummaryCard({ card }) {
  const Icon = card.icon;
  const TrendIcon = card.trend === "up" ? ArrowUpRight : ArrowDownRight;
  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{card.label}</p>
          <p className="mt-3 text-[34px] font-semibold leading-none tracking-[-0.045em] text-foreground">{card.value}</p>
        </div>
        <span className={`summary-icon summary-icon-${card.color}`}><Icon size={19} /></span>
      </div>
      <div className="mt-5 flex items-center gap-1.5 text-xs font-medium">
        <TrendIcon size={15} className={card.trend === "up" ? "text-primary" : "text-muted-foreground"} />
        <span className={card.trend === "up" ? "text-primary" : "text-muted-foreground"}>{card.change}</span>
      </div>
    </article>
  );
}

export default function DashboardPage() {
  return (
    <SidebarProvider defaultOpen>
      <AppSidebar />
      <SidebarInset className="dashboard-inset">
        <DashboardTopbar />
        <div className="dashboard-main">
        <header className="dashboard-header flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Tuesday, December 15, 2026</p>
            <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.04em] sm:text-[32px]">Workspace overview</h1>
            <p className="mt-1 text-sm text-muted-foreground">A clear view of your team&apos;s workspace and activity.</p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="sample-badge">Sample data</span>
          </div>
        </header>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {summaryCards.map((card) => <SummaryCard key={card.label} card={card} />)}
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6" aria-labelledby="activity-title">
            <div className="flex items-start justify-between gap-3">
              <div><h2 id="activity-title" className="text-base font-semibold">Workspace activity</h2><p className="mt-1 text-sm text-muted-foreground">A sample view of activity over the last week.</p></div>
              <button type="button" className="period-button"><CalendarDays size={15} /> This week <ChevronDown size={14} /></button>
            </div>
            <div className="mt-7 flex h-[210px] gap-4">
              <div className="flex flex-col justify-between pb-7 text-[11px] text-muted-foreground"><span>100</span><span>75</span><span>50</span><span>25</span><span>0</span></div>
              <div className="dashboard-chart-grid relative flex flex-1 items-end justify-around gap-3 border-b border-border pb-0">
                {weeklyActivity.map((item) => (
                  <div key={item.day} className="relative z-[1] flex h-full flex-1 flex-col items-center justify-end gap-2">
                    <div className="flex h-[calc(100%-26px)] w-full items-end justify-center"><div className="dashboard-bar max-w-8" style={{ height: `${item.value}%` }} title={`${item.value} activity points on ${item.day}`} /></div>
                    <span className="h-[18px] text-[11px] text-muted-foreground">{item.day}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground"><span className="inline-flex items-center gap-2"><i className="size-2 rounded-full bg-accent" /> Workspace updates</span><span className="inline-flex items-center gap-2"><i className="size-2 rounded-full bg-primary" /> Completed items</span></div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm shadow-black/[0.02] sm:p-6" aria-labelledby="updates-title">
            <div className="flex items-center justify-between"><div><h2 id="updates-title" className="text-base font-semibold">Recent updates</h2><p className="mt-1 text-sm text-muted-foreground">A sample of team activity.</p></div><button type="button" className="icon-button icon-button-small" aria-label="More update options"><MoreHorizontal size={19} /></button></div>
            <div className="mt-4 divide-y divide-border">
              {recentUpdates.map((update) => (
                <article key={update.name} className="flex items-center gap-3 py-4 first:pt-2 last:pb-1">
                  <span className={`user-avatar user-avatar-${update.tone}`}>{update.initials}</span>
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{update.name}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{update.detail}</p></div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">{update.time}</span>
                </article>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-muted px-3 py-3 text-xs leading-5 text-muted-foreground"><Clock3 size={16} className="shrink-0 text-primary" /> These sample items will be replaced with your CRM workflow details.</div>
          </section>
        </div>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 px-1 text-xs text-muted-foreground">
          <span>IGCSM Foundation workspace</span>
          <span>CRM workspace</span>
        </footer>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

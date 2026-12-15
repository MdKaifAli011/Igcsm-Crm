"use client";

import { Fragment, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Bell, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
import { getDigitalMarketingAgent } from "@/lib/digital-marketing-agents";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";

export function DashboardTopbar() {
  const pathname = usePathname();
  const isDigitalMarketing = pathname.startsWith("/departments/digital-marketing");
  const digitalMarketingAgent = isDigitalMarketing
    ? getDigitalMarketingAgent(pathname.split("/")[3])
    : null;
  const crumbs = isDigitalMarketing
    ? digitalMarketingAgent
      ? ["Departments", "Digital Marketing", digitalMarketingAgent.name]
      : ["Departments", "Digital Marketing"]
    : pathname === "/departments/hr"
      ? ["Departments", "Human Resources"]
      : ["Workspace", "Overview"];

  useEffect(() => {
    function focusSearch(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document.getElementById("workspace-search")?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  return (
    <header className="dashboard-topbar">
      <div className="dashboard-topbar-left">
        <SidebarTrigger className="dashboard-sidebar-trigger" />
        <span className="topbar-divider" aria-hidden="true" />
        <Breadcrumb>
          <BreadcrumbList>
            {crumbs.map((crumb, index) => (
              <Fragment key={`${crumb}-${index}`}>
                {index > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem>
                  {index === crumbs.length - 1 ? <BreadcrumbPage>{crumb}</BreadcrumbPage> : <span>{crumb}</span>}
                </BreadcrumbItem>
              </Fragment>
            ))}
          </BreadcrumbList>
        </Breadcrumb>
      </div>

      <div className="dashboard-topbar-actions">
        <label className="topbar-search" htmlFor="workspace-search">
          <Search size={16} aria-hidden="true" />
          <Input id="workspace-search" type="search" placeholder="Search workspace" />
          <kbd>Ctrl K</kbd>
        </label>
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="icon" className="topbar-notifications" aria-label="Notifications" />}>
            <Bell size={17} />
            <span className="notification-indicator" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <div className="notification-empty">
              <span className="notification-empty-icon"><Bell size={16} /></span>
              <span><strong>You&apos;re all caught up</strong><small>New workspace updates will appear here.</small></span>
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

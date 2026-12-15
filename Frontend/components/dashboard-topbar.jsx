"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Bell, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThemeToggle } from "@/components/theme-toggle";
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
  const department = pathname === "/departments/digital-marketing"
    ? "Digital Marketing"
    : pathname === "/departments/hr"
      ? "HR"
      : null;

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
            <BreadcrumbItem><span>{department ? "Departments" : "Workspace"}</span></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage>{department || "Overview"}</BreadcrumbPage></BreadcrumbItem>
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

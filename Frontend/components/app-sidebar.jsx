"use client";

import Image from "next/image";
import Link from "next/link";
import { BriefcaseBusiness, LayoutDashboard, Megaphone, PlugZap } from "lucide-react";
import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";

const navigationGroups = [
  {
    title: "Workspace",
    items: [
      { title: "Overview", url: "/dashboard", icon: <LayoutDashboard size={18} /> },
    ],
  },
  {
    title: "Departments",
    items: [
      { title: "Digital Marketing", url: "/departments/digital-marketing", icon: <Megaphone size={18} /> },
      { title: "HR", url: "/departments/hr", icon: <BriefcaseBusiness size={18} /> },
    ],
  },
  {
    title: "Workspace settings",
    items: [
      { title: "Integrations", url: "/settings/integrations", icon: <PlugZap size={18} /> },
    ],
  },
];

const user = {
  name: "Admin",
  email: "Workspace owner",
  avatar: "",
};

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon" variant="sidebar" className="crm-sidebar">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
        <Link href="/dashboard" className="sidebar-brand" aria-label="IGCSM Foundation dashboard">
          <span className="sidebar-brand-surface">
            <Image
              src="/images/igcsm-foundation-logo.png"
              alt="IGCSM Foundation"
              width={1541}
              height={1020}
              className="sidebar-brand-image"
            />
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <NavMain groups={navigationGroups} />
      </SidebarContent>

      <SidebarFooter className="p-3">
        <NavUser user={user} />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}

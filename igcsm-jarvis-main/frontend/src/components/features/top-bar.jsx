"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Bell, ChevronRight, Moon, Search, Sun } from "lucide-react";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { DIGITAL_MARKETING_AGENTS } from "@/lib/marketing-agents";

function getBreadcrumb(pathname) {
  if (pathname === "/") {
    return { section: "Workspace", page: "Overview" };
  }
  if (pathname.startsWith("/integrations")) {
    return { section: "Workspace settings", page: "Integrations" };
  }
  return { section: "Departments", page: "Digital Marketing" };
}

export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const { section, page } = getBreadcrumb(pathname);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const down = (e) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const toggleTheme = () => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  };

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur">
      <div className="flex items-center gap-3">
        <SidebarTrigger className="size-8 rounded-lg border border-border bg-card hover:bg-accent/20" />
        <nav className="flex items-center gap-1.5 text-sm">
          <span className="text-muted-foreground">{section}</span>
          <ChevronRight className="size-3.5 text-muted-foreground" />
          <span className="font-medium text-foreground">{page}</span>
        </nav>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          onClick={() => setSearchOpen(true)}
          className="hidden h-9 w-64 justify-between rounded-lg bg-card px-3 text-xs text-muted-foreground sm:flex"
        >
          <span className="flex items-center gap-2">
            <Search className="size-3.5" />
            Search workspace
          </span>
          <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            Ctrl K
          </kbd>
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="size-9 rounded-lg bg-card"
        >
          {mounted && resolvedTheme === "dark" ? (
            <Sun className="size-4 text-amber-400" />
          ) : (
            <Moon className="size-4 text-slate-700" />
          )}
        </Button>

        <Button
          variant="outline"
          size="icon"
          aria-label="Notifications"
          className="relative size-9 rounded-lg bg-card"
        >
          <Bell className="size-4" />
          <span className="absolute right-2 top-2 size-2 rounded-full bg-emerald-500" />
        </Button>
      </div>

      <CommandDialog open={searchOpen} onOpenChange={setSearchOpen}>
        <CommandInput placeholder="Search pages, agents, or integrations..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Navigation">
            <CommandItem
              onSelect={() => {
                setSearchOpen(false);
                router.push("/");
              }}
            >
              Overview & Saved Tasks Table
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setSearchOpen(false);
                router.push("/departments/digital-marketing");
              }}
            >
              Departments — Digital Marketing
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setSearchOpen(false);
                router.push("/integrations");
              }}
            >
              Workspace settings — Integrations
            </CommandItem>
          </CommandGroup>
          <CommandGroup heading="Digital Marketing Agents">
            {DIGITAL_MARKETING_AGENTS.map((agent) => (
              <CommandItem
                key={agent.id}
                onSelect={() => {
                  setSearchOpen(false);
                  router.push("/departments/digital-marketing");
                }}
              >
                {agent.code} — {agent.name}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </header>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Loader2, Plug } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { MARKETING_INTEGRATIONS } from "@/lib/marketing-agents";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const APP_SLUG_ALIASES = {
  "meta-ads": ["meta-ads", "facebook", "meta_ads"],
  "google-analytics": ["google-analytics", "google_analytics"],
  "google-search-console": ["google-search-console", "google_search_console"],
  gmail: ["gmail"],
  "google-sheets": ["google-sheets", "googlesheets", "google_sheets"],
  notion: ["notion"],
};

export default function IntegrationsPage() {
  const [connections, setConnections] = useState([]);
  const [liveAccounts, setLiveAccounts] = useState([]);
  const [connectingApp, setConnectingApp] = useState(null);

  const loadConnections = useCallback(async () => {
    try {
      const data = await apiRequest("/api/integrations");
      setConnections(data.connections || []);
      setLiveAccounts(data.liveAccounts || []);
    } catch {
      // Backend might be offline during UI-only preview
    }
  }, []);

  useEffect(() => {
    loadConnections();
  }, [loadConnections]);

  const handleConnect = async (app) => {
    setConnectingApp(app.id);
    try {
      const data = await apiRequest("/api/integrations/connect", {
        method: "POST",
        body: JSON.stringify({
          appName: app.id,
          redirectUrl: window.location.href,
        }),
      });

      if (data.configured && data.redirectUrl) {
        window.open(data.redirectUrl, "_blank", "noopener,noreferrer");
        toast.success(`Opening ${app.name} login`, {
          description: "Complete OAuth in the new tab, then refresh.",
        });
      } else {
        toast.info(`${app.name} saved in Demo Mode`, {
          description:
            data.message || "Add COMPOSIO_API_KEY in backend/.env for live OAuth.",
        });
      }

      loadConnections();
    } catch (err) {
      toast.error(`Failed to connect ${app.name}`, {
        description: `${err.message}. Make sure Express backend is running on port 5000.`,
      });
    } finally {
      setConnectingApp(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Integrations</h1>
        <p className="text-sm text-muted-foreground">
          Connect Digital Marketing tools via Composio so your agents can read data and execute tasks.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {MARKETING_INTEGRATIONS.map((app) => {
          const aliases = APP_SLUG_ALIASES[app.id] || [app.id];
          const liveMatch = liveAccounts.find(
            (acc) =>
              aliases.includes(String(acc.appName || "").toLowerCase()) &&
              String(acc.status || "").toUpperCase() === "ACTIVE"
          );
          const match = connections.find((c) => c.app_name === app.id);
          const isConnected =
            Boolean(liveMatch) ||
            match?.status === "connected" ||
            match?.status === "demo_connected";

          return (
            <Card
              key={app.id}
              className="flex flex-col justify-between rounded-2xl"
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[11px]">
                    {app.category}
                  </Badge>
                  <Badge
                    variant={isConnected ? "default" : "secondary"}
                    className={
                      isConnected
                        ? "bg-emerald-500 text-white text-[11px]"
                        : "text-[11px]"
                    }
                  >
                    {match?.status === "demo_connected" && !liveMatch
                      ? "Demo Connected"
                      : isConnected
                        ? "Connected"
                        : "Not Connected"}
                  </Badge>
                </div>
                <CardTitle className="mt-3 text-base">{app.name}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col justify-between gap-4">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {app.description}
                </p>
                <Button
                  variant="outline"
                  disabled={connectingApp === app.id}
                  onClick={() => handleConnect(app)}
                  className="w-full rounded-xl"
                >
                  {connectingApp === app.id ? (
                    <Loader2 className="mr-2 size-3.5 animate-spin" />
                  ) : isConnected ? (
                    <ExternalLink className="mr-2 size-3.5" />
                  ) : (
                    <Plug className="mr-2 size-3.5" />
                  )}
                  {isConnected ? `Reconnect ${app.name}` : `Connect ${app.name}`}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

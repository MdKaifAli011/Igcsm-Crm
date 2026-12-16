"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, BarChart3, Check, CheckCircle2, CircleAlert, Copy, LoaderCircle, PlugZap, Search, ShieldCheck, Trash2 } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardTopbar } from "@/components/dashboard-topbar";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";

const apiBase = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4001/api/v1").replace(/\/$/, "");

async function readJson(response) {
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || "Could not reach the CRM backend.");
  return result.data;
}

export default function IntegrationsPage() {
  const router = useRouter();
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [mcpToken, setMcpToken] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const token = window.sessionStorage.getItem("igcsm_access_token");
    if (!token) {
      router.replace("/login");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get("google") === "connected") setNotice("Google is connected. The CRM has read-only access to the selected Search Console and GA4 account.");
    if (params.get("google") === "error") setError("Google connection did not finish. Check the OAuth client and callback URL, then try again.");

    fetch(`${apiBase}/integrations/google/status`, { headers: { Authorization: `Bearer ${token}` } })
      .then(readJson)
      .then(setStatus)
      .catch((loadError) => setError(loadError.message));
  }, [router]);

  async function connectGoogle() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const token = window.sessionStorage.getItem("igcsm_access_token");
      const response = await fetch(`${apiBase}/integrations/google/connect`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await readJson(response);
      window.location.assign(result.authorizationUrl);
    } catch (connectError) {
      setError(connectError.message);
      setBusy(false);
    }
  }

  async function disconnectGoogle() {
    if (!window.confirm("Disconnect Google from this CRM? The stored Google token will be removed.")) return;
    setBusy(true);
    setError("");
    try {
      const token = window.sessionStorage.getItem("igcsm_access_token");
      const response = await fetch(`${apiBase}/integrations/google/connection`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) await readJson(response);
      setStatus({ connected: false });
      setNotice("Google has been disconnected from this CRM.");
    } catch (disconnectError) {
      setError(disconnectError.message);
    } finally {
      setBusy(false);
    }
  }

  async function createOpenClawToken() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const accessToken = window.sessionStorage.getItem("igcsm_access_token");
      const response = await fetch(`${apiBase}/integrations/google/openclaw-token`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const result = await readJson(response);
      setMcpToken(result.token);
      setStatus((current) => ({ ...current, openClawMcpTokenActive: true }));
      setCopied(false);
    } catch (tokenError) {
      setError(tokenError.message);
    } finally {
      setBusy(false);
    }
  }

  async function revokeOpenClawToken() {
    if (!window.confirm("Revoke OpenClaw access to CRM Google reports? The saved OpenClaw MCP connection will stop working.")) return;
    setBusy(true);
    setError("");
    try {
      const accessToken = window.sessionStorage.getItem("igcsm_access_token");
      const response = await fetch(`${apiBase}/integrations/google/openclaw-token`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) await readJson(response);
      setMcpToken("");
      setCopied(false);
      setStatus((current) => ({ ...current, openClawMcpTokenActive: false }));
      setNotice("OpenClaw access token has been revoked.");
    } catch (tokenError) {
      setError(tokenError.message);
    } finally {
      setBusy(false);
    }
  }

  async function copyOpenClawToken() {
    await navigator.clipboard.writeText(mcpToken);
    setCopied(true);
  }

  return (
    <SidebarProvider defaultOpen>
      <AppSidebar />
      <SidebarInset className="dashboard-inset">
        <DashboardTopbar />
        <main className="dashboard-main text-foreground">
          <div className="mx-auto w-full max-w-5xl">
            <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft size={16} /> Back to workspace
            </Link>

            <header className="mt-7">
              <p className="text-sm font-medium text-primary">Workspace settings</p>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">Integrations</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Connect read-only marketing data sources for the Digital Marketing agents.
              </p>
            </header>

            {notice ? <p role="status" className="mt-6 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground">{notice}</p> : null}
            {error ? <p role="alert" className="mt-6 flex items-start gap-2 rounded-xl border border-destructive/25 bg-destructive/5 px-4 py-3 text-sm text-destructive"><CircleAlert size={17} className="mt-0.5 shrink-0" />{error}</p> : null}

            <section className="mt-7 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-7">
                <div className="flex gap-4">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><BarChart3 size={22} /></span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold">Google Search Console & Analytics</h2>
                      {status?.connected ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"><CheckCircle2 size={13} /> Connected</span>
                      ) : null}
                    </div>
                    <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
                      Allow the CRM to read Search Console performance and GA4 reports. Google access is read-only for the connected account.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5"><Search size={13} /> Search Console: read only</span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5"><BarChart3 size={13} /> GA4: read only</span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1.5"><ShieldCheck size={13} /> Tokens encrypted in CRM</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                  {status?.connected ? (
                    <Button type="button" variant="outline" disabled={busy} onClick={disconnectGoogle}>Disconnect</Button>
                  ) : (
                    <Button type="button" disabled={busy} onClick={connectGoogle}>
                      {busy ? <LoaderCircle size={16} className="animate-spin" /> : null}
                      {busy ? "Opening Google…" : "Connect Google"}
                    </Button>
                  )}
                </div>
              </div>
              <div className="border-t border-border bg-muted/35 px-5 py-4 text-xs leading-5 text-muted-foreground sm:px-7">
                Connect with a Google account that can access the Sikkim Global Technical University GA4 property and owns the sgtu.ac.in Search Console property.
              </div>
            </section>

            <section className="mt-5 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-7">
                <div className="flex gap-4">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><PlugZap size={22} /></span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold">OpenClaw agent access</h2>
                      {status?.openClawMcpTokenActive ? <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">Token active</span> : null}
                    </div>
                    <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
                      Connect OpenClaw to the CRM’s read-only Google reporting tools over MCP. Google OAuth credentials stay in this backend.
                    </p>
                    <p className="mt-3 text-xs leading-5 text-muted-foreground">Server URL: <code className="rounded bg-muted px-1.5 py-1 text-foreground">{apiBase}/mcp</code></p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                  {status?.openClawMcpTokenActive ? (
                    <Button type="button" variant="outline" disabled={busy} onClick={revokeOpenClawToken}><Trash2 size={15} /> Revoke token</Button>
                  ) : (
                    <Button type="button" disabled={busy || !status?.connected} onClick={createOpenClawToken}>
                      {busy ? <LoaderCircle size={16} className="animate-spin" /> : <PlugZap size={16} />}
                      Create OpenClaw token
                    </Button>
                  )}
                </div>
              </div>
              {mcpToken ? (
                <div className="border-t border-border bg-muted/35 p-5 sm:px-7">
                  <p className="text-sm font-medium">Copy this token into OpenClaw’s MCP server authorization header.</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">It is shown only now. If you lose it, revoke and create a replacement.</p>
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <code className="min-w-0 flex-1 break-all rounded-lg border border-border bg-background px-3 py-2.5 text-xs">{mcpToken}</code>
                    <Button type="button" variant="outline" onClick={copyOpenClawToken}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Copied" : "Copy token"}</Button>
                  </div>
                </div>
              ) : null}
              <div className="border-t border-border px-5 py-4 text-xs leading-5 text-muted-foreground sm:px-7">
                Available read-only tools: list Search Console sites, query clicks/impressions/CTR/position, list GA4 properties, and run bounded GA4 reports.
              </div>
            </section>

            <p className="mt-5 text-xs leading-5 text-muted-foreground">
              The CRM requests access only after an administrator clicks Connect Google. It does not publish content or change campaigns.
            </p>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import * as reports from "./googleReports.service.js";
import { getGoogleConnectionStatus } from "./googleIntegration.service.js";

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD dates");
const gscDimensionSchema = z.enum(["query", "page", "country", "device", "date", "searchAppearance"]);
const gaDimensionSchema = z.enum([
  "date", "sessionDefaultChannelGroup", "sessionSourceMedium", "firstUserSourceMedium",
  "pagePath", "pageTitle", "landingPagePlusQueryString", "country", "deviceCategory", "eventName",
]);
const gaMetricSchema = z.enum([
  "activeUsers", "totalUsers", "newUsers", "sessions", "engagedSessions", "engagementRate",
  "screenPageViews", "eventCount", "conversions", "totalRevenue", "bounceRate", "averageSessionDuration",
]);

const textResult = (value) => ({ content: [{ type: "text", text: JSON.stringify(value) }] });

export function createOpenClawMcpServer(userId) {
  const server = new McpServer({ name: "igcsm-crm-marketing-data", version: "1.0.0" }, { capabilities: { tools: {} } });

  server.registerTool("google_connection_status", {
    description: "Check whether this CRM has an active read-only Google Search Console and GA4 connection.",
    inputSchema: {},
  }, async () => textResult(await getGoogleConnectionStatus(userId)));

  server.registerTool("crm_recent_google_reports", {
    description: "Read the most recent Google report snapshots already saved in the CRM database (up to 20).",
    inputSchema: { limit: z.number().int().min(1).max(20).default(10) },
  }, async ({ limit }) => textResult(await reports.listRecentReportSnapshots(userId, limit)));

  server.registerTool("search_console_list_sites", {
    description: "List Search Console properties accessible to the connected Google account. Use the returned exact siteUrl in Search Console reports.",
    inputSchema: {},
  }, async () => textResult(await reports.listSearchConsoleSites(userId)));

  server.registerTool("search_console_search_analytics", {
    description: "Read Google Search Console clicks, impressions, CTR, and average position for a verified property and date range. This tool never changes Search Console settings.",
    inputSchema: {
      siteUrl: z.string().min(1).max(500).describe("Exact siteUrl returned by search_console_list_sites, including sc-domain: or URL prefix"),
      startDate: dateSchema.describe("Start date in YYYY-MM-DD format"),
      endDate: dateSchema.describe("End date in YYYY-MM-DD format"),
      dimensions: z.array(gscDimensionSchema).min(1).max(3).default(["query"]).describe("Group by query, page, country, device, date, or searchAppearance"),
      rowLimit: z.number().int().min(1).max(250).default(100).describe("Maximum rows to return (up to 250)"),
    },
  }, async (args) => textResult(await reports.getSearchConsolePerformance(userId, args)));

  server.registerTool("ga4_list_properties", {
    description: "List GA4 properties accessible to the connected Google account. Use the returned propertyId for a GA4 report.",
    inputSchema: {},
  }, async () => textResult(await reports.listAnalyticsProperties(userId)));

  server.registerTool("ga4_run_report", {
    description: "Read a bounded GA4 report for an accessible property. Only allowlisted dimensions and metrics are supported; this tool never changes Analytics settings.",
    inputSchema: {
      propertyId: z.string().regex(/^(properties\/)?\d{5,20}$/).describe("GA4 property ID, optionally prefixed with properties/"),
      startDate: dateSchema.describe("Start date in YYYY-MM-DD format"),
      endDate: dateSchema.describe("End date in YYYY-MM-DD format"),
      dimensions: z.array(gaDimensionSchema).max(3).default(["sessionDefaultChannelGroup"]).describe("Up to three approved dimensions"),
      metrics: z.array(gaMetricSchema).min(1).max(5).default(["activeUsers", "sessions"]).describe("One to five approved metrics"),
    },
  }, async (args) => textResult(await reports.getAnalyticsReport(userId, args)));

  return server;
}

export async function handleOpenClawMcpRequest(req, res) {
  const server = createOpenClawMcpServer(req.googleIntegrationUserId);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("OpenClaw MCP request failed:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "CRM MCP request failed" }, id: null });
    }
  } finally {
    await transport.close().catch(() => {});
    await server.close().catch(() => {});
  }
}

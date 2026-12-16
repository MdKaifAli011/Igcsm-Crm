import { createHash } from "node:crypto";
import GoogleReportSnapshot from "../models/GoogleReportSnapshot.js";
import { getGoogleAccessToken } from "./googleIntegration.service.js";
import { ApiError } from "../utils/ApiError.js";

const GSC_API = "https://www.googleapis.com/webmasters/v3";
const GA_ADMIN_API = "https://analyticsadmin.googleapis.com/v1beta";
const GA_DATA_API = "https://analyticsdata.googleapis.com/v1beta";
const SGTU_GA4_NAME = "sikkim global technical university";

function isSgtuSite(siteUrl) {
  if (siteUrl === "sc-domain:sgtu.ac.in") return true;
  try {
    const host = new URL(siteUrl).hostname.toLowerCase();
    return host === "sgtu.ac.in" || host.endsWith(".sgtu.ac.in");
  } catch {
    return false;
  }
}

async function saveReportSnapshot(userId, { source, propertyKey, reportType, parameters, result }) {
  const cacheKey = createHash("sha256").update(JSON.stringify({ userId, source, propertyKey, reportType, parameters })).digest("hex");
  await GoogleReportSnapshot.findOneAndUpdate(
    { cacheKey },
    { userId, cacheKey, source, propertyKey, reportType, parameters, result, fetchedAt: new Date() },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );
}

export async function listRecentReportSnapshots(userId, limit = 10) {
  const safeLimit = Math.max(1, Math.min(Number(limit) || 10, 20));
  return GoogleReportSnapshot.find({ userId })
    .select("source propertyKey reportType parameters result fetchedAt")
    .sort({ fetchedAt: -1 })
    .limit(safeLimit)
    .lean();
}

async function googleRequest(userId, url, options = {}) {
  const accessToken = await getGoogleAccessToken(userId);
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const status = response.status === 403 ? 403 : response.status === 404 ? 404 : 502;
    throw new ApiError(status, payload.error?.message || `Google data request failed (${response.status})`);
  }
  return payload;
}

export async function listSearchConsoleSites(userId) {
  const payload = await googleRequest(userId, `${GSC_API}/sites`);
  return (payload.siteEntry || [])
    .filter((site) => isSgtuSite(site.siteUrl))
    .map((site) => ({ siteUrl: site.siteUrl, permissionLevel: site.permissionLevel }));
}

export async function getSearchConsolePerformance(userId, { siteUrl, startDate, endDate, dimensions, rowLimit }) {
  if (!isSgtuSite(siteUrl)) throw new ApiError(403, "This CRM reporting connection is restricted to sgtu.ac.in Search Console properties");
  const encodedSite = encodeURIComponent(siteUrl);
  const result = await googleRequest(userId, `${GSC_API}/sites/${encodedSite}/searchAnalytics/query`, {
    method: "POST",
    body: JSON.stringify({
      startDate,
      endDate,
      dimensions,
      rowLimit,
      aggregationType: "auto",
      dataState: "final",
    }),
  });
  await saveReportSnapshot(userId, {
    source: "search_console",
    propertyKey: siteUrl,
    reportType: "search_analytics",
    parameters: { startDate, endDate, dimensions, rowLimit },
    result,
  });
  return result;
}

export async function listAnalyticsProperties(userId) {
  const properties = [];
  let pageToken;
  for (let page = 0; page < 5; page += 1) {
    const url = new URL(`${GA_ADMIN_API}/accountSummaries`);
    url.searchParams.set("pageSize", "200");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const payload = await googleRequest(userId, url.toString());
    for (const account of payload.accountSummaries || []) {
      for (const property of account.propertySummaries || []) {
        properties.push({
          propertyId: property.property?.replace(/^properties\//, ""),
          displayName: property.displayName,
          propertyType: property.propertyType,
          account: account.displayName,
        });
      }
    }
    pageToken = payload.nextPageToken;
    if (!pageToken) break;
  }
  return properties.filter((property) => property.displayName?.toLowerCase().includes(SGTU_GA4_NAME));
}

export async function getAnalyticsReport(userId, { propertyId, startDate, endDate, dimensions, metrics }) {
  const normalizedId = propertyId.replace(/^properties\//, "");
  const allowedProperties = await listAnalyticsProperties(userId);
  if (!allowedProperties.some((property) => property.propertyId === normalizedId)) {
    throw new ApiError(403, "This CRM reporting connection is restricted to the Sikkim Global Technical University GA4 property");
  }
  const payload = await googleRequest(userId, `${GA_DATA_API}/properties/${encodeURIComponent(normalizedId)}:runReport`, {
    method: "POST",
    body: JSON.stringify({
      dateRanges: [{ startDate, endDate }],
      dimensions: dimensions.map((name) => ({ name })),
      metrics: metrics.map((name) => ({ name })),
      limit: "250",
      keepEmptyRows: false,
    }),
  });
  const dimensionNames = (payload.dimensionHeaders || []).map((header) => header.name);
  const metricNames = (payload.metricHeaders || []).map((header) => header.name);
  const rows = (payload.rows || []).map((row) => ({
    dimensions: Object.fromEntries(dimensionNames.map((name, index) => [name, row.dimensionValues?.[index]?.value ?? null])),
    metrics: Object.fromEntries(metricNames.map((name, index) => [name, row.metricValues?.[index]?.value ?? null])),
  }));
  const result = {
    propertyId: normalizedId,
    dateRange: { startDate, endDate },
    rowCount: payload.rowCount ?? rows.length,
    rows,
  };
  await saveReportSnapshot(userId, {
    source: "ga4",
    propertyKey: normalizedId,
    reportType: "run_report",
    parameters: { startDate, endDate, dimensions, metrics },
    result,
  });
  return result;
}

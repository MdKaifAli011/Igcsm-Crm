const configuredApiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
const configuredLocalhost = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(configuredApiBase || "");

export const apiBase = (
  process.env.NODE_ENV === "production" && (!configuredApiBase || configuredLocalhost)
    ? "/api/v1"
    : configuredApiBase || "http://localhost:4001/api/v1"
).replace(/\/$/, "");

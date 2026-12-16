# IGCSM CRM Backend

JavaScript REST API using Node.js, Express 5, MongoDB, and Mongoose. It includes authentication, Google OAuth for read-only Search Console/GA4 access, stored report snapshots, and a read-only MCP bridge for OpenClaw. Code is grouped by layer: models in `models/`, routes in `routes/`, controllers in `controllers/`, middleware in `middleware/`, and business logic in `services/`.

## Start

1. Use Node.js 20 or newer and a local or hosted MongoDB database.
2. Copy `.env.example` to `.env`; set `MONGODB_URI` and a private `JWT_SECRET` with at least 32 characters.
3. Run `npm install`.
4. Set `ADMIN_PASSWORD` in `.env` to a strong password of at least 12 characters, then run `npm run seed:admin` once.
5. Run `npm run dev` for development or `npm start` to start the API.

The API listens on port 4001 by default. Configure `FRONTEND_ORIGIN` for the frontend URL. `GET /api/health` is the health endpoint.

## API

All application routes use the `/api/v1` prefix.

- `POST /auth/register`, `POST /auth/login`
- `GET /users/me`, `PATCH /users/me`
- `GET /integrations/google/status` (admin)
- `POST /integrations/google/connect` (admin; returns the Google consent URL)
- `GET /integrations/google/callback` (OAuth callback)
- `DELETE /integrations/google/connection` (admin; removes the CRM's stored connection)
- `POST /integrations/google/openclaw-token` and `DELETE /integrations/google/openclaw-token` (admin; issue once/revoke OpenClaw bearer token)
- `POST /mcp` (authenticated OpenClaw Streamable HTTP MCP endpoint)

Protected routes require `Authorization: Bearer <accessToken>`. Add CRM modules later as the frontend pages are built.

## Google Search Console and GA4

The Google connection uses OAuth with read-only scopes for Search Console and Analytics. API keys do not grant access to private property data. Only a CRM administrator can start the OAuth flow. The callback uses one-time state validation and PKCE; refresh credentials are encrypted in MongoDB with AES-256-GCM.

1. In Google Cloud, enable **Google Search Console API**, **Google Analytics Data API**, and **Google Analytics Admin API** (used to list accessible GA4 properties).
2. In **Google Auth Platform**, configure the app audience and add the Google account that owns `sgtu.ac.in` and can access the Sikkim Global Technical University GA4 property as a test user.
3. Create a **Web application** OAuth client. Add this exact redirect URI to **Authorized redirect URIs**:
   - Local development: `http://localhost:4001/api/v1/integrations/google/callback`
   - Production behind the CRM host: `https://igcsm.prepprogress.com/api/v1/integrations/google/callback`
4. Set `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, and a new `GOOGLE_TOKEN_ENCRYPTION_KEY` in `Backend/.env`. The encryption key must be 32 random bytes encoded as 64 hexadecimal characters. Do not commit `.env`, OAuth secrets, refresh tokens, or key material.
5. For production, proxy `/api/` on `igcsm.prepprogress.com` to `127.0.0.1:4001`, before the catch-all `/` proxy to the frontend on port 4002. Set the frontend API base to `https://igcsm.prepprogress.com/api/v1` and `FRONTEND_ORIGIN=https://igcsm.prepprogress.com`.
6. Log in as a CRM administrator, open `/settings/integrations`, and click **Connect Google**. Consent should be given by the Google account with access to the requested properties.

Google OAuth projects left in Testing mode can issue refresh tokens that expire after 7 days for data scopes. Publish and complete any verification Google requires before relying on a long-lived production connection. See [Google's OAuth web-server guide](https://developers.google.com/identity/protocols/oauth2/web-server) and [Search Console authorization scopes](https://developers.google.com/webmaster-tools/v1/how-tos/authorizing).

## OpenClaw read-only reporting tools

The Streamable HTTP MCP endpoint is `POST /api/v1/mcp`. It exposes only read-only tools: `google_connection_status`, `crm_recent_google_reports`, `search_console_list_sites`, `search_console_search_analytics`, `ga4_list_properties`, and `ga4_run_report`. Search Console and Analytics OAuth refresh credentials stay in MongoDB encrypted by this backend. OpenClaw receives a separate random bearer token; only its SHA-256 hash is stored in MongoDB. An administrator can issue or revoke the token from **Settings → Integrations** after connecting Google. Successful GA4 and Search Console report requests are saved as MongoDB snapshots and repeated identical queries replace the earlier snapshot.

For production, route `/api/` to the backend on port 4001 and keep the frontend catch-all route to port 4002. In OpenClaw, save the one-time CRM MCP token in Settings → Secrets as `IGCSM_CRM_MCP_TOKEN`, then add an MCP server with transport `streamable-http`, URL `https://igcsm.prepprogress.com/api/v1/mcp`, and header `Authorization: Bearer ${IGCSM_CRM_MCP_TOKEN}`. Do not enter the Google OAuth client secret in OpenClaw.

The reports are restricted to `sgtu.ac.in` Search Console properties and the GA4 property named “Sikkim Global Technical University”. They are bounded: Search Console returns at most 250 rows, GA4 at most 250 rows, and dimensions/metrics are allowlisted. Use `search_console_list_sites` and `ga4_list_properties` first, then pass an exact site URL/property ID and ISO date range to the report tools. OpenClaw should grant these tools only to the Digital Marketing Lead, SEO & Website Growth, and Analytics & Reporting agents.

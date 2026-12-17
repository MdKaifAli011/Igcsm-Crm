import "dotenv/config";
import { z } from "zod";

const parsed = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4001),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("1d"),
  FRONTEND_ORIGIN: z.string().url().default("http://localhost:4002"),
  ADMIN_NAME: z.string().trim().min(2).default("IGCSM Administrator"),
  ADMIN_EMAIL: z.email().default("admin@igcsm.org"),
  ADMIN_PASSWORD: z.string().default(""),
  GOOGLE_OAUTH_CLIENT_ID: z.string().default(""),
  GOOGLE_OAUTH_CLIENT_SECRET: z.string().default(""),
  GOOGLE_OAUTH_REDIRECT_URI: z.string().default(""),
  GOOGLE_TOKEN_ENCRYPTION_KEY: z.string().default(""),
  OPENCLAW_GATEWAY_CHAT_URL: z.union([z.url(), z.literal("")]).default(""),
  OPENCLAW_GATEWAY_WS_URL: z.union([z.url(), z.literal("")]).default(""),
  OPENCLAW_GATEWAY_HTTP_URL: z.union([z.url(), z.literal("")]).default(""),
  OPENCLAW_GATEWAY_TOKEN: z.string().default(""),
}).safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

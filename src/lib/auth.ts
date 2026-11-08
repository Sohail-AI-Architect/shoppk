import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { prisma } from "@/lib/prisma";
import { isValidPkPhone, normalizePkPhone, PK_PHONE_INVALID_MSG } from "@/lib/phone";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  secret: process.env.AUTH_SECRET,
  baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  // Allow the auth API to serve sessions/sign-up requests from any port the
  // app is actually running on. NEXT_PUBLIC_APP_URL pins the canonical origin
  // (links, Strava-style redirects) — but the browser may reach the app on
  // :3000 OR :3001, so both are trusted. Extra origins can be listed in
  // AUTH_TRUSTED_ORIGINS (comma-separated).
  trustedOrigins: [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:3001",
    ...(process.env.AUTH_TRUSTED_ORIGINS
      ? process.env.AUTH_TRUSTED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean)
      : []),
  ],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh every day
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "CUSTOMER",
        input: false, // never trust client-sent roles
      },
      phone: {
        type: "string",
        required: false,
      },
    },
  },
  hooks: {
    // Server-side guarantee: a Pakistani mobile number is mandatory and valid
    // at registration, normalized to 03XXXXXXXXX before persisting.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-up/email") {
        const body = (ctx.body ?? {}) as { phone?: unknown };
        const raw = typeof body.phone === "string" ? body.phone : "";
        if (!raw.trim())
          throw new APIError("BAD_REQUEST", { message: "Mobile number is required" });
        if (!isValidPkPhone(raw)) throw new APIError("BAD_REQUEST", { message: PK_PHONE_INVALID_MSG });
        body.phone = normalizePkPhone(raw);
      }
    }),
  },
  advanced: {
    database: {
      joins: false, // keep it simple + safe on Prisma 6
    },
  },
});

export type Session = typeof auth.$Infer.Session;

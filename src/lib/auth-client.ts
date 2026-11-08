import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
import type { auth } from "@/lib/auth";

// No explicit baseURL: the client talks to the API on the SAME origin the page
// is served from (:3000 or :3001 alike) — never cross-origin, no CORS/CSRF
// mismatch. The server config sees both ports as trusted.
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
});

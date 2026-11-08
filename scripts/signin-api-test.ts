// Server-side sign-in via the app's real better-auth instance (no HTTP, no rate limiter).
import { auth } from "../src/lib/auth";

const tries = [["admin@shoppk.pk", "Admin@1234"], ["customer@shoppk.pk", "Customer@123"]];

async function main() {
  for (const [email, password] of tries) {
    try {
      const res = await auth.api.signInEmail({
        body: { email, password },
        headers: new Headers({ origin: "http://localhost:3000" }),
      });
      console.log(email, "-> OK, user", res.user.email, "role", res.user.role);
    } catch (e) {
      const err = e as { status?: unknown; body?: unknown; message?: unknown };
      console.log(email, "-> FAIL", JSON.stringify(err.body ?? err.message, null, 1));
    }
  }
}
main();

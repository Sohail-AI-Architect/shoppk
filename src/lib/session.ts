import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

export async function getSessionUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

export async function requireUser(redirectTo = "/account") {
  const user = await getSessionUser();
  if (!user) redirect(`/login?redirect=${encodeURIComponent(redirectTo)}`);
  return user;
}

export async function requireAdmin(redirectTo = "/admin") {
  const user = await getSessionUser();
  if (!user) redirect(`/login?redirect=${encodeURIComponent(redirectTo)}`);
  if (user.role !== "ADMIN") redirect("/");
  return user;
}

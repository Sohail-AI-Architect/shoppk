"use client";

import { useState, useTransition, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ShoppingBag, Mail, Lock, User, Phone, Eye, EyeOff, Loader2 } from "lucide-react";
import { isValidPkPhone, normalizePkPhone, PK_PHONE_INVALID_MSG } from "@/lib/phone";

type Mode = "login" | "signup";

const inputCls =
  "h-11 w-full rounded-xl border border-zinc-300 bg-white pl-10 pr-3 text-sm outline-none placeholder:text-zinc-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100";

function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") ?? "/";
  const isSignup = mode === "signup";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [pending, startTransition] = useTransition();

  function clientValidate(): boolean {
    const e: Record<string, string> = {};
    if (isSignup && name.trim().length < 2) e.name = "Enter your full name";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Enter a valid email address";
    if (password.length < (isSignup ? 8 : 1)) e.password = isSignup ? "Password must be at least 8 characters" : "Enter your password";
    if (isSignup && phone.trim() === "") e.phone = "Mobile number is required";
    else if (isSignup && !isValidPkPhone(phone)) e.phone = PK_PHONE_INVALID_MSG;
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setFormError("");
    if (!clientValidate()) return;

    startTransition(async () => {
      try {
        if (isSignup) {
          const res = await fetch("/api/auth/sign-up/email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, password, phone: normalizePkPhone(phone) }),
            credentials: "include",
          });
          if (!res.ok) {
            const data = (await res.json().catch(() => ({}))) as { message?: string };
            setFormError(data.message ?? "Could not create your account. That email may be taken.");
            return;
          }
        }
        const res = await fetch("/api/auth/sign-in/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
          credentials: "include",
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { message?: string };
          setFormError(data.message ?? "Incorrect email or password");
          return;
        }
        router.push(redirectTo);
        router.refresh();
      } catch {
        setFormError("Network error — please try again");
      }
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-10">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 flex items-center justify-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white shadow">
            <ShoppingBag className="h-6 w-6" />
          </span>
          <span className="text-2xl font-extrabold text-zinc-900">
            Shop<span className="text-brand-600">PK</span>
          </span>
        </Link>

        <div className="rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm">
          <h1 className="text-xl font-bold text-zinc-900">
            {isSignup ? "Create your account" : "Welcome back"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {isSignup ? "Sign up to start shopping with cash on delivery" : "Log in to your ShopPK account"}
          </p>

          {formError && (
            <div className="mt-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-600">{formError}</div>
          )}

          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            {isSignup && (
              <Field label="Full name" error={errors.name}>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ali Raza"
                    autoComplete="name"
                    className={inputCls}
                  />
                </div>
              </Field>
            )}
            <Field label="Email address" error={errors.email}>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className={inputCls}
                />
              </div>
            </Field>
            {isSignup && (
              <Field label="Mobile number" error={errors.phone}>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="03001234567"
                    autoComplete="tel"
                    inputMode="tel"
                    className={inputCls}
                  />
                </div>
              </Field>
            )}
            <Field label="Password" error={errors.password}>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignup ? "At least 8 characters" : "Your password"}
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  className={`${inputCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>

            <button
              type="submit"
              disabled={pending}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 text-sm font-bold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
            >
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSignup ? "Create account" : "Log in"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-zinc-500">
            {isSignup ? "Already have an account? " : "New to ShopPK? "}
            <Link
              href={
                isSignup
                  ? `/login${redirectTo !== "/" ? `?redirect=${encodeURIComponent(redirectTo)}` : ""}`
                  : `/signup${redirectTo !== "/" ? `?redirect=${encodeURIComponent(redirectTo)}` : ""}`
              }
              className="font-semibold text-brand-600 hover:underline"
            >
              {isSignup ? "Log in" : "Create an account"}
            </Link>
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-zinc-400">
          By continuing you agree to ShopPK&apos;s Terms of Service and Privacy Policy.
        </p>
      </div>
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-zinc-700">{label}</label>
      {children}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function AuthPage({ mode }: { mode: Mode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-zinc-50" />}>
      <AuthForm mode={mode} />
    </Suspense>
  );
}


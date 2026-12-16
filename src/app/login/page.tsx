"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  Lock,
  Mic,
  Moon,
  ShieldCheck,
  Sun,
  User,
} from "lucide-react";
import { AuroraBackground } from "@/components/ui/aurora-background";

function LoginHeroForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get("next") || "/";

  const [name, setName] = useState("");
  const [passcode, setPasscode] = useState("");
  const [showPasscode, setShowPasscode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || undefined,
          passcode: passcode.trim(),
        }),
      });
      if (res.ok) {
        router.replace(nextUrl);
        router.refresh();
      } else {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Incorrect passcode.");
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative w-full max-w-4xl">
      {/* Hero Banner Section (Full Open Hero Canvas, Not a Modal) */}
      <section className="glass-panel relative overflow-hidden rounded-3xl border border-brand-primary/20 bg-gradient-to-br from-[#cdd4fb]/45 via-white/88 to-[#ffc53a]/16 dark:border-border-subtle dark:from-transparent dark:via-transparent dark:to-transparent px-5 py-10 sm:px-12 sm:py-14">
        <div className="pointer-events-none absolute -top-28 left-1/2 h-64 w-[28rem] -translate-x-1/2 rounded-full bg-brand-primary/14 blur-3xl dark:bg-brand-primary/20" />
        <div className="pointer-events-none absolute -bottom-24 -right-14 h-52 w-72 rounded-full bg-brand-highlight/20 blur-3xl dark:hidden" />

        <div className="relative mx-auto flex max-w-2xl flex-col items-center text-center">
          {/* Status Pill */}
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-primary/20 bg-white/80 px-3.5 py-1 text-[11px] font-semibold tracking-wide text-brand-primary shadow-xs dark:border-border-subtle dark:bg-bg-primary/80 dark:text-brand-highlight">
            <span className="h-1.5 w-1.5 rounded-full bg-status-live animate-pulse" />
            Voice &amp; Chat Analytics Command Center
          </span>

          {/* Hero Title */}
          <h1 className="mt-6 text-3xl font-semibold tracking-tight text-text-primary sm:text-5xl sm:leading-[1.12]">
            Unlock your{" "}
            <span className="bg-gradient-to-r from-brand-primary via-[#5b59c7] to-status-live bg-clip-text text-transparent dark:from-[#cdd4fb] dark:via-brand-highlight dark:to-[#38a176]">
              GA4 Intelligence
            </span>
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-text-muted sm:text-base">
            Sign in with your passcode to explore live website traffic, executive
            insights, and private AI chat sessions saved to your profile.
          </p>

          {/* Inline Hero Command Bar Form */}
          <form
            onSubmit={handleSubmit}
            className="mt-8 w-full rounded-2xl border border-brand-primary/20 bg-white/85 p-2 shadow-lg shadow-brand-primary/10 backdrop-blur-xl dark:border-border-subtle dark:bg-bg-primary/85 dark:shadow-none"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {/* Name Input */}
              <div className="relative flex-1">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <input
                  id="name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name (optional)"
                  aria-label="Your name"
                  className="w-full rounded-xl bg-transparent py-2.5 pl-10 pr-3 text-base text-text-primary placeholder:text-text-muted/80 outline-none focus:bg-bg-primary/60 dark:focus:bg-bg-surface/60 sm:text-sm"
                />
              </div>

              <span
                className="hidden h-6 w-px bg-border-subtle sm:block"
                aria-hidden="true"
              />

              {/* Passcode Input */}
              <div className="relative flex-[1.2]">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-primary dark:text-brand-highlight" />
                <input
                  id="passcode-input"
                  type={showPasscode ? "text" : "password"}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter passcode..."
                  aria-label="Passcode"
                  autoFocus
                  className="w-full rounded-xl bg-transparent py-2.5 pl-10 pr-10 text-base text-text-primary placeholder:text-text-muted/80 outline-none focus:bg-bg-primary/60 dark:focus:bg-bg-surface/60 sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? "Hide passcode" : "Show passcode"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-text-muted hover:text-text-primary cursor-pointer"
                >
                  {showPasscode ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={!passcode.trim() || loading}
                className="hover-pill inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-primary px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-brand-primary/25 hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                <span>{loading ? "Verifying..." : "Unlock"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </form>

          {error && (
            <p className="animate-fade-up mt-3 inline-flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2 text-xs font-medium text-red-500">
              {error}
            </p>
          )}

          {/* Subtle Capability Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5 text-xs text-text-muted">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white/75 px-3 py-1.5 dark:bg-bg-primary/70">
              <BarChart3 className="h-3.5 w-3.5 text-brand-primary dark:text-brand-highlight" />
              Live GA4 &amp; Insights PDF
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white/75 px-3 py-1.5 dark:bg-bg-primary/70">
              <Mic className="h-3.5 w-3.5 text-status-live" />
              Voice &amp; Chat Assistant
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white/75 px-3 py-1.5 dark:bg-bg-primary/70">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-highlight" />
              Private User Chat History
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function LoginPage() {
  useEffect(() => {
    const saved = localStorage.getItem("hunarho-theme");
    const prefersDark =
      saved === "dark" ||
      (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", prefersDark);
  }, []);

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("hunarho-theme", isDark ? "dark" : "light");
  };

  return (
    <AuroraBackground className="overflow-x-hidden">
      {/* Minimal Brand Top Bar */}
      <header className="w-full border-b border-border-subtle/70 bg-gradient-to-r from-[#cdd4fb]/30 via-white/80 to-[#ffc53a]/12 backdrop-blur-xl dark:from-transparent dark:via-transparent dark:to-transparent dark:bg-bg-surface/70">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Image
              src="/hunarho_small_logo.png"
              alt="Hunarho Logo"
              width={28}
              height={28}
              className="h-7 w-7 rounded-lg object-contain"
            />
            <span className="text-sm font-semibold tracking-tight text-text-primary sm:text-[15px]">
              Hunarho Analytics
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            title="Toggle color theme"
            aria-label="Toggle color theme"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted transition hover:bg-bg-primary/80 hover:text-text-primary cursor-pointer"
          >
            <Sun className="hidden h-4 w-4 text-brand-highlight dark:block" />
            <Moon className="block h-4 w-4 dark:hidden" />
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <Suspense
          fallback={
            <div className="glass-panel h-80 w-full max-w-4xl animate-pulse rounded-3xl border border-border-subtle" />
          }
        >
          <LoginHeroForm />
        </Suspense>
      </main>
    </AuroraBackground>
  );
}

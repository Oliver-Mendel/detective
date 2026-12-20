"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, ArrowRight, Loader2, Lock } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!pin.trim()) return;
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid access code.");
        setLoading(false);
        return;
      }

      if (data.role === "admin") {
        router.push("/admin/emails");
      } else {
        router.push("/inbox");
      }
      router.refresh();
    } catch {
      setError("Connection error. Please try again.");
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden p-4">
      {/* Subtle tactical grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #3b82f6 1px, transparent 1px), linear-gradient(to bottom, #3b82f6 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />

      <div className="relative w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-6 shadow-2xl backdrop-blur sm:p-8">
        {/* Top agency stripe */}
        <div className="mb-6 flex items-center justify-between border-b border-[var(--border)] pb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--muted)]">
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Secure Link
          </span>
          <span>RMS · PI-NODE</span>
        </div>

        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--badge)]/45 bg-[var(--badge)]/10 text-[var(--badge)] shadow-inner">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-semibold uppercase tracking-[0.14em] text-[var(--text)]">
            Case Terminal
          </h1>
          <p className="mt-1.5 text-xs text-[var(--muted)]">
            Private Investigator Records &amp; Evidence Access
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="pin"
              className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--muted)]"
            >
              <Lock className="h-3 w-3 text-[var(--accent)]" />
              Access Passcode
            </label>
            <input
              id="pin"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-4 py-3 text-center font-mono text-2xl tracking-[0.35em] text-[var(--text)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-center font-mono text-[11px] uppercase tracking-wider text-[var(--danger)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || !pin.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                Authenticate
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 border-t border-[var(--border)] pt-3 text-center font-mono text-[9px] uppercase tracking-[0.16em] text-[var(--muted)]/80">
          Authorized Personnel Only · Activity Logged
        </p>
      </div>
    </main>
  );
}

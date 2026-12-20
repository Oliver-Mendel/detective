"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, Save } from "lucide-react";

export default function AdminSettingsPage() {
  const [title, setTitle] = useState("");
  const [playerAName, setPlayerAName] = useState("");
  const [playerBName, setPlayerBName] = useState("");
  const [pinA, setPinA] = useState("");
  const [pinB, setPinB] = useState("");
  const [pinAdmin, setPinAdmin] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.session) {
          setTitle(data.session.title || "");
          setPlayerAName(data.session.player_a_name || "");
          setPlayerBName(data.session.player_b_name || "");
        }
      })
      .catch(() => {});
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);

    try {
      const payload: Record<string, string> = {
        title: title.trim(),
        player_a_name: playerAName.trim(),
        player_b_name: playerBName.trim(),
      };
      if (pinA.trim()) payload.pin_player_a = pinA.trim();
      if (pinB.trim()) payload.pin_player_b = pinB.trim();
      if (pinAdmin.trim()) payload.pin_admin = pinAdmin.trim();

      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save settings.");
        return;
      }
      setPinA("");
      setPinB("");
      setPinAdmin("");
      setNotice("Settings saved.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    const confirmed = window.confirm(
      "This will permanently delete all emails, drafts, artifacts, deliveries, and shared notes. Continue?"
    );
    if (!confirmed) return;
    const res = await fetch("/api/admin/reset", { method: "POST" });
    if (res.ok) {
      setNotice("Session data cleared.");
    } else {
      setError("Failed to clear session data.");
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-4 sm:p-6">
      <header className="mb-6">
        <h2 className="text-xl font-semibold">Session & PIN Settings</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Customize labels and rotate access PINs for your 2-player crew and admin.
        </p>
      </header>

      {error && (
        <div className="mb-4 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          {notice}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
      >
        <div>
          <label className="mb-1 block text-xs text-[var(--muted)]">Session Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-[var(--muted)]">Player A Name</label>
            <input
              value={playerAName}
              onChange={(e) => setPlayerAName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--muted)]">Player B Name</label>
            <input
              value={playerBName}
              onChange={(e) => setPlayerBName(e.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
            />
          </div>
        </div>

        <div className="border-t border-[var(--border)] pt-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            Rotate PINs (leave blank to keep current)
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">Player A PIN</label>
              <input
                type="password"
                inputMode="numeric"
                value={pinA}
                onChange={(e) => setPinA(e.target.value)}
                placeholder="Unchanged"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">Player B PIN</label>
              <input
                type="password"
                inputMode="numeric"
                value={pinB}
                onChange={(e) => setPinB(e.target.value)}
                placeholder="Unchanged"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">Admin PIN</label>
              <input
                type="password"
                inputMode="numeric"
                value={pinAdmin}
                onChange={(e) => setPinAdmin(e.target.value)}
                placeholder="Unchanged"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            Save Settings
          </button>
        </div>
      </form>

      <div className="mt-6 rounded-2xl border border-[var(--danger)]/35 bg-[var(--danger)]/5 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--danger)]">
          <AlertTriangle className="h-4 w-4" />
          Reset Session Data
        </div>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Clears all emails, drafts, artifacts, deliveries, and shared notes while keeping your PINs.
        </p>
        <button
          type="button"
          onClick={handleReset}
          className="mt-3 rounded-xl border border-[var(--danger)]/50 px-4 py-2 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger)]/10"
        >
          Clear All Game Data
        </button>
      </div>
    </div>
  );
}

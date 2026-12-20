"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Mail,
  Box,
  FileText,
  LogOut,
  Settings,
  Shield,
  BadgeCheck,
} from "lucide-react";
import type { UserRole } from "@/lib/types";

interface AppShellProps {
  role: UserRole;
  displayName: string;
  sessionTitle: string;
  children: React.ReactNode;
}

export function AppShell({ role, displayName, sessionTitle, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const isAdmin = role === "admin";
  const navItems = isAdmin
    ? [
        { href: "/admin/emails", label: "Correspondence", icon: Mail },
        { href: "/admin/artifacts", label: "Evidence", icon: Box },
        { href: "/admin/settings", label: "Settings", icon: Settings },
      ]
    : [
        { href: "/inbox", label: "Messages", icon: Mail },
        { href: "/artifacts", label: "Evidence", icon: Box },
        { href: "/notes", label: "Case Log", icon: FileText },
      ];

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] md:flex">
        <div className="border-b border-[var(--border)] p-5">
          <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--badge)]">
            {isAdmin ? (
              <Shield className="h-3.5 w-3.5" />
            ) : (
              <BadgeCheck className="h-3.5 w-3.5" />
            )}
            {isAdmin ? "Dispatch Console" : "Investigator Terminal"}
          </div>
          <h1 className="mt-1.5 truncate text-base font-semibold tracking-tight text-[var(--text)]">
            {sessionTitle}
          </h1>
          <div className="mt-2 flex items-center justify-between border-t border-[var(--border)]/70 pt-2 font-mono text-[10px] text-[var(--muted)]">
            <span className="truncate uppercase tracking-wider">{displayName}</span>
            <span className="flex items-center gap-1 text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Active
            </span>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
                  active
                    ? "border-[var(--accent)]/40 bg-[var(--accent-dim)] text-blue-300"
                    : "border-transparent text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium uppercase tracking-wider text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--badge)]">
            {isAdmin ? <Shield className="h-3 w-3" /> : <BadgeCheck className="h-3 w-3" />}
            {isAdmin ? "Dispatch Console" : displayName}
          </div>
          <h1 className="truncate text-sm font-semibold">{sessionTitle}</h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sign out"
          className="rounded-lg border border-[var(--border)] p-2 text-[var(--muted)] hover:text-[var(--text)]"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      {/* Main Content */}
      <main className="min-w-0 flex-1 pb-20 md:pb-0">{children}</main>

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-1 flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition ${
                active ? "text-blue-400" : "text-[var(--muted)]"
              }`}
            >
              <Icon className="h-5 w-5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

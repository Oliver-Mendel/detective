"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Mail,
  Paperclip,
  PenSquare,
  Send,
  Share2,
  Users,
  X,
} from "lucide-react";
import type { EmailRecord, PlayerRole } from "@/lib/types";

interface ThreadSummary {
  threadId: string;
  subject: string;
  messages: EmailRecord[];
  latest: EmailRecord;
  isUnread: boolean;
  isShared: boolean;
  canShare: boolean;
}

export default function PlayerInboxPage() {
  const [role, setRole] = useState<PlayerRole | null>(null);
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Reply state
  const [replyBody, setReplyBody] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // Compose new email modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [composeShare, setComposeShare] = useState(false);
  const [sendingCompose, setSendingCompose] = useState(false);

  const loadInbox = useCallback(async () => {
    try {
      const [meRes, mailRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/player/emails"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setRole(me.role);
      }
      if (mailRes.ok) {
        const data = await mailRes.json();
        setEmails(data.emails || []);
        setError(null);
      } else {
        const data = await mailRes.json();
        setError(data.error || "Could not load inbox.");
      }
    } catch {
      setError("Network error while loading inbox.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInbox();
    const timer = setInterval(loadInbox, 5000);
    return () => clearInterval(timer);
  }, [loadInbox]);

  const threads = useMemo<ThreadSummary[]>(() => {
    const map = new Map<string, EmailRecord[]>();
    for (const email of emails) {
      const list = map.get(email.thread_id) ?? [];
      list.push(email);
      map.set(email.thread_id, list);
    }

    const result: ThreadSummary[] = [];
    for (const [threadId, msgs] of map.entries()) {
      const sorted = [...msgs].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      const latest = sorted[sorted.length - 1];
      const isUnread = role
        ? sorted.some((m) => {
            if (m.author_role === role || !m.recipient) return false;
            return role === "player_a" ? !m.recipient.is_read_a : !m.recipient.is_read_b;
          })
        : false;
      const isShared = sorted.some(
        (m) => m.recipient?.is_shared || m.recipient?.target_role === "both"
      );
      result.push({
        threadId,
        subject: sorted[0].subject || "(No subject)",
        messages: sorted,
        latest,
        isUnread,
        isShared,
        canShare: !isShared,
      });
    }

    return result.sort(
      (a, b) => new Date(b.latest.created_at).getTime() - new Date(a.latest.created_at).getTime()
    );
  }, [emails, role]);

  const activeThread = useMemo(
    () => threads.find((t) => t.threadId === selectedThreadId) ?? null,
    [threads, selectedThreadId]
  );

  async function openThread(thread: ThreadSummary) {
    setSelectedThreadId(thread.threadId);
    if (!role) return;
    const unread = thread.messages.filter((m) => {
      if (m.author_role === role || !m.recipient) return false;
      return role === "player_a" ? !m.recipient.is_read_a : !m.recipient.is_read_b;
    });
    if (unread.length > 0) {
      await Promise.all(
        unread.map((m) =>
          fetch(`/api/player/emails/${m.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mark_read: true }),
          })
        )
      );
      loadInbox();
    }
  }

  async function handleShareThread(thread: ThreadSummary) {
    await fetch(`/api/player/emails/${thread.latest.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ share_thread: true }),
    });
    loadInbox();
  }

  async function handleReply(e: FormEvent) {
    e.preventDefault();
    if (!activeThread || !replyBody.trim()) return;
    setSendingReply(true);

    const lastNpc = [...activeThread.messages]
      .reverse()
      .find((m) => m.direction === "npc_to_player");
    const recipientAddress =
      lastNpc?.sender_address ||
      lastNpc?.sender_name ||
      activeThread.latest.recipient_address ||
      "contact";

    try {
      const res = await fetch("/api/player/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          thread_id: activeThread.threadId,
          recipient_address: recipientAddress,
          subject: activeThread.subject,
          body: replyBody.trim(),
          share_with_partner: activeThread.isShared,
        }),
      });
      if (res.ok) {
        setReplyBody("");
        await loadInbox();
      }
    } finally {
      setSendingReply(false);
    }
  }

  async function handleCompose(e: FormEvent) {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim()) return;
    setSendingCompose(true);

    try {
      const res = await fetch("/api/player/emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient_address: composeTo.trim(),
          subject: composeSubject.trim(),
          body: composeBody.trim(),
          share_with_partner: composeShare,
        }),
      });
      if (res.ok) {
        setComposeOpen(false);
        setComposeTo("");
        setComposeSubject("");
        setComposeBody("");
        setComposeShare(false);
        await loadInbox();
      }
    } finally {
      setSendingCompose(false);
    }
  }

  return (
    <div className="flex h-[calc(100dvh-56px)] flex-col md:h-dvh md:flex-row">
      {/* Thread List */}
      <section
        className={`flex w-full flex-col border-r border-[var(--border)] bg-[var(--surface)]/40 md:w-80 md:shrink-0 lg:w-96 ${
          activeThread ? "hidden md:flex" : "flex"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] p-4">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[var(--muted)]">
              Secure Channel
            </p>
            <h2 className="text-base font-semibold tracking-tight">Messages</h2>
          </div>
          <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
          >
            <PenSquare className="h-3.5 w-3.5" />
            New
          </button>
        </div>

        {error && (
          <div className="m-3 rounded-lg border border-[var(--danger)]/40 bg-[var(--danger)]/10 p-3 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <p className="p-6 text-center text-sm text-[var(--muted)]">Loading inbox…</p>
          ) : threads.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 text-center">
              <Mail className="mb-3 h-8 w-8 text-[var(--muted)]/50" />
              <p className="text-sm font-medium text-[var(--text)]">No incoming correspondence</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                New transmissions and replies will appear here as they arrive.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {threads.map((thread) => {
                const selected = thread.threadId === selectedThreadId;
                return (
                  <li key={thread.threadId}>
                    <button
                      type="button"
                      onClick={() => openThread(thread)}
                      className={`w-full p-4 text-left transition ${
                        selected ? "bg-[var(--accent-dim)]" : "hover:bg-[var(--surface-2)]/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`truncate text-sm ${
                            thread.isUnread ? "font-semibold text-[var(--text)]" : "text-[var(--text)]/90"
                          }`}
                        >
                          {thread.latest.sender_name}
                        </span>
                        <span className="shrink-0 text-[10px] text-[var(--muted)]">
                          {new Date(thread.latest.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        {thread.isUnread && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
                        )}
                        <p className="truncate text-xs font-medium text-[var(--text)]/80">
                          {thread.subject}
                        </p>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-[var(--muted)]">
                          {thread.latest.body}
                        </p>
                        {thread.isShared && (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">
                            <Users className="h-2.5 w-2.5" />
                            Shared
                          </span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Thread Detail */}
      <section
        className={`flex min-w-0 flex-1 flex-col ${!activeThread ? "hidden md:flex" : "flex"}`}
      >
        {!activeThread ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <Mail className="mb-3 h-10 w-10 text-[var(--muted)]/40" />
            <p className="text-sm text-[var(--muted)]">Select an email thread to read and reply.</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/60 p-4">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedThreadId(null)}
                  className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--muted)] md:hidden"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <h3 className="truncate text-base font-semibold">{activeThread.subject}</h3>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--muted)]">
                    {activeThread.messages.length} record
                    {activeThread.messages.length === 1 ? "" : "s"}
                    {activeThread.isShared ? " · Shared with partner" : " · Assigned to you only"}
                  </p>
                </div>
              </div>

              {activeThread.canShare && (
                <button
                  type="button"
                  onClick={() => handleShareThread(activeThread)}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent-dim)] px-3 py-1.5 text-xs font-medium text-[var(--accent)] transition hover:brightness-110"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              )}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {activeThread.messages.map((msg) => {
                const isMine = msg.author_role === role;
                return (
                  <article
                    key={msg.id}
                    className={`rounded-2xl border p-4 ${
                      isMine
                        ? "border-[var(--accent)]/35 bg-[var(--accent-dim)]/50"
                        : "border-[var(--border)] bg-[var(--surface)]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-sm font-semibold">{msg.sender_name}</span>
                        {msg.sender_address && (
                          <span className="ml-2 text-xs text-[var(--muted)]">
                            &lt;{msg.sender_address}&gt;
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[var(--muted)]">
                        {new Date(msg.created_at).toLocaleString()}
                      </span>
                    </div>

                    <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]/95">
                      {msg.body}
                    </div>

                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
                        {msg.attachments.map((att, idx) => (
                          <a
                            key={`${att.url}-${idx}`}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 text-xs text-[var(--text)] hover:border-[var(--accent)]"
                          >
                            <Paperclip className="h-3.5 w-3.5 text-[var(--accent)]" />
                            {att.name}
                          </a>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            <form
              onSubmit={handleReply}
              className="border-t border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4"
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <textarea
                  rows={2}
                  value={replyBody}
                  onChange={(e) => setReplyBody(e.target.value)}
                  placeholder="Write a reply…"
                  className="flex-1 resize-none rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyBody.trim()}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Send
                </button>
              </div>
            </form>
          </>
        )}
      </section>

      {/* Compose Modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">New Message</h3>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="rounded-lg p-1 text-[var(--muted)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCompose} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">To (address or name)</label>
                <input
                  required
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">Subject</label>
                <input
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">Message</label>
                <textarea
                  required
                  rows={5}
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
                <input
                  type="checkbox"
                  checked={composeShare}
                  onChange={(e) => setComposeShare(e.target.checked)}
                />
                Share this thread with my partner
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setComposeOpen(false)}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-medium hover:bg-[var(--surface-2)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={sendingCompose}
                  className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  Transmit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

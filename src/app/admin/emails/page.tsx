"use client";

import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Edit3,
  Inbox,
  Mail,
  Paperclip,
  Plus,
  Reply,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import type { EmailAttachment, EmailRecord, TargetRole } from "@/lib/types";

type TabKey = "drafts" | "incoming" | "sent";

export default function AdminEmailsPage() {
  const [tab, setTab] = useState<TabKey>("drafts");
  const [emails, setEmails] = useState<EmailRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Composer state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [replyThreadId, setReplyThreadId] = useState<string | null>(null);
  const [senderName, setSenderName] = useState("");
  const [senderAddress, setSenderAddress] = useState("");
  const [targetRole, setTargetRole] = useState<TargetRole>("both");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [attachments, setAttachments] = useState<EmailAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadEmails = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/emails");
      if (res.ok) {
        const data = await res.json();
        setEmails(data.emails || []);
        setError(null);
      } else {
        const data = await res.json();
        setError(data.error || "Could not load emails.");
      }
    } catch {
      setError("Network error while loading emails.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEmails();
    const timer = setInterval(loadEmails, 5000);
    return () => clearInterval(timer);
  }, [loadEmails]);

  const drafts = useMemo(() => emails.filter((e) => e.status === "draft"), [emails]);
  const incoming = useMemo(
    () => emails.filter((e) => e.status === "sent" && e.direction === "player_to_npc"),
    [emails]
  );
  const sent = useMemo(
    () => emails.filter((e) => e.status === "sent" && e.direction === "npc_to_player"),
    [emails]
  );

  function resetComposer() {
    setEditingId(null);
    setReplyThreadId(null);
    setSenderName("");
    setSenderAddress("");
    setTargetRole("both");
    setSubject("");
    setBody("");
    setAttachments([]);
  }

  function loadDraftIntoComposer(draft: EmailRecord) {
    setEditingId(draft.id);
    setReplyThreadId(draft.thread_id);
    setSenderName(draft.sender_name);
    setSenderAddress(draft.sender_address);
    setTargetRole(draft.recipient?.target_role || "both");
    setSubject(draft.subject);
    setBody(draft.body);
    setAttachments(draft.attachments || []);
    setTab("drafts");
    setNotice(null);
  }

  function startReplyInCharacter(playerEmail: EmailRecord) {
    setEditingId(null);
    setReplyThreadId(playerEmail.thread_id);
    setSenderName(playerEmail.recipient_address || "");
    setSenderAddress(playerEmail.recipient_address || "");
    setTargetRole(
      playerEmail.recipient?.is_shared || playerEmail.recipient?.target_role === "both"
        ? "both"
        : playerEmail.author_role === "player_a"
        ? "player_a"
        : "player_b"
    );
    setSubject(playerEmail.subject.startsWith("Re:") ? playerEmail.subject : `Re: ${playerEmail.subject}`);
    setBody("");
    setAttachments([]);
    setNotice(`Replying to ${playerEmail.sender_name} in character`);
  }

  async function handleAttachmentUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "attachments");
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Attachment upload failed.");
        return;
      }
      setAttachments((prev) => [...prev, data]);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function submitEmail(status: "draft" | "sent") {
    if (!senderName.trim()) {
      setError("Sender name is required.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const payload = {
        thread_id: replyThreadId || undefined,
        status,
        target_role: targetRole,
        sender_name: senderName.trim(),
        sender_address: senderAddress.trim(),
        subject: subject.trim(),
        body,
        attachments,
      };

      const res = editingId
        ? await fetch(`/api/admin/emails/${editingId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/admin/emails", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save email.");
        return;
      }

      setNotice(status === "sent" ? "Email sent!" : "Draft saved.");
      resetComposer();
      await loadEmails();
      setTab(status === "sent" ? "sent" : "drafts");
    } finally {
      setSaving(false);
    }
  }

  async function handleSendDraftNow(draftId: string) {
    const res = await fetch(`/api/admin/emails/${draftId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "sent" }),
    });
    if (res.ok) {
      setNotice("Draft sent to player!");
      loadEmails();
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/admin/emails/${id}`, { method: "DELETE" });
    if (editingId === id) resetComposer();
    loadEmails();
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    submitEmail("draft");
  }

  function roleBadge(role: TargetRole | undefined) {
    if (role === "player_a") return "Player A";
    if (role === "player_b") return "Player B";
    return "Both";
  }

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Email Editor & Live Replies</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Save drafts to send later, or reply in character to player messages.
          </p>
        </div>
        {(editingId || replyThreadId) && (
          <button
            type="button"
            onClick={resetComposer}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs hover:bg-[var(--surface-2)]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Blank Email
          </button>
        )}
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

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        {/* Composer */}
        <form
          onSubmit={handleFormSubmit}
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">
              {editingId ? "Edit Draft" : replyThreadId ? "In-Character Reply" : "Compose Email"}
            </h3>
            {replyThreadId && (
              <span className="rounded bg-[var(--accent-dim)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent)]">
                Linked Thread
              </span>
            )}
          </div>

          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">From Name *</label>
                <input
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted)]">From Address</label>
                <input
                  value={senderAddress}
                  onChange={(e) => setSenderAddress(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">Send To</label>
              <div className="grid grid-cols-3 gap-2">
                {(["player_a", "player_b", "both"] as TargetRole[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setTargetRole(option)}
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      targetRole === option
                        ? "border-[var(--accent)] bg-[var(--accent-dim)] text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    {roleBadge(option)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">Subject</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">Body</label>
              <textarea
                rows={7}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
              />
            </div>

            {/* Attachments */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs text-[var(--muted)]">Attachments</span>
                <label className="cursor-pointer text-xs font-medium text-[var(--accent)] hover:underline">
                  {uploading ? "Uploading…" : "+ Add File"}
                  <input
                    type="file"
                    className="hidden"
                    disabled={uploading}
                    onChange={handleAttachmentUpload}
                  />
                </label>
              </div>
              {attachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {attachments.map((att, idx) => (
                    <span
                      key={`${att.url}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs"
                    >
                      <Paperclip className="h-3 w-3 text-[var(--accent)]" />
                      {att.name}
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[var(--muted)] hover:text-[var(--danger)]"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] px-4 py-2.5 text-xs font-semibold hover:bg-[var(--surface-2)] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                Save Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => submitEmail("sent")}
                className="flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Send Now
              </button>
            </div>
          </div>
        </form>

        {/* Lists */}
        <section className="flex flex-col rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="flex border-b border-[var(--border)]">
            {[
              { key: "drafts" as TabKey, label: `Drafts (${drafts.length})`, icon: Edit3 },
              { key: "incoming" as TabKey, label: `Incoming (${incoming.length})`, icon: Inbox },
              { key: "sent" as TabKey, label: `Sent (${sent.length})`, icon: Mail },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 px-3 py-3 text-xs font-semibold transition ${
                    active
                      ? "border-[var(--accent)] text-[var(--accent)]"
                      : "border-transparent text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="max-h-[600px] flex-1 overflow-y-auto p-3">
            {loading ? (
              <p className="py-10 text-center text-xs text-[var(--muted)]">Loading…</p>
            ) : tab === "drafts" ? (
              drafts.length === 0 ? (
                <p className="py-10 text-center text-xs text-[var(--muted)]">
                  No drafts saved yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {drafts.map((draft) => (
                    <div
                      key={draft.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {draft.subject || "(No subject)"}
                          </p>
                          <p className="text-[11px] text-[var(--muted)]">
                            From {draft.sender_name} → {roleBadge(draft.recipient?.target_role)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(draft.id)}
                          className="rounded p-1 text-[var(--muted)] hover:text-[var(--danger)]"
                          title="Delete draft"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs text-[var(--muted)]">{draft.body}</p>
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          onClick={() => loadDraftIntoComposer(draft)}
                          className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs hover:bg-[var(--surface-2)]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendDraftNow(draft.id)}
                          className="flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-white hover:brightness-110"
                        >
                          <Send className="h-3 w-3" />
                          Send Now
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : tab === "incoming" ? (
              incoming.length === 0 ? (
                <p className="py-10 text-center text-xs text-[var(--muted)]">
                  No player replies yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {incoming.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-xl border border-[var(--accent)]/35 bg-[var(--bg)] p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{msg.subject}</p>
                          <p className="text-[11px] text-[var(--muted)]">
                            {msg.sender_name} → {msg.recipient_address}
                          </p>
                        </div>
                        <span className="shrink-0 text-[10px] text-[var(--muted)]">
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-xs text-[var(--text)]/90">
                        {msg.body}
                      </p>
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() => startReplyInCharacter(msg)}
                          className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110"
                        >
                          <Reply className="h-3 w-3" />
                          Reply in Character
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : sent.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--muted)]">No sent emails yet.</p>
            ) : (
              <div className="space-y-2.5">
                {sent.map((msg) => (
                  <div
                    key={msg.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {msg.subject || "(No subject)"}
                        </p>
                        <p className="text-[11px] text-[var(--muted)]">
                          From {msg.sender_name} → {roleBadge(msg.recipient?.target_role)}
                          {msg.recipient?.is_shared ? " (Shared)" : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] text-[var(--muted)]">
                        {msg.sent_at
                          ? new Date(msg.sent_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : ""}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs text-[var(--muted)]">{msg.body}</p>
                    <div className="mt-2 flex items-center gap-3 text-[10px] text-[var(--muted)]">
                      <span>Read A: {msg.recipient?.is_read_a ? "Yes" : "No"}</span>
                      <span>Read B: {msg.recipient?.is_read_b ? "Yes" : "No"}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

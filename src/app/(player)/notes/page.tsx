"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pin, Plus, StickyNote, Trash2 } from "lucide-react";
import type { NoteRecord } from "@/lib/types";

export default function SharedNotesPage() {
  const [notes, setNotes] = useState<NoteRecord[]>([]);
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadNotes = useCallback(async () => {
    try {
      const res = await fetch("/api/player/notes");
      if (res.ok) {
        const data = await res.json();
        setNotes(data.notes || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
    const timer = setInterval(loadNotes, 5000);
    return () => clearInterval(timer);
  }, [loadNotes]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/player/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim() }),
      });
      if (res.ok) {
        setContent("");
        await loadNotes();
      }
    } finally {
      setSaving(false);
    }
  }

  async function togglePin(note: NoteRecord) {
    await fetch(`/api/player/notes/${note.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pinned: !note.pinned }),
    });
    loadNotes();
  }

  async function deleteNote(noteId: string) {
    await fetch(`/api/player/notes/${noteId}`, { method: "DELETE" });
    loadNotes();
  }

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6">
      <header className="mb-6 border-b border-[var(--border)] pb-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--badge)]">
          Field Record
        </p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">Case Log</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Shared investigative notes synchronized between assigned investigators.
        </p>
      </header>

      <form onSubmit={handleAdd} className="mb-6 flex flex-col gap-2 sm:flex-row">
        <textarea
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Record a lead, timeline entry, or observation…"
          className="flex-1 resize-none rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={saving || !content.trim()}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          Log Entry
        </button>
      </form>

      {loading ? (
        <p className="py-8 text-center text-sm text-[var(--muted)]">Loading notes…</p>
      ) : notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)]/40 py-14 text-center">
          <StickyNote className="mb-3 h-9 w-9 text-[var(--muted)]/40" />
          <p className="text-sm text-[var(--muted)]">No shared notes yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <article
              key={note.id}
              className={`rounded-2xl border p-4 ${
                note.pinned
                  ? "border-[var(--accent)]/50 bg-[var(--accent-dim)]/30"
                  : "border-[var(--border)] bg-[var(--surface)]"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{note.content}</p>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => togglePin(note)}
                    className={`rounded-lg p-1.5 transition ${
                      note.pinned
                        ? "text-[var(--accent)]"
                        : "text-[var(--muted)] hover:text-[var(--text)]"
                    }`}
                    title={note.pinned ? "Unpin" : "Pin"}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(note.id)}
                    className="rounded-lg p-1.5 text-[var(--muted)] transition hover:text-[var(--danger)]"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[var(--muted)]">
                <span>
                  {note.author_role === "player_a"
                    ? "Investigator A"
                    : note.author_role === "player_b"
                    ? "Investigator B"
                    : "Case Record"}
                </span>
                <span>{new Date(note.updated_at).toLocaleString()}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

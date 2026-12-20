import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { filterEmailsForPlayer } from "@/lib/visibility";
import type { EmailRecord, PlayerRole } from "@/lib/types";

export async function GET() {
  const auth = await requireRole(["player_a", "player_b"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("emails")
      .select("*, recipient:email_recipients(*)")
      .eq("session_id", auth.sessionId)
      .eq("status", "sent")
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const normalized: EmailRecord[] = (data ?? []).map((row) => ({
      ...row,
      attachments: Array.isArray(row.attachments) ? row.attachments : [],
      recipient: Array.isArray(row.recipient) ? row.recipient[0] ?? null : row.recipient ?? null,
    }));

    const visible = filterEmailsForPlayer(normalized, auth.role as PlayerRole);
    return NextResponse.json({ emails: visible });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load inbox.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const playerEmailSchema = z.object({
  thread_id: z.string().uuid().optional(),
  recipient_address: z.string().trim().min(1, "Recipient is required").max(200),
  subject: z.string().trim().min(1, "Subject is required").max(300),
  body: z.string().trim().min(1, "Message cannot be empty").max(10000),
  share_with_partner: z.boolean().optional(),
});

export async function POST(request: Request) {
  const auth = await requireRole(["player_a", "player_b"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const json = await request.json();
    const parsed = playerEmailSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: session } = await supabase
      .from("sessions")
      .select("player_a_name, player_b_name")
      .eq("id", auth.sessionId)
      .single();

    const senderName =
      auth.role === "player_a"
        ? session?.player_a_name || "Player A"
        : session?.player_b_name || "Player B";
    const senderAddress =
      auth.role === "player_a" ? "player-a@crew.local" : "player-b@crew.local";

    const threadId = parsed.data.thread_id || crypto.randomUUID();
    const now = new Date().toISOString();

    let isShared = Boolean(parsed.data.share_with_partner);
    let targetRole: "player_a" | "player_b" | "both" =
      auth.role === "player_a" ? "player_a" : "player_b";

    // If replying to a shared/both thread, keep it visible to both players
    if (parsed.data.thread_id) {
      const { data: existingThread } = await supabase
        .from("emails")
        .select("id, recipient:email_recipients(target_role, is_shared)")
        .eq("session_id", auth.sessionId)
        .eq("thread_id", parsed.data.thread_id);

      const hasShared = (existingThread ?? []).some((row) => {
        const rec = Array.isArray(row.recipient) ? row.recipient[0] : row.recipient;
        return rec && (rec.is_shared || rec.target_role === "both");
      });
      if (hasShared) {
        isShared = true;
        targetRole = "both";
      }
    }

    const { data: created, error: insertError } = await supabase
      .from("emails")
      .insert({
        session_id: auth.sessionId,
        thread_id: threadId,
        status: "sent",
        direction: "player_to_npc",
        sender_name: senderName,
        sender_address: senderAddress,
        recipient_address: parsed.data.recipient_address,
        subject: parsed.data.subject,
        body: parsed.data.body,
        attachments: [],
        author_role: auth.role,
        sent_at: now,
      })
      .select("*")
      .single();

    if (insertError || !created) {
      return NextResponse.json(
        { error: insertError?.message || "Failed to send message." },
        { status: 500 }
      );
    }

    const { error: recError } = await supabase.from("email_recipients").insert({
      email_id: created.id,
      target_role: isShared ? "both" : targetRole,
      is_read_a: auth.role === "player_a",
      is_read_b: auth.role === "player_b",
      is_shared: isShared,
    });

    if (recError) {
      return NextResponse.json({ error: recError.message }, { status: 500 });
    }

    return NextResponse.json({ email: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send message.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

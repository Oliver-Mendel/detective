import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { EmailRecord } from "@/lib/types";

export async function GET() {
  const auth = await requireRole(["admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("emails")
      .select("*, recipient:email_recipients(*)")
      .eq("session_id", auth.sessionId)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const emails: EmailRecord[] = (data ?? []).map((row) => ({
      ...row,
      attachments: Array.isArray(row.attachments) ? row.attachments : [],
      recipient: Array.isArray(row.recipient) ? row.recipient[0] ?? null : row.recipient ?? null,
    }));

    return NextResponse.json({ emails });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load emails.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const attachmentSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  type: z.string().optional(),
});

const createEmailSchema = z.object({
  thread_id: z.string().uuid().optional(),
  status: z.enum(["draft", "sent"]).default("draft"),
  target_role: z.enum(["player_a", "player_b", "both"]).default("both"),
  sender_name: z.string().trim().min(1, "Sender name is required").max(200),
  sender_address: z.string().trim().max(200).default(""),
  subject: z.string().trim().max(300).default(""),
  body: z.string().max(20000).default(""),
  attachments: z.array(attachmentSchema).default([]),
});

export async function POST(request: Request) {
  const auth = await requireRole(["admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const json = await request.json();
    const parsed = createEmailSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email data." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const threadId = parsed.data.thread_id || crypto.randomUUID();
    const isSent = parsed.data.status === "sent";

    const { data: created, error } = await supabase
      .from("emails")
      .insert({
        session_id: auth.sessionId,
        thread_id: threadId,
        status: parsed.data.status,
        direction: "npc_to_player",
        sender_name: parsed.data.sender_name,
        sender_address: parsed.data.sender_address,
        recipient_address: "",
        subject: parsed.data.subject,
        body: parsed.data.body,
        attachments: parsed.data.attachments,
        author_role: "admin",
        sent_at: isSent ? new Date().toISOString() : null,
      })
      .select("*")
      .single();

    if (error || !created) {
      return NextResponse.json(
        { error: error?.message || "Failed to save email." },
        { status: 500 }
      );
    }

    const { error: recError } = await supabase.from("email_recipients").insert({
      email_id: created.id,
      target_role: parsed.data.target_role,
      is_read_a: false,
      is_read_b: false,
      is_shared: false,
    });

    if (recError) {
      return NextResponse.json({ error: recError.message }, { status: 500 });
    }

    return NextResponse.json({ email: created }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

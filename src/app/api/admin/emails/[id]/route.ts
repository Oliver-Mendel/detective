import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

const attachmentSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  type: z.string().optional(),
});

const patchSchema = z.object({
  status: z.enum(["draft", "sent"]).optional(),
  target_role: z.enum(["player_a", "player_b", "both"]).optional(),
  sender_name: z.string().trim().min(1).max(200).optional(),
  sender_address: z.string().trim().max(200).optional(),
  subject: z.string().trim().max(300).optional(),
  body: z.string().max(20000).optional(),
  attachments: z.array(attachmentSchema).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const json = await request.json();
    const parsed = patchSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email update." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const emailUpdates: Record<string, unknown> = {};
    if (parsed.data.sender_name !== undefined) emailUpdates.sender_name = parsed.data.sender_name;
    if (parsed.data.sender_address !== undefined) emailUpdates.sender_address = parsed.data.sender_address;
    if (parsed.data.subject !== undefined) emailUpdates.subject = parsed.data.subject;
    if (parsed.data.body !== undefined) emailUpdates.body = parsed.data.body;
    if (parsed.data.attachments !== undefined) emailUpdates.attachments = parsed.data.attachments;
    if (parsed.data.status !== undefined) {
      emailUpdates.status = parsed.data.status;
      if (parsed.data.status === "sent") {
        emailUpdates.sent_at = new Date().toISOString();
      }
    }

    if (Object.keys(emailUpdates).length > 0) {
      const { error } = await supabase
        .from("emails")
        .update(emailUpdates)
        .eq("id", id)
        .eq("session_id", auth.sessionId);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    if (parsed.data.target_role !== undefined) {
      await supabase
        .from("email_recipients")
        .update({ target_role: parsed.data.target_role })
        .eq("email_id", id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("emails")
      .delete()
      .eq("id", id)
      .eq("session_id", auth.sessionId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

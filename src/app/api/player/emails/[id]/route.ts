import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isTargetVisibleToPlayer } from "@/lib/visibility";
import type { PlayerRole } from "@/lib/types";

const patchSchema = z.object({
  mark_read: z.boolean().optional(),
  share_thread: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["player_a", "player_b"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: email, error } = await supabase
      .from("emails")
      .select("id, session_id, thread_id, status, author_role, recipient:email_recipients(*)")
      .eq("id", id)
      .eq("session_id", auth.sessionId)
      .maybeSingle();

    if (error || !email || email.status !== "sent") {
      return NextResponse.json({ error: "Email not found." }, { status: 404 });
    }

    const rec = Array.isArray(email.recipient) ? email.recipient[0] : email.recipient;
    if (!rec) {
      return NextResponse.json({ error: "Recipient record missing." }, { status: 404 });
    }

    const canAccess =
      email.author_role === auth.role ||
      isTargetVisibleToPlayer(rec.target_role, rec.is_shared, auth.role as PlayerRole);
    if (!canAccess) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    if (parsed.data.mark_read) {
      const readField = auth.role === "player_a" ? { is_read_a: true } : { is_read_b: true };
      await supabase.from("email_recipients").update(readField).eq("email_id", id);
    }

    if (parsed.data.share_thread) {
      const { data: threadEmails } = await supabase
        .from("emails")
        .select("id")
        .eq("session_id", auth.sessionId)
        .eq("thread_id", email.thread_id)
        .eq("status", "sent");

      const ids = (threadEmails ?? []).map((e) => e.id);
      if (ids.length > 0) {
        await supabase
          .from("email_recipients")
          .update({ is_shared: true })
          .in("email_id", ids);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

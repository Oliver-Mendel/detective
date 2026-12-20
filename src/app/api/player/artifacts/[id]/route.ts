import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { isTargetVisibleToPlayer } from "@/lib/visibility";
import type { PlayerRole } from "@/lib/types";

const patchSchema = z.object({
  mark_unboxed: z.boolean().optional(),
  share: z.boolean().optional(),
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
    const { data: delivery, error } = await supabase
      .from("artifact_deliveries")
      .select("*, artifact:artifacts!inner(session_id)")
      .eq("id", id)
      .eq("artifact.session_id", auth.sessionId)
      .maybeSingle();

    if (error || !delivery) {
      return NextResponse.json({ error: "Artifact delivery not found." }, { status: 404 });
    }

    if (
      !isTargetVisibleToPlayer(
        delivery.target_role,
        delivery.is_shared,
        auth.role as PlayerRole
      )
    ) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const updates: Record<string, boolean> = {};
    if (parsed.data.mark_unboxed) {
      if (auth.role === "player_a") updates.is_unboxed_a = true;
      else updates.is_unboxed_b = true;
    }
    if (parsed.data.share) {
      updates.is_shared = true;
    }

    if (Object.keys(updates).length > 0) {
      await supabase.from("artifact_deliveries").update(updates).eq("id", id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update artifact.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

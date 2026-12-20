import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { filterDeliveriesForPlayer } from "@/lib/visibility";
import type { ArtifactDeliveryRecord, PlayerRole } from "@/lib/types";

export async function GET() {
  const auth = await requireRole(["player_a", "player_b"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("artifact_deliveries")
      .select(
        `
        *,
        artifact:artifacts!inner(
          id, session_id, name, description, model_url, supports_uv_light, created_at,
          hotspots(*)
        )
      `
      )
      .eq("artifact.session_id", auth.sessionId)
      .order("sent_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const normalized = (data ?? []) as ArtifactDeliveryRecord[];
    const visible = filterDeliveriesForPlayer(normalized, auth.role as PlayerRole);
    return NextResponse.json({ deliveries: visible });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load artifacts.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

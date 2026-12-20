import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

const deliverSchema = z.object({
  target_role: z.enum(["player_a", "player_b", "both"]).default("both"),
  status: z.enum(["in_transit", "delivered"]).default("delivered"),
  tracking_label: z.string().trim().max(200).default(""),
});

export async function POST(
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
    const parsed = deliverSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid delivery data." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: artifact } = await supabase
      .from("artifacts")
      .select("id")
      .eq("id", id)
      .eq("session_id", auth.sessionId)
      .maybeSingle();

    if (!artifact) {
      return NextResponse.json({ error: "Artifact not found." }, { status: 404 });
    }

    const { data, error } = await supabase
      .from("artifact_deliveries")
      .insert({
        artifact_id: id,
        target_role: parsed.data.target_role,
        status: parsed.data.status,
        tracking_label: parsed.data.tracking_label,
        sent_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Delivery failed." }, { status: 500 });
    }

    return NextResponse.json({ delivery: data }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to deliver artifact.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

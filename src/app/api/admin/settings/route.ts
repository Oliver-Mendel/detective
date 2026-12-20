import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPin, requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET() {
  const auth = await requireRole(["admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("sessions")
      .select("id, title, player_a_name, player_b_name, created_at")
      .eq("id", auth.sessionId)
      .single();

    if (error || !data) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }

    return NextResponse.json({ session: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load settings.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const settingsSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  player_a_name: z.string().trim().min(1).max(80).optional(),
  player_b_name: z.string().trim().min(1).max(80).optional(),
  pin_player_a: z.string().trim().min(3).max(32).optional(),
  pin_player_b: z.string().trim().min(3).max(32).optional(),
  pin_admin: z.string().trim().min(3).max(32).optional(),
});

export async function PATCH(request: Request) {
  const auth = await requireRole(["admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const json = await request.json();
    const parsed = settingsSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings." },
        { status: 400 }
      );
    }

    const updates: Record<string, string> = {};
    if (parsed.data.title) updates.title = parsed.data.title;
    if (parsed.data.player_a_name) updates.player_a_name = parsed.data.player_a_name;
    if (parsed.data.player_b_name) updates.player_b_name = parsed.data.player_b_name;
    if (parsed.data.pin_player_a) updates.pin_player_a_hash = hashPin(parsed.data.pin_player_a);
    if (parsed.data.pin_player_b) updates.pin_player_b_hash = hashPin(parsed.data.pin_player_b);
    if (parsed.data.pin_admin) updates.pin_admin_hash = hashPin(parsed.data.pin_admin);

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ ok: true });
    }

    const supabase = getSupabaseAdmin();
    const { error } = await supabase
      .from("sessions")
      .update(updates)
      .eq("id", auth.sessionId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save settings.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

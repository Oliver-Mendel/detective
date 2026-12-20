import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST() {
  const auth = await requireRole(["admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdmin();
    await supabase.from("emails").delete().eq("session_id", auth.sessionId);
    await supabase.from("artifacts").delete().eq("session_id", auth.sessionId);
    await supabase.from("notes").delete().eq("session_id", auth.sessionId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to reset session.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

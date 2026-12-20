import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET() {
  const auth = await requireRole(["player_a", "player_b", "admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .eq("session_id", auth.sessionId)
      .order("pinned", { ascending: false })
      .order("updated_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ notes: data ?? [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load notes.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

const createNoteSchema = z.object({
  content: z.string().trim().min(1, "Note cannot be empty").max(5000),
  pinned: z.boolean().optional(),
});

export async function POST(request: Request) {
  const auth = await requireRole(["player_a", "player_b", "admin"]);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid note." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("notes")
      .insert({
        session_id: auth.sessionId,
        author_role: auth.role,
        content: parsed.data.content,
        pinned: Boolean(parsed.data.pinned),
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "Failed to save note." }, { status: 500 });
    }

    return NextResponse.json({ note: data }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save note.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

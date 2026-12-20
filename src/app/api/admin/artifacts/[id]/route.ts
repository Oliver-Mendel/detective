import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

const hotspotSchema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number(),
  label: z.string().trim().min(1).max(200),
  clue_text: z.string().max(3000).default(""),
  requires_uv: z.boolean().default(false),
});

const patchArtifactSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  supports_uv_light: z.boolean().optional(),
  hotspots: z.array(hotspotSchema).optional(),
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
    const parsed = patchArtifactSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid artifact update." }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    const { data: existing } = await supabase
      .from("artifacts")
      .select("id")
      .eq("id", id)
      .eq("session_id", auth.sessionId)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: "Artifact not found." }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.description !== undefined) updates.description = parsed.data.description;
    if (parsed.data.supports_uv_light !== undefined) {
      updates.supports_uv_light = parsed.data.supports_uv_light;
    }

    if (Object.keys(updates).length > 0) {
      const { error } = await supabase.from("artifacts").update(updates).eq("id", id);
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    if (parsed.data.hotspots !== undefined) {
      await supabase.from("hotspots").delete().eq("artifact_id", id);
      if (parsed.data.hotspots.length > 0) {
        const rows = parsed.data.hotspots.map((h) => ({
          artifact_id: id,
          x: h.x,
          y: h.y,
          z: h.z,
          label: h.label,
          clue_text: h.clue_text,
          requires_uv: h.requires_uv,
        }));
        const { error: hErr } = await supabase.from("hotspots").insert(rows);
        if (hErr) {
          return NextResponse.json({ error: hErr.message }, { status: 500 });
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update artifact.";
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
      .from("artifacts")
      .delete()
      .eq("id", id)
      .eq("session_id", auth.sessionId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete artifact.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

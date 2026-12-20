import { hashPin, verifyPin } from "./auth";
import { getSupabaseAdmin } from "./supabase";
import type { SessionWithHashes, UserRole } from "./types";

export async function getOrCreateActiveSession(): Promise<SessionWithHashes> {
  const supabase = getSupabaseAdmin();

  const { data: existing, error: fetchError } = await supabase
    .from("sessions")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Failed to load session: ${fetchError.message}`);
  }

  if (existing) {
    return existing as SessionWithHashes;
  }

  const pinA = process.env.INIT_PIN_PLAYER_A || "1111";
  const pinB = process.env.INIT_PIN_PLAYER_B || "2222";
  const pinAdmin = process.env.INIT_PIN_ADMIN || "9999";

  const { data: created, error: insertError } = await supabase
    .from("sessions")
    .insert({
      title: "Case File",
      pin_player_a_hash: hashPin(pinA),
      pin_player_b_hash: hashPin(pinB),
      pin_admin_hash: hashPin(pinAdmin),
      player_a_name: "Player A",
      player_b_name: "Player B",
    })
    .select("*")
    .single();

  if (insertError || !created) {
    throw new Error(`Failed to initialize session: ${insertError?.message ?? "Unknown error"}`);
  }

  return created as SessionWithHashes;
}

export function resolveRoleFromPin(session: SessionWithHashes, pin: string): UserRole | null {
  if (verifyPin(pin, session.pin_admin_hash)) return "admin";
  if (verifyPin(pin, session.pin_player_a_hash)) return "player_a";
  if (verifyPin(pin, session.pin_player_b_hash)) return "player_b";
  return null;
}

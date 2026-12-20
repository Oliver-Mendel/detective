import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { AppShell } from "@/components/AppShell";

export default async function PlayerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireRole(["player_a", "player_b"]);
  if (!auth) {
    redirect("/login");
  }

  let sessionTitle = "Case File";
  let displayName = auth.role === "player_a" ? "Investigator A" : "Investigator B";

  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("sessions")
      .select("title, player_a_name, player_b_name")
      .eq("id", auth.sessionId)
      .maybeSingle();

    if (data) {
      sessionTitle = data.title;
      const rawName = auth.role === "player_a" ? data.player_a_name : data.player_b_name;
      if (rawName === "Player A") displayName = "Investigator A";
      else if (rawName === "Player B") displayName = "Investigator B";
      else displayName = rawName;
    }
  } catch {
    // Allow render even if DB temporarily unreachable
  }

  return (
    <AppShell role={auth.role} displayName={displayName} sessionTitle={sessionTitle}>
      {children}
    </AppShell>
  );
}

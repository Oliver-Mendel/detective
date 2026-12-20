import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";
import { AppShell } from "@/components/AppShell";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await requireRole(["admin"]);
  if (!auth) {
    redirect("/login");
  }

  let sessionTitle = "Case File";
  try {
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from("sessions")
      .select("title")
      .eq("id", auth.sessionId)
      .maybeSingle();
    if (data?.title) sessionTitle = data.title;
  } catch {
    // Allow render even if DB temporarily unreachable
  }

  return (
    <AppShell role="admin" displayName="Administrator" sessionTitle={sessionTitle}>
      {children}
    </AppShell>
  );
}

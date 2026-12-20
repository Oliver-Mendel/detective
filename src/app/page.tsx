import { redirect } from "next/navigation";
import { getAuthFromCookies } from "@/lib/auth";

export default async function HomePage() {
  const auth = await getAuthFromCookies();
  if (!auth) {
    redirect("/login");
  }
  if (auth.role === "admin") {
    redirect("/admin/emails");
  }
  redirect("/inbox");
}

import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase/server";
import { Sidebar } from "@/components/sidebar";

export const dynamic = "force-dynamic";
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sb = await createSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login");
  return (
    <div className="min-h-screen">
      <Sidebar email={user.email ?? ""} />
      <main className="lg:pl-60"><div className="mx-auto max-w-6xl p-4 sm:p-8">{children}</div></main>
    </div>
  );
}

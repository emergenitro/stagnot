import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { Logo } from "@/components/icons";
import { Nav } from "@/components/nav";

export default async function AppLayout({ children }) {
  const { supabase, user } = await getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("demo_mode, time_scale").eq("id", user.id).maybeSingle();

  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <Link href="/dashboard" className="brand">
            <Logo /> <span className="hide-sm">Stagnot</span>
          </Link>
          <Nav />
          <span className="spacer" />
          {profile?.demo_mode && (
            <Link href="/settings" className="badge badge-demo" style={{ textDecoration: "none" }}>
              Demo · 1 day = {Math.round(86400 / profile.time_scale)}s
            </Link>
          )}
          <form action="/api/auth/signout" method="post" className="hide-sm">
            <button className="btn btn-ghost btn-sm">Sign out</button>
          </form>
        </div>
      </header>
      <main className="page">
        <div className="wrap">{children}</div>
      </main>
    </>
  );
}

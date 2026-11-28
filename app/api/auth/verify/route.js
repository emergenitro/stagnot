import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request) {
  const { email, token } = await request.json().catch(() => ({}));
  const to = String(email || "").trim().toLowerCase();
  const code = String(token || "").replace(/\D/g, "");
  if (!to || code.length < 6) return NextResponse.json({ error: "Enter the code from the email." }, { status: 400 });

  const supabase = await createClient();
  let { error } = await supabase.auth.verifyOtp({ email: to, token: code, type: "email" });
  if (error) ({ error } = await supabase.auth.verifyOtp({ email: to, token: code, type: "magiclink" }));
  if (error) return NextResponse.json({ error: "That code is wrong or expired." }, { status: 401 });

  return NextResponse.json({ ok: true });
}

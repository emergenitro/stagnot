import { NextResponse } from "next/server";
import { createAdmin } from "@/lib/supabase/admin";
import { email } from "@/lib/notify";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request) {
  const { email: address } = await request.json().catch(() => ({}));
  const to = String(address || "").trim().toLowerCase();
  if (!EMAIL_RE.test(to)) return NextResponse.json({ error: "Enter a valid email." }, { status: 400 });

  const { data, error } = await createAdmin().auth.admin.generateLink({ type: "magiclink", email: to });
  const otp = data?.properties?.email_otp;
  if (error || !otp) {
    return NextResponse.json({ error: "Could not create a code. Try again in a minute." }, { status: 500 });
  }

  const sent = await email(
    to,
    `${otp} is your Stagnot code`,
    `Your Stagnot sign-in code is ${otp}. It expires in an hour. If you did not ask for it, ignore this email.`,
    `<div style="font-family:system-ui,sans-serif;color:#1f3038;max-width:420px">
      <p style="margin:0 0 12px">Your Stagnot sign-in code:</p>
      <p style="font-size:32px;letter-spacing:6px;font-family:ui-monospace,monospace;margin:0 0 16px"><b>${otp}</b></p>
      <p style="color:#5d6b72;margin:0">It expires in an hour. If you did not ask for it, ignore this email.</p>
    </div>`
  );
  if (!sent) return NextResponse.json({ error: "Email could not be sent. Check the Resend setup." }, { status: 502 });

  return NextResponse.json({ ok: true, length: otp.length });
}

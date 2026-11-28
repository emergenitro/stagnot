"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [len, setLen] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function post(url, body) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Something went wrong.");
    return data;
  }

  async function sendCode(e) {
    e?.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await post("/api/auth/send", { email });
      setLen(data.length || 6);
      setStep("code");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await post("/api/auth/verify", { email, token: code });
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (step === "code") {
    return (
      <form className="auth-form form-grid" onSubmit={verify} data-enter>
        <div>
          <h2>Check your email</h2>
          <p className="muted" style={{ margin: "6px 0 0" }}>
            We sent a {len}-digit code to <b style={{ color: "var(--p-ink)" }}>{email}</b>.
          </p>
        </div>
        <div className="field">
          <label htmlFor="code">Sign-in code</label>
          <input
            id="code"
            className="input code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={len}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            autoFocus
            required
          />
        </div>
        {error && <div className="msg msg-error" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" disabled={busy || code.length < len}>
          {busy ? "Checking..." : "Sign in"}
        </button>
        <p className="small muted" style={{ margin: 0 }}>
          Wrong email?{" "}
          <button type="button" className="linkish" onClick={() => { setStep("email"); setCode(""); setError(""); }}>
            Change it
          </button>{" "}
          or{" "}
          <button type="button" className="linkish" onClick={sendCode} disabled={busy}>
            send a new code
          </button>
          .
        </p>
      </form>
    );
  }

  return (
    <form className="auth-form form-grid" onSubmit={sendCode} data-enter>
      <div>
        <h2>Sign in to Stagnot</h2>
        <p className="muted" style={{ margin: "6px 0 0" }}>No password. We email you a code.</p>
      </div>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          className="input"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
          required
        />
      </div>
      {error && <div className="msg msg-error" role="alert">{error}</div>}
      <button className="btn btn-primary btn-block" disabled={busy}>
        {busy ? "Sending..." : "Email me a code"}
      </button>
      <p className="small muted" style={{ margin: 0 }}>New here? The same code creates your account.</p>
    </form>
  );
}

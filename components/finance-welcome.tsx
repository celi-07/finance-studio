"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { getSupabase } from "@/lib/ledger-cloud";
import type { CloudConfig } from "@/lib/ledger-cloud-config";
import { Brand, Field } from "./ledger-ui";
import { GoogleSignIn } from "./google-sign-in";

export function VerifyEmail({ cloud, email, onSignOut, signOutProblem }: {
  cloud: CloudConfig; email: string; onSignOut: () => Promise<void>; signOutProblem: string;
}) {
  const [sending, setSending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState("");
  const [cooldown, setCooldown] = useState(false);
  const requested = useRef(false);
  const sendCode = useCallback(async () => {
    setSending(true); setProblem("");
    try {
      const { error } = await getSupabase(cloud).auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
      if (error) throw error;
      setSent(true);
      setCooldown(true);
    } catch {
      setProblem("Couldn’t send a code. Wait a minute, then try again.");
    } finally { setSending(false); }
  }, [cloud, email]);
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    void sendCode();
  }, [sendCode]);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(false), 60_000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking || sending) return;
    const token = String(new FormData(event.currentTarget).get("code") ?? "").trim();
    setChecking(true); setProblem("");
    try {
      const { error } = await getSupabase(cloud).auth.verifyOtp({ email, token, type: "email" });
      if (error) throw error;
    } catch {
      setProblem("This code is incorrect or expired. Check the code or request another.");
    } finally { setChecking(false); }
  }
  return <main className="auth-screen"><section className="panel auth-panel">
    <Brand/><h1>Verify your email</h1>
    <p>Enter the sign-in code for <strong>{email}</strong> to open your records. Check your spam or junk folder if you can’t find the email.</p>
    <form onSubmit={verify}>
      <Field label="Verification code"><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} required/></Field>
      {(problem || signOutProblem) && <p className="form-message error" role="alert">{problem || signOutProblem}</p>}
      {sending && <p className="muted" role="status">Sending your code…</p>}
      <button className="button primary" disabled={sending || checking}>{checking ? "Verifying…" : "Verify and sign in"}</button>
    </form>
    <div className="button-line">
      <button type="button" className="button quiet" disabled={sending || checking || cooldown} onClick={() => void sendCode()}>{sent ? "Resend code" : "Send code"}</button>
      <button type="button" className="button quiet" disabled={checking} onClick={() => void onSignOut()}>Sign out</button>
    </div>
  </section></main>;
}

export function ProviderSignIn({ cloud, aboveEmailSubmit, disabled, onBusyChange }: {
  cloud: CloudConfig; aboveEmailSubmit?: boolean; disabled: boolean; onBusyChange: (busy: boolean) => void;
}) {
  const [openingApple, setOpeningApple] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [problem, setProblem] = useState("");
  const setGoogleBusy = useCallback((busy: boolean) => {
    setGooglePending(busy);
    onBusyChange(busy);
  }, [onBusyChange]);
  async function connectApple() {
    if (disabled || openingApple || googlePending) return;
    setOpeningApple(true);
    onBusyChange(true);
    setProblem("");
    try {
      const { error } = await getSupabase(cloud).auth.signInWithOAuth({ provider: "apple", options: { redirectTo: window.location.origin + "/" } });
      if (error) throw error;
    } catch {
      setProblem("Couldn’t start sign-in. Try again in a moment.");
      setOpeningApple(false);
      onBusyChange(false);
    }
  }
  const apple = cloud.authMode !== "google" && <button className="apple-provider" type="button" aria-label="Sign in with Apple" onClick={() => void connectApple()} disabled={disabled || openingApple || googlePending}><img src="/apple-sign-in.png" alt=""/></button>;
  return <div className="provider-sign-in">
    {aboveEmailSubmit && apple}
    <GoogleSignIn cloud={cloud} disabled={disabled || openingApple} onBusyChange={setGoogleBusy}/>
    {!aboveEmailSubmit && apple}
    {openingApple && <p role="status">Opening Apple…</p>}
    {problem && <p role="alert" className="form-message error">{problem}</p>}
  </div>;
}

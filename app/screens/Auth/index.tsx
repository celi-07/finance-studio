"use client";

import { type FormEvent, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/Brand";
import { Field } from "@/components/Field";
import { getSupabase } from "@/lib/ledger-cloud";
import type { CloudConfig } from "@/lib/ledger-cloud-config";
import { authMessage, type AuthMode } from "./authMessage";
import { ProviderSignIn } from "./ProviderSignIn";

export function AuthScreen({
  cloud,
  recovery,
  onRecovered,
  onBack,
  returnError,
}: {
  cloud: CloudConfig;
  recovery: boolean;
  onRecovered: () => Promise<void>;
  onBack: () => void;
  returnError: boolean;
}) {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [working, setWorking] = useState(false);
  const [providerBusy, setProviderBusy] = useState(false);
  const busy = working || providerBusy;
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const current = recovery ? "recover" : mode;

  const title = {
    "sign-in": "Sign in to Finance Studio",
    "sign-up": "Create an account",
    reset: "Reset your password",
    recover: "Set a new password",
  }[current];

  const label = {
    "sign-in": "Sign in",
    "sign-up": "Create account",
    reset: "Send reset link",
    recover: "Update password",
  }[current];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) {
      return;
    }
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const origin = window.location.origin + "/";
    setError("");
    setMessage("");
    setWorking(true);
    try {
      const auth = getSupabase(cloud).auth;
      if (current === "recover") {
        const { error: issue } = await auth.updateUser({ password });
        if (issue) {
          throw issue;
        }
        await onRecovered();
      } else if (current === "reset") {
        const { error: issue } = await auth.resetPasswordForEmail(email, {
          redirectTo: origin + "?recover=1",
        });

        if (issue) {
          throw issue;
        }
        setMessage(
          "If this email has an account, a reset link will arrive shortly. Open it in this browser.",
        );
      } else if (current === "sign-up") {
        const { data, error: issue } = await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: origin },
        });

        if (issue) {
          throw issue;
        }
        if (!data.session) {
          setMessage(
            "Check your email and open the confirmation link in this browser. The email may be in your spam or junk folder.",
          );
        }
      } else {
        const { error: issue } = await auth.signInWithPassword({ email, password });
        if (issue) {
          throw issue;
        }
      }
    } catch (reason) {
      setError(authMessage(reason, current));
    } finally {
      setWorking(false);
    }
  }

  function switchTo(next: AuthMode) {
    setMode(next);
    setMessage("");
    setError("");
  }

  return (
    <main className="auth-screen">
      <section className="panel auth-panel">
        <div className="auth-top">
          {current !== "recover" && (
            <button
              type="button"
              className="icon-button"
              aria-label={current === "sign-in" ? "Back to home" : "Back to sign in"}
              disabled={busy}
              onClick={current === "sign-in" ? onBack : () => switchTo("sign-in")}
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </button>
          )}
          <Brand />
        </div>
        <h1>{title}</h1>
        <p>
          {cloud.authMode === "oauth"
            ? "Use your Google or Apple account to get started."
            : current === "sign-up"
              ? "Use your email to create an account."
              : "Manage your finances in one place."}
        </p>
        {returnError && (
          <p className="form-message error" role="alert">
            Sign-in was interrupted. Choose a sign-in method to try again.
          </p>
        )}
        {cloud.authMode === "oauth" && current === "sign-in" && (
          <ProviderSignIn cloud={cloud} disabled={working} onBusyChange={setProviderBusy} />
        )}
        {cloud.authMode !== "oauth" && (
          <form onSubmit={submit}>
            {current !== "recover" && (
              <Field label="Email">
                <input
                  required
                  name="email"
                  type="email"
                  autoComplete={current === "reset" ? "email" : "username"}
                />
              </Field>
            )}
            {current !== "reset" && (
              <Field label={current === "recover" ? "New password" : "Password"}>
                <input
                  required
                  name="password"
                  type="password"
                  minLength={current === "sign-in" ? undefined : 8}
                  autoComplete={current === "sign-in" ? "current-password" : "new-password"}
                />
              </Field>
            )}
            {error && (
              <p className="form-message error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="form-message success" role="status">
                {message}
              </p>
            )}
            {cloud.authMode && current === "sign-in" && (
              <ProviderSignIn
                cloud={cloud}
                aboveEmailSubmit
                disabled={working}
                onBusyChange={setProviderBusy}
              />
            )}
            <button className="button primary" disabled={busy}>
              {working ? "Working…" : label}
            </button>
          </form>
        )}
        {cloud.authMode !== "oauth" && current === "sign-in" && (
          <div className="auth-links">
            <button className="button quiet" disabled={busy} onClick={() => switchTo("reset")}>
              Forgot password?
            </button>
            <button className="button quiet" disabled={busy} onClick={() => switchTo("sign-up")}>
              Create account
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

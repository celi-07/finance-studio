"use client";

import { useCallback, useState } from "react";
import { getSupabase } from "@/lib/ledger-cloud";
import type { CloudConfig } from "@/lib/ledger-cloud-config";
import { GoogleSignIn } from "./GoogleSignIn";

export function ProviderSignIn({
  cloud,
  aboveEmailSubmit,
  disabled,
  onBusyChange,
}: {
  cloud: CloudConfig;
  aboveEmailSubmit?: boolean;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const [openingApple, setOpeningApple] = useState(false);
  const [googlePending, setGooglePending] = useState(false);
  const [problem, setProblem] = useState("");

  const setGoogleBusy = useCallback(
    (busy: boolean) => {
      setGooglePending(busy);
      onBusyChange(busy);
    },
    [onBusyChange],
  );

  async function connectApple() {
    if (disabled || openingApple || googlePending) {
      return;
    }
    setOpeningApple(true);
    onBusyChange(true);
    setProblem("");
    try {
      const { error } = await getSupabase(cloud).auth.signInWithOAuth({
        provider: "apple",
        options: { redirectTo: window.location.origin + "/" },
      });

      if (error) {
        throw error;
      }
    } catch {
      setProblem("Couldn’t start sign-in. Try again in a moment.");
      setOpeningApple(false);
      onBusyChange(false);
    }
  }

  const apple = cloud.authMode !== "google" && (
    <button
      className="apple-provider"
      type="button"
      aria-label="Sign in with Apple"
      onClick={() => void connectApple()}
      disabled={disabled || openingApple || googlePending}
    >
      <img src="/apple-sign-in.png" alt="" />
    </button>
  );

  return (
    <div className="provider-sign-in">
      {aboveEmailSubmit && apple}
      <GoogleSignIn
        cloud={cloud}
        disabled={disabled || openingApple}
        onBusyChange={setGoogleBusy}
      />
      {!aboveEmailSubmit && apple}
      {openingApple && <p role="status">Opening Apple…</p>}
      {problem && (
        <p role="alert" className="form-message error">
          {problem}
        </p>
      )}
    </div>
  );
}

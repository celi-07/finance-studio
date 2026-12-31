"use client";

import { LogOut } from "lucide-react";

export function SignedInAccount({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  return (
    <div className="session-account" role="group" aria-label="Signed-in account">
      <span className="session-avatar" aria-hidden="true">
        {email.trim().slice(0, 1).toUpperCase() || "U"}
      </span>
      <span className="session-identity">
        <small>Signed in</small>
        <strong title={email}>{email || "Your account"}</strong>
      </span>
      <button type="button" className="button quiet session-signout" onClick={onSignOut}>
        <LogOut size={16} aria-hidden="true" />
        Sign out
      </button>
    </div>
  );
}

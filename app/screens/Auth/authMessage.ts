import { isAuthError } from "@supabase/supabase-js";

export type AuthMode = "sign-in" | "sign-up" | "reset" | "recover";

export function authMessage(error: unknown, mode: AuthMode) {
  const code = isAuthError(error) ? error.code : undefined;
  if (code === "invalid_credentials") {
    return "Check your email and password and try again.";
  }
  if (code === "email_not_confirmed") {
    return "Open the confirmation link in your email before signing in. Check your spam or junk folder if you can’t find it.";
  }
  if (code === "weak_password") {
    return "Choose a stronger password and try again.";
  }
  if (code === "same_password") {
    return "Choose a password you haven’t used for this account.";
  }
  if (code?.endsWith("rate_limit")) {
    return "Too many attempts. Wait a moment and try again.";
  }
  return {
    "sign-in": "Couldn’t sign in. Try again in a moment.",
    "sign-up": "Couldn’t create your account. Try again in a moment.",
    reset: "Couldn’t send the reset link. Try again in a moment.",
    recover: "Couldn’t update your password. Try requesting a new reset link.",
  }[mode];
}

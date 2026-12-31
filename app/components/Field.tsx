"use client";

import type { ReactNode } from "react";

export function Field({
  label,
  children,
  error,
  full,
  hint,
}: {
  label: string;
  children: ReactNode;
  error?: string;
  full?: boolean;
  hint?: string;
}) {
  return (
    <label className={"field" + (full ? " full" : "")}>
      <span>{label}</span>
      {children}
      {error ? <small className="field-error">{error}</small> : hint && <small>{hint}</small>}
    </label>
  );
}

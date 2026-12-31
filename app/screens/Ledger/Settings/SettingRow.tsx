"use client";

import type { ReactNode } from "react";
import { Pencil } from "lucide-react";

export function SettingRow({
  label,
  detail,
  glyph,
  onEdit,
  children,
}: {
  label: string;
  detail: string;
  glyph?: ReactNode;
  onEdit: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="setting-row">
      {glyph}
      <div>
        <strong>{label}</strong>
        <small>{detail}</small>
      </div>
      {children}
      <button className="icon-button" aria-label={"Edit " + label} onClick={onEdit}>
        <Pencil size={17} />
      </button>
    </div>
  );
}

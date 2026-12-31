"use client";

import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function Empty({
  title,
  description,
  action,
  icon: Icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="empty">
      {Icon ? (
        <span className="glyph">
          <Icon size={22} />
        </span>
      ) : (
        <span className="empty-coins" aria-hidden="true">
          <i />
          <i />
          <i>Rp</i>
        </span>
      )}
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

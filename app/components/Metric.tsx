"use client";

import type { LucideIcon } from "lucide-react";

export function Metric({
  title,
  value,
  hint,
  tone,
  icon: Icon,
  period,
}: {
  title: string;
  value: string | number;
  hint: string;
  tone: string;
  icon: LucideIcon;
  period: string;
}) {
  return (
    <section className="metric" data-tone={tone}>
      <div>
        <span className="glyph" data-tone={tone} aria-hidden="true">
          <Icon size={19} />
        </span>
        <h2>{title}</h2>
      </div>
      <strong key={period}>{value}</strong>
      <p>{hint}</p>
    </section>
  );
}

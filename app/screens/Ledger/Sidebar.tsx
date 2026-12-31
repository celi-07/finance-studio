"use client";

import type { CSSProperties } from "react";
import { Brand } from "@/components/Brand";
import { type Route, routes } from "./routes";

export function Sidebar({ route, navigate }: { route: Route; navigate: (next: Route) => void }) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <Brand />
      </div>
      <nav
        className="nav"
        aria-label="Finance Studio"
        style={
          {
            "--selection": Object.keys(routes).indexOf(route),
            "--nav-count": Object.keys(routes).length,
          } as CSSProperties
        }
      >
        <span className="nav-lens" aria-hidden="true" />
        {Object.entries(routes).map(([key, { label, icon: Icon }]) => (
          <a
            key={key}
            href={"#" + key}
            aria-current={route === key ? "page" : undefined}
            onClick={event => {
              if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                event.preventDefault();
                navigate(key as Route);
              }
            }}
          >
            <Icon size={19} aria-hidden="true" />
            <span className="nav-label">{label}</span>
            <span className="nav-short">{label}</span>
          </a>
        ))}
      </nav>
    </aside>
  );
}

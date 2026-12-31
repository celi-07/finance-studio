"use client";

import type { WorkspacePreview } from "@/lib/ai-workspace";

export function ChangeCard({
  change,
  locked,
  saving,
  onApprove,
  onDiscard,
}: {
  change: WorkspacePreview;
  locked: boolean;
  saving: boolean;
  onApprove: () => void;
  onDiscard: () => void;
}) {
  return (
    <div className="assistant-change">
      <strong>{change.title}</strong>
      <p>{change.detail}</p>
      <div className="button-line">
        <button
          type="button"
          className={"button " + (change.remove ? "danger" : "primary")}
          disabled={locked}
          onClick={onApprove}
        >
          {saving ? "Saving…" : change.remove ? "Confirm undo" : "Confirm change"}
        </button>
        <button type="button" className="button quiet" disabled={locked} onClick={onDiscard}>
          Discard change
        </button>
      </div>
    </div>
  );
}

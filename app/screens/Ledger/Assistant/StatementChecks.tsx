"use client";

import type { statementChecks } from "@/lib/ai-finance";

export function StatementChecks({
  checks,
  needsAcknowledgement,
  acknowledged,
  locked,
  onAcknowledge,
}: {
  checks: ReturnType<typeof statementChecks>;
  needsAcknowledgement: boolean;
  acknowledged: boolean;
  locked: boolean;
  onAcknowledge: (acknowledged: boolean) => void;
}) {
  return (
    <div className="assistant-reconciliation">
      <h3>Statement checks</h3>
      {checks.map(check => (
        <p key={check.label} className={check.ok ? "" : "form-message error"}>
          <strong>
            {check.ok ? "✓" : "!"} {check.label}
          </strong>
          <br />
          {check.detail}
        </p>
      ))}
      {needsAcknowledgement && (
        <label>
          <input
            type="checkbox"
            checked={acknowledged}
            disabled={locked}
            onChange={e => onAcknowledge(e.target.checked)}
          />{" "}
          I checked these differences against the statement and want to save the selected entries.
        </label>
      )}
    </div>
  );
}

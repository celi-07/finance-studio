"use client";

import type { ReportEvidence } from "@/lib/ai-contract";

const evidenceLabel = (key: string) =>
  ({
    gross: "Gross expenses",
    spending: "Personal spending",
    cash: "Cash balance",
    invested: "Investment value",
    collected: "Reimbursements received",
    contribution: "Investment contributions",
    withdrawal: "Investment withdrawals",
    receivable: "Outstanding reimbursements",
  })[key] ?? key.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ");

const visibleKey = (key: string) =>
  key !== "id" &&
  !key.endsWith("_id") &&
  !key.endsWith("_minor") &&
  key !== "minor" &&
  key !== "custom_values";

function evidenceText(value: unknown): string | null {
  if (value === null || value === undefined) {
    return "—";
  }
  if (typeof value === "string") {
    return value || "—";
  }
  if (typeof value === "number") {
    return value.toLocaleString();
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (typeof value === "object" && "formatted" in value && typeof value.formatted === "string") {
    return value.formatted;
  }
  return null;
}

function EvidenceValue({ value, depth = 0 }: { value: unknown; depth?: number }) {
  const text = evidenceText(value);
  if (text !== null) {
    return <span>{text}</span>;
  }
  if (depth > 6) {
    return <span>See the saved records for more details.</span>;
  }
  if (Array.isArray(value)) {
    if (!value.length) {
      return <span>None recorded</span>;
    }

    const rows = value.filter(
      (row): row is Record<string, unknown> =>
        !!row && typeof row === "object" && !Array.isArray(row),
    );

    const keys = [...new Set(rows.flatMap(row => Object.keys(row)))].filter(visibleKey);
    if (
      rows.length === value.length &&
      keys.length &&
      rows.every(row => keys.every(key => evidenceText(row[key]) !== null))
    ) {
      return (
        <div className="assistant-evidence-table">
          <table>
            <thead>
              <tr>
                {keys.map(key => (
                  <th key={key}>{evidenceLabel(key)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {keys.map(key => (
                    <td key={key}>{evidenceText(row[key])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    return (
      <div className="assistant-evidence-list">
        {value.map((item, i) => (
          <EvidenceValue key={i} value={item} depth={depth + 1} />
        ))}
      </div>
    );
  }
  if (value && typeof value === "object") {
    return (
      <dl className="assistant-evidence-values">
        {Object.entries(value)
          .filter(([key]) => visibleKey(key))
          .map(([key, item]) => (
            <div key={key}>
              <dt>{evidenceLabel(key)}</dt>
              <dd>
                <EvidenceValue value={item} depth={depth + 1} />
              </dd>
            </div>
          ))}
      </dl>
    );
  }
  return null;
}

export function Evidence({ evidence }: { evidence: ReportEvidence[] }) {
  return (
    <div className="assistant-evidence">
      {evidence.map(item => (
        <details key={item.id}>
          <summary>
            [{item.id}] {item.title}
          </summary>
          <p>Calculated from the original fixed fictional sample ledger.</p>
          <EvidenceValue value={item.data} />
        </details>
      ))}
    </div>
  );
}

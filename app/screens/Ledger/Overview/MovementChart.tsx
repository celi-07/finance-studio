"use client";

import { type CSSProperties, useState } from "react";
import { SectionHeading } from "@/components/SectionHeading";
import { type Currency, periodReport, shiftMonth, today, type Workspace } from "@/lib/ledger";
import { BarComparison } from "./BarComparison";

export function MovementChart({
  workspace,
  period,
  currency,
}: {
  workspace: Workspace;
  period: string;
  currency: Currency;
}) {
  const [range, setRange] = useState(3);
  const yearBuckets = period === "all";
  const monthlyView = period.length === 7;

  const periods = yearBuckets
    ? [
        ...new Set([
          today().slice(0, 4),
          ...workspace.transactions.map(row => row.occurred_on.slice(0, 4)),
          ...workspace.reimbursement_receipts.map(row => row.received_on.slice(0, 4)),
        ]),
      ]
        .sort()
        .slice(-6)
    : monthlyView
      ? Array.from({ length: range }, (_, index) => shiftMonth(period, index - range + 1))
      : Array.from({ length: 12 }, (_, index) => shiftMonth(period + "-01", index));

  const series = periods.map(bucket => ({
    period: bucket,
    ...periodReport(workspace, bucket, currency),
  }));

  return (
    <section className="flow-panel">
      <SectionHeading
        title="Cash movement"
        subtitle={yearBuckets ? "Up to six most recent years" : undefined}
        action={
          monthlyView && (
            <div
              className="range-switch segmented"
              style={{ "--selection": range === 3 ? 0 : 1 } as CSSProperties}
              role="group"
              aria-label="Cash movement range"
            >
              {[3, 6].map(count => (
                <button
                  type="button"
                  key={count}
                  aria-label={count + " months"}
                  aria-pressed={range === count}
                  onClick={() => setRange(count)}
                >
                  {count}M
                </button>
              ))}
            </div>
          )
        }
      />
      <BarComparison
        series={series.map(row => ({ period: row.period, first: row.cashIn, second: row.cashOut }))}
        currency={currency}
        labels={["Inflow", "Outflow"]}
        selected={monthlyView ? period : undefined}
        yearBuckets={yearBuckets}
      />
    </section>
  );
}

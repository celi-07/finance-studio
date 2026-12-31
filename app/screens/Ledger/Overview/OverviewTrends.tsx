"use client";

import type { ReactNode } from "react";
import { SectionHeading } from "@/components/SectionHeading";
import {
  type Currency,
  majorAmount,
  money,
  monthLabel,
  overviewHistory,
  periodLabel,
  type Workspace,
} from "@/lib/ledger";
import { BarComparison } from "./BarComparison";

export function OverviewTrends({
  workspace,
  period,
  currency,
  currencyPicker,
}: {
  workspace: Workspace;
  period: string;
  currency: Currency;
  currencyPicker?: ReactNode;
}) {
  const series = overviewHistory(workspace, period, currency);
  const current = series.at(-1);
  const format = (amount: number) => money(amount, currency);
  const axis = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
  const low = Math.min(0, ...series.map(row => row.wealth));
  const high = Math.max(0, ...series.map(row => row.wealth));
  const spread = Math.max(high - low, 100);
  const unit = 10 ** Math.floor(Math.log10(spread / 4));
  const step = Math.ceil(spread / 4 / unit) * unit;
  const bottom = Math.floor(low / step) * step;
  const top = Math.max(bottom + step, Math.ceil(high / step) * step);

  const ticks = Array.from(
    { length: Math.round((top - bottom) / step) + 1 },
    (_, index) => top - index * step,
  );

  const points = series.map((row, index) => ({
    x: ((index + 0.5) / series.length) * 480,
    y: 5 + ((top - row.wealth) / (top - bottom)) * 146,
  }));

  return (
    <section className="overview-trends" aria-label="Monthly trends">
      {currencyPicker && (
        <header className="overview-trend-toolbar">
          <div>
            <h2>Charts</h2>
            <p>Net wealth, income and expenses</p>
          </div>
          <div className="overview-trend-currency">
            <span>Chart currency</span>
            {currencyPicker}
          </div>
        </header>
      )}
      <div className="overview-trend-grid">
        <section className="panel trend-card" data-tone="blue">
          <SectionHeading
            title="Net wealth"
            subtitle={"Cash + investments + owed to you · " + currency}
          />
          {current && (
            <div className="trend-value">
              <strong>{format(current.wealth)}</strong>
              <span>{periodLabel(current.month)}</span>
            </div>
          )}
          <div
            className="chart wealth-chart"
            role="img"
            aria-label={series
              .map(row => periodLabel(row.month) + " " + format(row.wealth))
              .join(". ")}
          >
            <div className="chart-ticks" aria-hidden="true">
              {ticks.map(tick => (
                <span key={tick}>{axis.format(majorAmount(tick, currency))}</span>
              ))}
            </div>
            <div className="chart-body" aria-hidden="true">
              <div className="chart-lines">
                {ticks.map(tick => (
                  <i key={tick} />
                ))}
              </div>
              <svg className="wealth-plot" viewBox="0 0 480 156" preserveAspectRatio="none">
                <polyline
                  points={points.map(point => point.x + "," + point.y).join(" ")}
                  vectorEffect="non-scaling-stroke"
                />
                {points.map(point => (
                  <circle
                    key={point.x}
                    cx={point.x}
                    cy={point.y}
                    r="3"
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
              <div
                className={"chart-groups" + (series.length > 6 ? " chart-dense" : "")}
                style={{ gridTemplateColumns: "repeat(" + series.length + ", minmax(0, 1fr))" }}
              >
                {series.map(row => (
                  <div className="chart-group" key={row.month}>
                    <span>{monthLabel(row.month).slice(0, 3)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <details className="chart-details">
            <summary>Monthly balances</summary>
            <dl>
              {series.toReversed().map(row => (
                <div key={row.month}>
                  <dt>{periodLabel(row.month)}</dt>
                  <dd>{format(row.wealth)}</dd>
                </div>
              ))}
            </dl>
          </details>
        </section>
        <section className="panel trend-card" data-tone="mint">
          <SectionHeading
            title="Monthly income and expenses"
            subtitle="Expenses before reimbursements"
          />
          <BarComparison
            series={series.map(row => ({
              period: row.month,
              first: row.income,
              second: row.expenses,
            }))}
            currency={currency}
            labels={["Income", "Expenses"]}
          />
        </section>
      </div>
    </section>
  );
}

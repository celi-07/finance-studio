"use client";

import type { CSSProperties } from "react";
import { type Currency, majorAmount, money, monthLabel, periodLabel } from "@/lib/ledger";

export function BarComparison({
  series,
  currency,
  labels,
  selected,
  yearBuckets,
}: {
  series: { period: string; first: number; second: number }[];
  currency: Currency;
  labels: [string, string];
  selected?: string;
  yearBuckets?: boolean;
}) {
  const format = (amount: number) => money(amount, currency);
  const max = Math.max(...series.map(item => Math.max(item.first, item.second)), 100);
  const exponent = 10 ** Math.floor(Math.log10(max));
  const scale = (Math.ceil((max / exponent) * 2) * exponent) / 2;
  const axis = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
  return (
    <>
      <div className="chart-legend">
        <span>
          <i className="income-key" /> {labels[0]}
        </span>
        <span>
          <i className="expense-key" /> {labels[1]}
        </span>
        <span className="chart-unit">{currency}</span>
      </div>
      <div
        className={"chart" + (series.length > 6 ? " chart-dense" : "")}
        role="img"
        aria-label={series
          .map(
            row =>
              periodLabel(row.period) +
              " " +
              labels[0] +
              " " +
              format(row.first) +
              ", " +
              labels[1] +
              " " +
              format(row.second),
          )
          .join(". ")}
      >
        <div className="chart-ticks" aria-hidden="true">
          {[1, 0.75, 0.5, 0.25, 0].map(ratio => (
            <span key={ratio}>{axis.format(majorAmount(scale * ratio, currency))}</span>
          ))}
        </div>
        <div className="chart-body" aria-hidden="true">
          <div className="chart-lines">
            <i />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div
            className="chart-groups"
            style={{ gridTemplateColumns: "repeat(" + series.length + ", minmax(0, 1fr))" }}
          >
            {series.map((row, index) => (
              <div
                key={row.period}
                style={{ "--step": index } as CSSProperties}
                className={"chart-group" + (!selected || row.period === selected ? " current" : "")}
              >
                <div className="chart-bars">
                  <div className="chart-tip">
                    <strong>{periodLabel(row.period)}</strong>
                    <span>
                      {labels[0]} {format(row.first)}
                    </span>
                    <span>
                      {labels[1]} {format(row.second)}
                    </span>
                  </div>
                  <i
                    className="income-key"
                    hidden={!row.first}
                    style={{ height: (row.first / scale) * 100 + "%" }}
                  />
                  <i
                    className="expense-key"
                    hidden={!row.second}
                    style={{ height: (row.second / scale) * 100 + "%" }}
                  />
                </div>
                <span>{yearBuckets ? row.period : monthLabel(row.period).slice(0, 3)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <details className="chart-details">
        <summary>{yearBuckets ? "Yearly totals" : "Monthly totals"}</summary>
        <dl>
          {series.toReversed().map(row => (
            <div key={row.period}>
              <dt>{periodLabel(row.period)}</dt>
              <dd>
                {labels[0]} {format(row.first)}
                <br />
                {labels[1]} {format(row.second)}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}

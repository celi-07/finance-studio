"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Picker } from "@/components/Picker";
import { SectionHeading } from "@/components/SectionHeading";
import {
  accountCurrency,
  type Currency,
  money,
  periodLabel,
  periodReport,
  type Workspace,
  workspaceForBook,
} from "@/lib/ledger";
import { AccountBalances } from "./AccountBalances";
import { OverviewTrends } from "./OverviewTrends";

export function CombinedOverview({
  workspace,
  period,
  currencies,
  allSheets,
  onOpenSheet,
}: {
  workspace: Workspace;
  period: string;
  currencies: Currency[];
  allSheets: boolean;
  onOpenSheet: (id: string) => void;
}) {
  const sheets = [{ id: "", name: "Personal" }, ...workspace.finance_books];
  const [preferredChartCurrency, setPreferredChartCurrency] = useState<Currency | undefined>();

  const chartCurrency =
    preferredChartCurrency && currencies.includes(preferredChartCurrency)
      ? preferredChartCurrency
      : currencies[0];

  return (
    <div className="combined-overview">
      <SectionHeading
        title={allSheets ? "All sheets at a glance" : "Balances by currency"}
        subtitle={`${periodLabel(period)} · Each currency has its own totals`}
      />
      <div className="combined-grid">
        {currencies.map(currency => {
          const report = periodReport(workspace, period, currency);
          return (
            <section className="panel combined-card" key={currency}>
              <h2>{currency}</h2>
              <p>Cash balance</p>
              <strong>{money(report.cash, currency)}</strong>
              <dl className="compact-details">
                {(
                  [
                    ["Income", report.income],
                    ["Spending", report.spending],
                    ["Owed to you", report.receivable],
                    ["Investments", report.invested],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{money(value, currency)}</dd>
                  </div>
                ))}
              </dl>
              <div className="combined-accounts">
                <h3>Cash by account</h3>
                <AccountBalances
                  accounts={report.accounts.filter(row => row.account.kind !== "investment")}
                  currency={currency}
                  sheetName={
                    allSheets
                      ? id => sheets.find(sheet => sheet.id === (id ?? ""))?.name
                      : undefined
                  }
                />
              </div>
            </section>
          );
        })}
      </div>
      {chartCurrency && (
        <OverviewTrends
          workspace={workspace}
          period={period}
          currency={chartCurrency}
          currencyPicker={
            currencies.length > 1 && (
              <Picker
                label="Chart currency"
                value={chartCurrency}
                options={currencies.map(code => ({ value: code, label: code }))}
                onValueChange={value =>
                  setPreferredChartCurrency(currencies.find(code => code === value))
                }
              />
            )
          }
        />
      )}
      {allSheets && (
        <section className="panel combined-sheets">
          <SectionHeading
            title="Finance sheets"
            subtitle="Open a sheet to see its detailed reports and entries"
          />
          {sheets.map(sheet => {
            const scope = workspaceForBook(workspace, sheet.id);

            const codes = currencies.filter(currency =>
              scope.accounts.some(account => accountCurrency(account) === currency),
            );

            return (
              <button
                type="button"
                className="combined-sheet-row"
                key={sheet.id}
                onClick={() => onOpenSheet(sheet.id)}
              >
                <strong>{sheet.name}</strong>
                <span>
                  {codes.length
                    ? codes
                        .map(code => money(periodReport(scope, period, code).cash, code))
                        .join(" · ")
                    : "No balances for this view"}
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            );
          })}
        </section>
      )}
    </div>
  );
}

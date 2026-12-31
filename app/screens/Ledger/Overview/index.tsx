"use client";

import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BanknoteArrowDown,
  ChartPie,
  HandCoins,
  Plus,
  ShoppingBag,
} from "lucide-react";
import { palette } from "@/components/accountStyles";
import { ActivityRow } from "@/components/ActivityRow";
import { Empty } from "@/components/Empty";
import { lean } from "@/components/lean";
import { SectionHeading } from "@/components/SectionHeading";
import {
  activity,
  type Activity,
  type Currency,
  money,
  periodLabel,
  periodReport,
  shiftMonth,
  type Workspace,
} from "@/lib/ledger";
import { AccountBalances } from "./AccountBalances";
import { MovementChart } from "./MovementChart";
import { OverviewTrends } from "./OverviewTrends";

export function Overview({
  workspace,
  period,
  currency,
  onBrowse,
  onOpen,
  onAdd,
}: {
  workspace: Workspace;
  period: string;
  currency: Currency;
  onBrowse: () => void;
  onOpen: (row: Activity) => void;
  onAdd: () => void;
}) {
  const format = (amount: number) => money(amount, currency);
  const report = periodReport(workspace, period, currency);
  const recent = activity(workspace, period, currency).slice(0, 5);

  const priorPeriod =
    period === "all"
      ? null
      : period.length === 4
        ? String(Number(period) - 1)
        : shiftMonth(period, -1);

  const prior = priorPeriod ? periodReport(workspace, priorPeriod, currency) : null;
  const change = report.netCashFlow - (prior?.netCashFlow ?? 0);

  const metrics = [
    {
      name: "Income",
      amount: report.income,
      hint: "Income earned this period",
      icon: BanknoteArrowDown,
      tone: "mint",
    },
    {
      name: "Personal spending",
      amount: report.spending,
      hint: format(report.gross) + " paid before claims",
      icon: ShoppingBag,
      tone: "coral",
    },
    {
      name: "Owed to you",
      amount: report.receivable,
      hint: report.claims.filter(claim => claim.remaining).length + " open claims at period end",
      icon: HandCoins,
      tone: "amber",
    },
  ];

  return (
    <>
      <div className="overview-grid">
        <section className="panel cash-report" aria-label="Cash balance and movement" {...lean}>
          <div className="balance-header">
            <div className="balance-main">
              <span className="balance-label">Cash balance</span>
              <strong key={period + report.cash}>{format(report.cash)}</strong>
              <p>
                {period === "all"
                  ? "Across recorded history"
                  : "At the end of " + periodLabel(period)}
              </p>
            </div>
            <div
              className="balance-delta"
              data-tone={
                report.netCashFlow > 0 ? "mint" : report.netCashFlow < 0 ? "coral" : "blue"
              }
            >
              <span>Net cash flow</span>
              <strong key={period + report.netCashFlow}>
                {report.netCashFlow > 0 ? "+" : report.netCashFlow < 0 ? "−" : ""}
                {format(Math.abs(report.netCashFlow))}
              </strong>
              {!!(prior?.cashIn || prior?.cashOut) && (
                <small>
                  {change > 0 ? (
                    <ArrowUpRight size={14} />
                  ) : change < 0 ? (
                    <ArrowDownLeft size={14} />
                  ) : null}
                  {change
                    ? format(Math.abs(change)) +
                      (change > 0 ? " higher" : " lower") +
                      " than prior period"
                    : "Same as prior period"}
                </small>
              )}
            </div>
          </div>
          <MovementChart workspace={workspace} period={period} currency={currency} />
        </section>
        <div className="overview-side">
          <section className="panel month-summary">
            <SectionHeading title="Period summary" />
            <dl>
              {metrics.map(({ name, amount, hint, icon: Icon, tone }) => (
                <div className="summary-row" data-tone={tone} key={name}>
                  <dt>
                    <span className="glyph" data-tone={tone} aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <span>
                      {name}
                      <small>{hint}</small>
                    </span>
                  </dt>
                  <dd key={period}>{format(amount)}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="panel spending-panel">
            <SectionHeading title="Spending breakdown" subtitle="Excludes amounts owed to you" />
            {report.categories.length ? (
              <ul className="category-bars">
                {report.categories.map((row, index) => (
                  <li key={row.id ?? "uncategorized"}>
                    <div>
                      <span>
                        <i
                          className={
                            "category-dot " +
                            (workspace.categories.find(category => category.id === row.id)?.color ??
                              palette[index % palette.length])
                          }
                        />
                        {row.name}
                      </span>
                      <strong>{format(row.amount)}</strong>
                    </div>
                    <div className="bar-track" aria-hidden="true">
                      <i
                        className={
                          workspace.categories.find(category => category.id === row.id)?.color ??
                          palette[index % palette.length]
                        }
                        style={{ width: (row.amount / report.spending) * 100 + "%" }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty
                title="No spending yet"
                description="Expenses for this period will appear here."
                icon={ChartPie}
              />
            )}
          </section>
        </div>
      </div>
      <div className="overview-lower">
        <section className="panel recent-panel">
          <SectionHeading
            title="Recent activity"
            action={
              <button className="button quiet" type="button" onClick={onBrowse}>
                View all <ArrowRight size={15} />
              </button>
            }
          />
          {recent.length ? (
            <div className="activity-list">
              {recent.map(row => (
                <ActivityRow key={row.id} row={row} workspace={workspace} onOpen={onOpen} />
              ))}
            </div>
          ) : (
            <Empty
              title="No activity this period"
              description="Add an entry to start building this period’s record."
              action={
                <button type="button" className="button secondary" onClick={onAdd}>
                  <Plus size={16} /> Add entry
                </button>
              }
            />
          )}
        </section>
        <section className="panel account-section">
          <SectionHeading title="Cash by account" subtitle="Balances at the reporting date" />
          <AccountBalances
            accounts={report.accounts.filter(row => row.account.kind !== "investment")}
            currency={currency}
          />
          {report.accounts.some(
            row => row.account.kind === "investment" && (!row.account.archived || row.value !== 0),
          ) && (
            <>
              <h3 className="overview-investment-label">Investment accounts</h3>
              <AccountBalances
                accounts={report.accounts.filter(row => row.account.kind === "investment")}
                currency={currency}
              />
            </>
          )}
        </section>
      </div>
      <OverviewTrends workspace={workspace} period={period} currency={currency} />
    </>
  );
}

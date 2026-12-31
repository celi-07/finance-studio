"use client";

import { BanknoteArrowDown, BanknoteArrowUp, ChartNoAxesCombined, RefreshCw } from "lucide-react";
import { ActivityRow } from "@/components/ActivityRow";
import { Empty } from "@/components/Empty";
import { Metric } from "@/components/Metric";
import { SectionHeading } from "@/components/SectionHeading";
import { showsHoldings } from "@/lib/holdings";
import {
  activity,
  type Activity,
  type Currency,
  dayLabel,
  type Holding,
  type Kind,
  money,
  periodReport,
  today,
  type Workspace,
} from "@/lib/ledger";
import { AddHoldingButton } from "./AddHoldingButton";
import { HoldingsList } from "./HoldingsList";
import type { PriceProblems } from "./holdingText";

export function Investments({
  workspace,
  period,
  currency,
  onEntry,
  onValue,
  onBalance,
  onOpen,
  onSettings,
  pricing,
  priceProblems,
  onPrices,
  onHolding,
}: {
  workspace: Workspace;
  period: string;
  currency: Currency;
  onEntry: (kind: Kind, id: string) => void;
  onValue: (id: string) => void;
  onSettings: () => void;
  onBalance: (id: string) => void;
  onOpen: (row: Activity) => void;
  pricing: readonly string[];
  priceProblems: PriceProblems;
  onPrices: (accountIds: string[]) => void;
  onHolding: (accountId: string, holding?: Holding) => void;
}) {
  const format = (amount: number) => money(amount, currency);
  const report = periodReport(workspace, period, currency);

  const current = showsHoldings(period),
    assets = new Set(workspace.investment_holdings.map(row => row.account_id));

  const priced = current
    ? workspace.accounts
        .filter(
          account => account.kind === "investment" && !account.archived && assets.has(account.id),
        )
        .map(account => account.id)
    : [];

  const holdings = report.accounts.filter(row => row.account.kind === "investment");

  const updates = activity(workspace, period, currency).filter(
    row =>
      row.kind === "balance_update" &&
      holdings.some(holding => holding.account.id === row.accountId),
  );

  return (
    <>
      <div className="metric-grid">
        <Metric
          title="Estimated investment value"
          value={format(report.invested)}
          hint="Using recorded values and later movements"
          tone="orchid"
          icon={ChartNoAxesCombined}
          period={period}
        />
        <Metric
          title="Contributed this period"
          value={format(report.contribution)}
          hint="Cash moved into investments"
          tone="mint"
          icon={BanknoteArrowUp}
          period={period}
        />
        <Metric
          title="Withdrawn this period"
          value={format(report.withdrawal)}
          hint="Cash returned from investments"
          tone="blue"
          icon={BanknoteArrowDown}
          period={period}
        />
      </div>
      <SectionHeading
        title="Holdings"
        action={
          !!priced.length && (
            <button
              type="button"
              className="button secondary price-button"
              onClick={() => onPrices(priced)}
              disabled={!!pricing.length}
            >
              <RefreshCw size={16} aria-hidden="true" data-spin={!!pricing.length || undefined} />
              {pricing.length ? "Updating prices…" : "Update prices"}
            </button>
          )
        }
      />
      {holdings.length ? (
        <div className="holdings-grid">
          {holdings.map(({ account, basis, value, valuation }) => (
            <article className="panel investment-card" key={account.id}>
              <div className="investment-name">
                <span className="glyph" data-tone="orchid" aria-hidden="true">
                  <ChartNoAxesCombined size={20} />
                </span>
                <div>
                  <h3>{account.name}</h3>
                  <p>
                    {account.archived
                      ? "Archived"
                      : valuation
                        ? "Valued " + dayLabel(valuation.valued_on)
                        : "Contribution balance"}
                  </p>
                </div>
              </div>
              <div className="investment-estimate">
                <span>Estimated value</span>
                <strong className="investment-value">{format(value)}</strong>
              </div>
              <dl className="compact-details">
                <div>
                  <dt>Contributed balance</dt>
                  <dd>{format(basis)}</dd>
                </div>
                <div>
                  <dt>Unrealized change</dt>
                  <dd className={value > basis ? "positive" : ""}>
                    {valuation
                      ? (value >= basis ? "+" : "−") + format(Math.abs(value - basis))
                      : "—"}
                  </dd>
                </div>
              </dl>
              {current && (
                <HoldingsList
                  workspace={workspace}
                  account={account}
                  problems={priceProblems[account.id] ?? []}
                  updating={pricing.includes(account.id)}
                  onEdit={holding => onHolding(account.id, holding)}
                />
              )}
              {!account.archived && (
                <div className="button-line">
                  <button
                    className="button secondary"
                    onClick={() => onEntry("investment_contribution", account.id)}
                  >
                    Contribute
                  </button>
                  <button
                    className="button secondary"
                    onClick={() => onEntry("investment_withdrawal", account.id)}
                  >
                    Withdraw
                  </button>
                  {/* With assets listed, their prices set the value, so the two manual ways step aside. */}
                  {current && account.opening_date <= today() && (
                    <AddHoldingButton onClick={() => onHolding(account.id)} />
                  )}
                  {!assets.has(account.id) && (
                    <>
                      {account.opening_date <= today() && (
                        <button className="button secondary" onClick={() => onBalance(account.id)}>
                          Record balance
                        </button>
                      )}
                      <button className="button quiet" onClick={() => onValue(account.id)}>
                        Update valuation
                      </button>
                    </>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="panel">
          <Empty
            title="No investment accounts yet"
            description="Create an investment account to track contributions and valuations."
            icon={ChartNoAxesCombined}
            action={
              <button className="button secondary" onClick={onSettings}>
                Manage accounts
              </button>
            }
          />
        </div>
      )}
      {!!updates.length && (
        <section className="panel date-group">
          <h2>Investment balance updates</h2>
          {updates.map(row => (
            <ActivityRow key={row.id} row={row} workspace={workspace} onOpen={onOpen} />
          ))}
        </section>
      )}
    </>
  );
}

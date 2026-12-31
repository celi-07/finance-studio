"use client";

import type { CSSProperties } from "react";
import { Flag, Pencil, Plus, Target } from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import {
  accountCurrency,
  balances,
  type Currency,
  dayLabel,
  money,
  type SavingsGoal,
  today,
  type Workspace,
} from "@/lib/ledger";

export function SavingsGoals({
  workspace,
  currencies,
  onAdd,
  onEdit,
}: {
  workspace: Workspace;
  currencies: Currency[];
  onAdd?: () => void;
  onEdit: (goal: SavingsGoal) => void;
}) {
  const goals = workspace.savings_goals.filter(goal => currencies.includes(goal.currency));

  const nextDay = new Date(Date.parse(today() + "T00:00:00Z") + 86_400_000)
    .toISOString()
    .slice(0, 10);

  const cash = balances(workspace, nextDay).filter(row => row.account.kind !== "investment");
  return (
    <section className="panel goals-panel">
      <SectionHeading
        title="Savings goals"
        subtitle="Set money aside without moving it between accounts."
        action={
          onAdd && (
            <button type="button" className="button secondary" onClick={onAdd}>
              <Plus size={17} /> Add goal
            </button>
          )
        }
      />
      <div className="reserve-grid">
        {currencies.map(currency => {
          const totalCash = cash
            .filter(row => accountCurrency(row.account) === currency)
            .reduce((sum, row) => sum + row.value, 0);

          const reserved = goals
            .filter(goal => goal.currency === currency)
            .reduce((sum, row) => sum + row.reserved_minor, 0);

          return (
            <dl key={currency} className="reserve-summary">
              <div>
                <dt>{currency} cash today</dt>
                <dd>{money(totalCash, currency)}</dd>
              </div>
              <div>
                <dt>Set aside</dt>
                <dd>{money(reserved, currency)}</dd>
              </div>
              <div>
                <dt>{totalCash < reserved ? "Cash shortfall" : "Available to spend"}</dt>
                <dd>{money(Math.abs(totalCash - reserved), currency)}</dd>
              </div>
            </dl>
          );
        })}
      </div>
      {goals.length ? (
        <div className="goal-grid">
          {goals.map(goal => {
            const ratio = Math.round((goal.reserved_minor / goal.target_minor) * 100);
            return (
              <button
                className="goal-card"
                type="button"
                key={goal.id}
                onClick={() => onEdit(goal)}
                aria-label={`Edit ${goal.name}, ${ratio}% funded`}
              >
                <span className="glyph" data-tone="amber">
                  <Flag size={18} aria-hidden="true" />
                </span>
                <span className="goal-title">
                  <strong>{goal.name}</strong>
                  <small>{goal.target_on ? dayLabel(goal.target_on) : "No target date"}</small>
                </span>
                <Pencil size={15} aria-hidden="true" />
                <span
                  className="goal-ring"
                  style={{ "--goal-progress": Math.min(100, ratio) + "%" } as CSSProperties}
                >
                  {ratio > 100 ? "100%+" : ratio + "%"}
                </span>
                <span className="goal-amount">
                  <strong>{money(goal.reserved_minor, goal.currency)}</strong>
                  <small>of {money(goal.target_minor, goal.currency)}</small>
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="goal-empty">
          <Target size={18} aria-hidden="true" />{" "}
          {onAdd
            ? "Add a goal to start setting money aside."
            : "Open a sheet with a cash account to add a goal."}
        </p>
      )}
    </section>
  );
}

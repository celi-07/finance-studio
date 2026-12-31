"use client";

import { CalendarDays, Layers3, ListFilter, Search, WalletCards } from "lucide-react";
import { ActivityRow } from "@/components/ActivityRow";
import { Empty } from "@/components/Empty";
import { Picker } from "@/components/Picker";
import {
  type Activity,
  type Currency,
  dayLabel,
  kinds,
  periodLabel,
  type Workspace,
} from "@/lib/ledger";
import { filterActivity, type Filters } from "./filters";

export function Transactions({
  workspace,
  period,
  currency,
  filters,
  setFilters,
  onOpen,
  onAdd,
}: {
  workspace: Workspace;
  period: string;
  currency: Currency;
  filters: Filters;
  setFilters: (filters: Filters) => void;
  onOpen: (row: Activity) => void;
  onAdd: () => void;
}) {
  const filtered = filterActivity(workspace, period, filters, currency);
  const groups = Map.groupBy(filtered, row => row.date);
  const filtering = !!(filters.search || filters.kind || filters.account);
  return (
    <>
      <section className="panel filter-panel" aria-label="Transaction filters">
        <label className="search-field">
          <Search size={18} />
          <input
            type="search"
            placeholder="Search transactions"
            aria-label="Search transactions"
            value={filters.search}
            onChange={event => setFilters({ ...filters, search: event.target.value })}
          />
        </label>
        <Picker
          label="Filter by type"
          icon={ListFilter}
          value={filters.kind}
          onValueChange={kind => setFilters({ ...filters, kind })}
          options={[
            { value: "", label: "All types" },
            ...Object.entries(kinds).map(([value, label]) => ({ value, label })),
            { value: "reimbursement_receipt", label: "Reimbursement received" },
            { value: "balance_update", label: "Balance updates" },
          ]}
        />
        <Picker
          label="Filter by account"
          icon={WalletCards}
          value={filters.account}
          onValueChange={account => setFilters({ ...filters, account })}
          options={[
            { value: "", label: "All accounts" },
            ...workspace.accounts.map(account => ({ value: account.id, label: account.name })),
          ]}
        />
      </section>
      <div className="results-line">
        <div className="result-label" aria-live="polite">
          {filtered.length} {filtered.length === 1 ? "entry" : "entries"} <span>·</span>{" "}
          {periodLabel(period)}
        </div>
        {filtering && (
          <button
            className="button quiet"
            onClick={() => setFilters({ search: "", kind: "", account: "" })}
          >
            Clear filters
          </button>
        )}
      </div>
      <div className="transaction-groups" key={period + "|" + filters.kind + "|" + filters.account}>
        {groups.size ? (
          Array.from(groups, ([date, rows]) => (
            <section key={date} className="panel date-group">
              <h2>
                <CalendarDays size={15} />
                {dayLabel(date)}
              </h2>
              {rows.map(row => (
                <ActivityRow key={row.id} row={row} workspace={workspace} onOpen={onOpen} />
              ))}
            </section>
          ))
        ) : (
          <div className="panel">
            <Empty
              title={filtering ? "No matching transactions" : "No transactions this period"}
              description={
                filtering
                  ? "Try a different search or clear the filters."
                  : "Add an entry to get this period started."
              }
              icon={filtering ? Search : Layers3}
              action={
                <button
                  className="button secondary"
                  onClick={
                    filtering ? () => setFilters({ search: "", kind: "", account: "" }) : onAdd
                  }
                >
                  {filtering ? "Clear filters" : "Add entry"}
                </button>
              }
            />
          </div>
        )}
      </div>
    </>
  );
}

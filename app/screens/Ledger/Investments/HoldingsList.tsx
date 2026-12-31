"use client";

import { Banknote, ChevronRight, CircleAlert, Clock, Pencil } from "lucide-react";
import {
  accountHoldings,
  assetCode,
  isOldPrice,
  priceRoute,
  showPrice,
  unitPrice,
} from "@/lib/holdings";
import {
  type Account,
  accountCurrency,
  type Holding,
  money,
  signed,
  today,
  type Workspace,
} from "@/lib/ledger";
import { failureText } from "@/lib/prices";
import { amountOf, type PriceProblems, when } from "./holdingText";

export function HoldingsList({
  workspace,
  account,
  problems,
  updating,
  onEdit,
}: {
  workspace: Workspace;
  account: Account;
  problems: PriceProblems[string];
  updating: boolean;
  onEdit: (holding: Holding) => void;
}) {
  const currency = accountCurrency(account),
    { rows, moved, missing, total } = accountHoldings(workspace, account.id, currency);

  if (!rows.length) {
    return null;
  }

  const kept = problems.flatMap(problem => {
    const row = rows.find(row => row.holding.id === problem.id);
    return row?.value != null ? [{ ...problem, holding: row.holding }] : [];
  });

  const recorded = workspace.balance_updates.some(
    row => row.account_id === account.id && row.recorded_on === today(),
  );

  return (
    <div className="asset-list" aria-busy={updating || undefined}>
      <ul>
        {rows.map(({ holding, value }) => {
          const unit = unitPrice(holding),
            route = priceRoute(holding, currency),
            gain =
              value !== null && holding.cost_minor !== null ? value - holding.cost_minor : null,
            home = holding.kind === "cash" && holding.symbol === currency;

          return (
            <li key={holding.id}>
              <button
                type="button"
                className="asset-row"
                onClick={() => onEdit(holding)}
                aria-label={`Edit ${holding.name}`}
                disabled={account.archived}
              >
                <span className="asset-code" data-kind={holding.kind} aria-hidden="true">
                  {holding.kind === "cash" ? (
                    <Banknote size={17} />
                  ) : (
                    assetCode(holding).slice(0, 4)
                  )}
                </span>
                <span className="asset-name">
                  <strong>{holding.name}</strong>
                  <small>{amountOf(holding, currency)}</small>
                </span>
                <span className="asset-price">
                  {home ? null : unit === null ? (
                    <small className="asset-none">No price yet</small>
                  ) : (
                    <>
                      <span>{showPrice(unit, currency)}</span>
                      <small className={isOldPrice(holding) ? "asset-old" : ""}>
                        {isOldPrice(holding) && <Clock size={12} aria-hidden="true" />}
                        {holding.price_source === "manual"
                          ? "Your price"
                          : route || "Yahoo Finance"}{" "}
                        · {when(holding.priced_at!)}
                      </small>
                    </>
                  )}
                </span>
                <span className="asset-value">
                  <strong>{value === null ? "—" : money(value, currency)}</strong>
                  {gain !== null && (
                    <small className={gain > 0 ? "positive" : gain < 0 ? "negative" : ""}>
                      {signed(gain, currency)}
                      {holding.cost_minor
                        ? ` (${((gain / holding.cost_minor) * 100).toLocaleString("en-US", { maximumFractionDigits: 1, signDisplay: "exceptZero" })}%)`
                        : ""}
                    </small>
                  )}
                </span>
                <ChevronRight size={15} aria-hidden="true" />
              </button>
            </li>
          );
        })}
        {!!moved && (
          <li className="asset-row asset-moved">
            <span className="asset-code" data-kind="cash" aria-hidden="true">
              <Banknote size={17} />
            </span>
            <span className="asset-name">
              <strong>{moved > 0 ? "Not assigned yet" : "Taken out since"}</strong>
              <small>
                {moved > 0
                  ? "Added after you last checked these amounts. Edit an asset once you’ve bought something."
                  : "Withdrawn after you last checked these amounts. Edit what you sold."}
              </small>
            </span>
            <span className="asset-value">
              <strong>{signed(moved, currency)}</strong>
            </span>
          </li>
        )}
      </ul>
      {!!missing.length && (
        <div className="asset-note" role="status">
          <CircleAlert size={17} aria-hidden="true" />
          <div>
            <p>
              <strong>
                {missing.map(row => row.name).join(", ")} {missing.length === 1 ? "has" : "have"} no
                price, so today’s total hasn’t been saved.
              </strong>{" "}
              The estimate above is from before.{" "}
              {missing
                .map(row => problems.find(problem => problem.id === row.id))
                .some(problem => problem?.reason === "unavailable")
                ? "Try Update prices again shortly, or enter a price yourself."
                : "Enter a price yourself to include it."}
            </p>
            <div className="button-line">
              {missing.map(row => (
                <button
                  type="button"
                  className="button quiet"
                  key={row.id}
                  onClick={() => onEdit(row)}
                >
                  <Pencil size={14} />
                  Set price for {assetCode(row)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {!!kept.length && (
        <p className="asset-note" role="status">
          <CircleAlert size={17} aria-hidden="true" />
          <span>
            {[...Map.groupBy(kept, row => row.reason)]
              .map(
                ([reason, rows]) =>
                  `Couldn’t update ${rows.map(row => assetCode(row.holding)).join(", ")}: ${failureText[reason]}.`,
              )
              .join(" ")}{" "}
            The last price is still used, with its date shown.
          </span>
        </p>
      )}
      {recorded && total !== null && (
        <p className="asset-note" role="status">
          <CircleAlert size={17} aria-hidden="true" />
          <span>
            These add up to {money(total, currency)}, but you recorded a balance for today, so that
            balance is used. Delete it in Entries to use the holdings total.
          </span>
        </p>
      )}
    </div>
  );
}

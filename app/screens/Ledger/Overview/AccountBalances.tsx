"use client";

import { accountIcons, accountTones } from "@/components/accountStyles";
import { type Currency, money, periodReport } from "@/lib/ledger";

export function AccountBalances({
  accounts,
  currency,
  sheetName,
}: {
  accounts: ReturnType<typeof periodReport>["accounts"];
  currency: Currency;
  sheetName?: (id: string | null | undefined) => string | undefined;
}) {
  const visible = accounts.filter(row => !row.account.archived || row.value !== 0);
  if (!visible.length) {
    return <p className="muted">No accounts in this view.</p>;
  }
  return (
    <div className="account-grid">
      {visible.map(row => {
        const Icon = accountIcons[row.account.kind];

        const detail = [
          sheetName?.(row.account.ledger_id),
          row.account.archived ? "Archived" : row.account.kind,
        ]
          .filter(Boolean)
          .join(" · ");

        return (
          <article className="account-card" key={row.account.id}>
            <span className="glyph" data-tone={accountTones[row.account.kind]} aria-hidden="true">
              <Icon size={19} />
            </span>
            <div>
              <h3>{row.account.name}</h3>
              <p>{detail}</p>
            </div>
            <strong>{money(row.value, currency)}</strong>
          </article>
        );
      })}
    </div>
  );
}

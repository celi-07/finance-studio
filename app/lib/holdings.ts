import {
  inPeriod,
  majorAmount,
  today,
  type Currency,
  type Holding,
  type Valuation,
  type Workspace,
} from "./ledger.ts";

/** What Yahoo Finance prices. Cash and assets added by hand never leave the app. */
export const isFetched = (holding: Pick<Holding, "kind">) =>
  holding.kind === "crypto" || holding.kind === "security";

/** Yahoo adds digits to some coin codes, such as UNI7083. */
export const assetCode = ({ kind, symbol }: Pick<Holding, "kind" | "symbol">) =>
  kind === "crypto" ? symbol.replace(/(?<=\D)\d{3,}$/, "") : symbol.replace(/\.JK$/, "");

/** Indonesian shares trade in lots of 100. */
export const LOT = 100;

export const tradesInLots = ({ kind, symbol }: Pick<Holding, "kind" | "symbol">) =>
  kind === "security" && symbol.endsWith(".JK");

/** Reads 0.5, 0,5, 1.250,5 and 1,250.5. A lone separator before three digits means thousands for shares and decimals for coins. */
export function parseQuantity(input: string, kind: Holding["kind"]): string | null {
  let clean = input.trim().replace(/\s/g, "");

  const comma = clean.lastIndexOf(","),
    dot = clean.lastIndexOf(".");

  if (comma >= 0 && dot >= 0) {
    const [group, decimal] = comma > dot ? [".", ","] : [",", "."];
    if (!new RegExp(`^\\d{1,3}(?:\\${group}\\d{3})+\\${decimal}\\d+$`).test(clean)) {
      return null;
    }
    clean = clean.replaceAll(group, "").replace(decimal, ".");
  } else if (
    /^\d{1,3}([.,]\d{3}){2,}$/.test(clean) ||
    (kind !== "crypto" && /^[1-9]\d{0,2}[.,]\d{3}$/.test(clean))
  ) {
    clean = clean.replace(/[.,]/g, "");
  } else {
    clean = clean.replace(",", ".");
  }
  if (!/^\d{1,15}(?:\.\d{1,18})?$/.test(clean)) {
    return null;
  }
  clean = clean
    .replace(/^0+(?=\d)/, "")
    .replace(/(\.\d*?)0+$/, "$1")
    .replace(/\.$/, "");
  return Number(clean) > 0 ? clean : null;
}

export function showQuantity(quantity: string) {
  const [whole, fraction] = quantity.split(".");
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (fraction ? "." + fraction : "");
}

/** One unit in the account's currency, as shown to people. Small coins keep enough digits to be useful. */
export function showPrice(
  price: number,
  currency: Currency,
  locale = currency === "IDR" ? "id-ID" : "en-US",
) {
  const options: Intl.NumberFormatOptions =
    price >= 1000
      ? { maximumFractionDigits: currency === "IDR" && price >= 10_000 ? 0 : 2 }
      : price >= 1
        ? { maximumFractionDigits: 2 }
        : { maximumSignificantDigits: 4 };

  return (
    (currency === "IDR" ? "Rp" : currency) +
    "\u00a0" +
    new Intl.NumberFormat(locale, options).format(price)
  );
}

export const unitPrice = (holding: Holding) =>
  holding.price && holding.rate ? Number(holding.price) * Number(holding.rate) : null;

export function holdingValue(holding: Holding, currency: Currency): number | null {
  const unit = unitPrice(holding);
  if (unit === null) {
    return null;
  }

  // A market estimate in rupiah has no use for cents. Cash keeps them.
  const step = currency === "IDR" && holding.kind !== "cash" ? 100 : 1,
    value = Math.round((Number(holding.quantity) * unit) / majorAmount(1, currency) / step) * step;

  return Number.isSafeInteger(value) ? value : null;
}

/** How a price reached the account's currency, or nothing when it needed no conversion. */
export function priceRoute(holding: Holding, currency: Currency) {
  if (holding.price_source !== "yahoo" || !holding.price_currency) {
    return "";
  }
  if (holding.price_currency === currency) {
    return "";
  }
  return holding.kind === "cash"
    ? `${holding.price_currency}/${currency} rate`
    : `${assetCode(holding)}/${holding.price_currency} converted to ${currency}`;
}

const DAY = 86_400_000;

/** Markets close for weekends and holidays, so a price only counts as old after a week. Coins trade every day. */
export const isOldPrice = (holding: Holding, now = Date.now()) =>
  !!holding.priced_at &&
  now - Date.parse(holding.priced_at) > (holding.kind === "crypto" ? 2 : 7) * DAY;

export function accountHoldings(workspace: Workspace, accountId: string, currency: Currency) {
  const holdings = workspace.investment_holdings.filter(row => row.account_id === accountId);

  const rows = holdings
    .map(holding => ({ holding, value: holdingValue(holding, currency) }))
    .toSorted(
      (a, b) => (b.value ?? -1) - (a.value ?? -1) || a.holding.name.localeCompare(b.holding.name),
    );

  // Money moved in or out after the quantities were last checked still counts, as cash.
  const checked = holdings.reduce(
    (latest, row) => (row.updated_on > latest ? row.updated_on : latest),
    "",
  );

  const moved = holdings.length
    ? workspace.transactions.reduce(
        (sum, entry) =>
          entry.occurred_on <= checked || entry.occurred_on > today()
            ? sum
            : sum +
              (entry.destination_account_id === accountId
                ? entry.amount_minor
                : entry.account_id !== accountId
                  ? 0
                  : entry.kind === "income"
                    ? entry.amount_minor
                    : -entry.amount_minor),
        0,
      )
    : 0;

  const missing = rows.filter(row => row.value === null).map(row => row.holding);
  return {
    rows,
    moved,
    missing,
    total: missing.length
      ? null
      : Math.max(
          0,
          rows.reduce((sum, row) => sum + row.value!, moved),
        ),
  };
}

/** Today's account value from its holdings. Nothing is returned when an asset has no price, so a partial total is never saved. */
export function holdingsValuation(
  workspace: Workspace,
  accountId: string,
  currency: Currency,
  id: string,
  date = today(),
): Valuation | null {
  const { rows, total } = accountHoldings(workspace, accountId, currency);
  if (
    !rows.length ||
    total === null ||
    workspace.balance_updates.some(row => row.account_id === accountId && row.recorded_on === date)
  ) {
    return null;
  }

  const existing = workspace.investment_valuations.find(
    row => row.investment_account_id === accountId && row.valued_on === date,
  );

  return {
    id: existing?.id ?? id,
    investment_account_id: accountId,
    valued_on: date,
    value_minor: total,
    source: "holdings",
    // Kept so that undoing this feature restores a value typed in by hand on the same day.
    replaced_minor: existing
      ? existing.source === "holdings"
        ? (existing.replaced_minor ?? null)
        : existing.value_minor
      : null,
  };
}

export const showsHoldings = (period: string) => inPeriod(today(), period);

export function parseUnitPrice(input: string, currency: Currency): string | null {
  const clean = input
    .trim()
    .replace(currency === "IDR" ? /^(?:Rp|IDR)\s*/i : new RegExp("^" + currency + "\\s*", "i"), "");

  if (currency === "IDR") {
    return parseQuantity(clean, "security");
  }
  return parseQuantity(
    /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(clean) ? clean.replace(/,/g, "") : clean,
    "crypto",
  );
}

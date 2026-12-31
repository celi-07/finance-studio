import { assetCode, LOT, showQuantity, tradesInLots } from "@/lib/holdings";
import type { Currency, Holding } from "@/lib/ledger";
import type { PriceFailure } from "@/lib/price-server";

export type PriceProblems = Record<string, { id: string; reason: PriceFailure }[]>;

const stamp = new Intl.DateTimeFormat("en", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

export const when = (date: string) => stamp.format(new Date(date));

export const amountOf = (holding: Holding, currency: Currency) =>
  holding.kind === "cash"
    ? holding.symbol === currency
      ? "In this account"
      : `${holding.symbol} ${showQuantity(holding.quantity)}`
    : tradesInLots(holding) && Number(holding.quantity) % LOT === 0
      ? `${showQuantity(String(Number(holding.quantity) / LOT))} ${Number(holding.quantity) === LOT ? "lot" : "lots"}`
      : `${showQuantity(holding.quantity)} ${holding.kind === "security" ? "shares" : holding.kind === "custom" ? "units" : assetCode(holding)}`;

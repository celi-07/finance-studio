import { getSupabase } from "./ledger-cloud.ts";
import type { CloudConfig } from "./ledger-cloud-config.ts";
import type { Currency, Holding } from "./ledger.ts";
import type { AssetMatch, PriceFailure, PriceResult } from "./price-server.ts";

async function ask<T>(cloud: CloudConfig | null, path: string, init: RequestInit = {}): Promise<T> {
  const token = cloud
    ? (await getSupabase(cloud).auth.getSession()).data.session?.access_token
    : "";

  let response: Response;
  try {
    response = await fetch("/api/prices" + path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw Error("Couldn’t reach the price service. Check your connection.");
  }
  const body = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!response.ok || !body) {
    throw Error(body?.error ?? "Couldn’t get prices. Try again in a moment.");
  }
  return body;
}

export const findAssets = async (cloud: CloudConfig | null, text: string, signal: AbortSignal) =>
  (await ask<{ assets: AssetMatch[] }>(cloud, "?search=" + encodeURIComponent(text), { signal }))
    .assets;

export const failureText: Record<PriceFailure, string> = {
  not_found: "Yahoo Finance has no price for this",
  no_rate: "no exchange rate to this account’s currency",
  unavailable: "Yahoo Finance didn’t answer",
};

/** Fetches every price it can. Assets that fail keep the price they had. */
export async function fetchPrices(
  cloud: CloudConfig | null,
  holdings: Holding[],
  currency: Currency,
) {
  const wanted = holdings.filter(row => row.kind !== "custom"),
    local = wanted.filter(row => row.kind === "cash" && row.symbol === currency),
    remote = wanted.filter(row => !local.includes(row));

  const now = new Date().toISOString();

  const updated: Holding[] = local.map(row => ({
    ...row,
    price: "1",
    price_currency: currency,
    rate: "1",
    priced_at: now,
    price_source: "manual",
  }));

  const failed: { holding: Holding; reason: PriceFailure }[] = [];
  let problem = "";
  if (remote.length) {
    const prices = await ask<{ prices: PriceResult[] }>(cloud, "", {
      method: "POST",
      body: JSON.stringify({
        currency,
        assets: remote.map(row => ({ key: row.id, kind: row.kind, symbol: row.symbol })),
      }),
    }).then(
      body => body.prices,
      error => {
        problem = error instanceof Error ? error.message : "Couldn’t get prices.";
        return [] as PriceResult[];
      },
    );

    for (const row of remote) {
      const found = prices.find(price => price.key === row.id);
      if (found?.ok) {
        updated.push({
          ...row,
          price: found.price,
          price_currency: found.price_currency,
          rate: found.rate,
          priced_at: found.priced_at,
          price_source: "yahoo",
        });
      } else {
        failed.push({ holding: row, reason: found?.ok === false ? found.reason : "unavailable" });
      }
    }
  }
  return { updated, failed, problem };
}

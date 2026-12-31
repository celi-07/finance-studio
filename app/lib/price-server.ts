import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { currencies, isCurrency } from "./ledger.ts";
import { configuredCloud, type CloudConfig } from "./ledger-cloud-config.ts";

export type PriceFailure = "not_found" | "no_rate" | "unavailable";

export type PriceResult =
  | {
      key: string;
      ok: true;
      price: string;
      price_currency: string;
      rate: string;
      priced_at: string;
    }
  | { key: string; ok: false; reason: PriceFailure };

export type AssetMatch = {
  kind: "crypto" | "security";
  symbol: string;
  name: string;
  detail: string;
};

const json = (value: unknown, status = 200) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });

const symbol = z.string().regex(/^[A-Z0-9^][A-Z0-9.^=-]{0,24}$/);

const requestSchema = z
  .object({
    currency: z.string().refine(isCurrency),
    assets: z
      .array(
        z
          .object({
            key: z.string().min(1).max(80),
            kind: z.enum(["crypto", "security", "cash"]),
            symbol,
          })
          .strict(),
      )
      .min(1)
      .max(60),
  })
  .strict();

type Quote = { price: number; currency: string; at: number; name: string };
class Unavailable extends Error {}
const HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];

async function yahoo(path: string): Promise<{ status: number; body: unknown }> {
  for (const host of HOSTS) {
    try {
      const response = await fetch(host + path, {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "application/json" },
        signal: AbortSignal.timeout(7000),
        redirect: "error",
      });

      if (response.ok || response.status === 404) {
        return { status: response.status, body: await response.json().catch(() => null) };
      }
    } catch {
      /* The second address often works when the first is busy. */
    }
  }
  throw new Unavailable();
}

// Exchanges in London, Johannesburg and Tel Aviv quote shares in hundredths.
const HUNDREDTHS: Record<string, string> = { GBp: "GBP", GBX: "GBP", ZAc: "ZAR", ILA: "ILS" };

async function readQuote(code: string): Promise<Quote | null> {
  const { status, body } = await yahoo(
    `/v8/finance/chart/${encodeURIComponent(code)}?interval=1d&range=1d`,
  );

  const meta = (body as { chart?: { result?: { meta?: Record<string, unknown> }[] } } | null)?.chart
    ?.result?.[0]?.meta;

  if (!meta) {
    if (status === 404) {
      return null;
    }
    throw new Unavailable();
  }

  const price = Number(meta.regularMarketPrice),
    unit = String(meta.currency ?? ""),
    at = Number(meta.regularMarketTime) * 1000;

  if (!Number.isFinite(price) || price < 0 || !/^[A-Za-z]{3}$/.test(unit) || !Number.isFinite(at)) {
    return null;
  }
  const parent = HUNDREDTHS[unit];
  return {
    price: parent ? price / 100 : price,
    currency: parent ?? unit,
    at,
    name: String(meta.longName ?? meta.shortName ?? code),
  };
}

const cache = new Map<string, { until: number; quote: Promise<Quote | null> }>();

function quoteOf(code: string) {
  const now = Date.now(),
    found = cache.get(code);

  if (found && found.until > now) {
    return found.quote;
  }
  if (cache.size > 500) {
    cache.clear();
  }
  const quote = readQuote(code);
  cache.set(code, { until: now + 60_000, quote });
  quote.catch(() => cache.delete(code));
  return quote;
}

export const clearPriceCache = () => cache.clear();

type Rate = { rate: number; at: number };

/** Yahoo rounds small rates, so IDR to GBP reads as 0. Read whichever direction is above 1 and turn it around. */
async function pairRate(from: string, to: string): Promise<Rate | null> {
  const direct = await quoteOf(`${from}${to}=X`);
  if (direct && direct.price >= 1 && direct.currency === to) {
    return { rate: direct.price, at: direct.at };
  }
  const inverse = await quoteOf(`${to}${from}=X`);
  if (inverse && inverse.price >= 1 && inverse.currency === from) {
    return { rate: 1 / inverse.price, at: inverse.at };
  }
  // Two currencies of nearly equal worth can both be just under 1 after a stale update.
  return direct && direct.price > 0.5 && direct.currency === to
    ? { rate: direct.price, at: direct.at }
    : null;
}

export async function exchangeRate(from: string, to: string): Promise<Rate | null> {
  if (from === to) {
    return { rate: 1, at: Date.now() };
  }
  const pair = await pairRate(from, to);
  if (pair || from === "USD" || to === "USD") {
    return pair;
  }
  const [first, second] = await Promise.all([pairRate(from, "USD"), pairRate("USD", to)]);
  return first && second
    ? { rate: first.rate * second.rate, at: Math.min(first.at, second.at) }
    : null;
}

const plain = (value: number) =>
  value.toLocaleString("en-US", {
    useGrouping: false,
    maximumSignificantDigits: 15,
    maximumFractionDigits: 20,
  });

const RECENT = 2 * 86_400_000;

async function priceOf(
  asset: { key: string; kind: "crypto" | "security" | "cash"; symbol: string },
  currency: string,
): Promise<PriceResult> {
  const { key } = asset;
  try {
    if (asset.kind === "cash") {
      const rate = await exchangeRate(asset.symbol, currency);
      return rate
        ? {
            key,
            ok: true,
            price: "1",
            price_currency: asset.symbol,
            rate: plain(rate.rate),
            priced_at: new Date(rate.at).toISOString(),
          }
        : { key, ok: false, reason: "no_rate" };
    }
    let quote: Quote | null;
    if (asset.kind === "security") {
      quote = await quoteOf(asset.symbol);
    } else {
      // Coins: the account's own currency first, then US dollars, which Yahoo has for every coin.
      const own = await quoteOf(`${asset.symbol}-${currency}`);
      quote =
        own && own.price > 0 && own.currency === currency && Date.now() - own.at < RECENT
          ? own
          : currency === "USD"
            ? null
            : await quoteOf(`${asset.symbol}-USD`);
      quote ??= own;
    }
    if (!quote || !(quote.price > 0)) {
      return { key, ok: false, reason: "not_found" };
    }
    const rate = await exchangeRate(quote.currency, currency);
    if (!rate) {
      return { key, ok: false, reason: "no_rate" };
    }
    return {
      key,
      ok: true,
      price: plain(quote.price),
      price_currency: quote.currency,
      rate: plain(rate.rate),
      priced_at: new Date(quote.at).toISOString(),
    };
  } catch {
    return { key, ok: false, reason: "unavailable" };
  }
}

const EXCHANGE_KINDS = new Set(["EQUITY", "ETF", "MUTUALFUND"]);

export async function searchAssets(text: string): Promise<AssetMatch[]> {
  const found: AssetMatch[] = [],
    seen = new Set<string>();

  const read = async (words: string) =>
    (
      (await yahoo(`/v1/finance/search?q=${encodeURIComponent(words)}&quotesCount=12&newsCount=0`))
        .body as { quotes?: Record<string, unknown>[] } | null
    )?.quotes ?? [];

  // A bare Jakarta code such as BBCA also matches funds elsewhere, so ask for the Jakarta listing too.
  const [general, jakarta] = await Promise.all([
    read(text),
    /^[A-Za-z]{4}$/.test(text) ? read(text + ".JK").catch(() => []) : [],
  ]);

  for (const row of [
    ...jakarta.filter(row => row.symbol === text.toUpperCase() + ".JK"),
    ...general,
  ]) {
    const type = String(row.quoteType ?? "").toUpperCase(),
      code = String(row.symbol ?? "").toUpperCase(),
      coin = type === "CRYPTOCURRENCY";

    if (!coin && !EXCHANGE_KINDS.has(type)) {
      continue;
    }

    const base = coin ? code.replace(/-[A-Z]{3}$/, "") : code,
      id = (coin ? "c:" : "s:") + base;

    if (seen.has(id) || !symbol.safeParse(base).success) {
      continue;
    }
    seen.add(id);
    const name = String(row.longname ?? row.shortname ?? base);
    found.push({
      kind: coin ? "crypto" : "security",
      symbol: base,
      name: (coin ? name.replace(/ [A-Z]{3}$/, "") : name).slice(0, 100),
      detail: coin
        ? "Crypto"
        : `${row.typeDisp ?? "Listed"} · ${row.exchDisp ?? row.exchange ?? "Exchange"}`,
    });
  }
  return found.slice(0, 8);
}

const recent = new Map<string, number[]>();

function tooMany(id: string) {
  const now = Date.now(),
    times = (recent.get(id) ?? []).filter(time => now - time < 60_000);

  if (recent.size > 1000) {
    recent.clear();
  }
  recent.set(id, [...times, now]);
  return times.length >= 60;
}

export type PriceDependencies = {
  authenticate: (token: string, cloud: CloudConfig) => Promise<string | null>;
};

const defaults: PriceDependencies = {
  async authenticate(token, cloud) {
    const client = createClient(cloud.url, cloud.key, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });

    const [{ data, error }, proof] = await Promise.all([
      client.auth.getUser(token),
      client.rpc("ledger_email_verified"),
    ]);

    return !error && data.user && !proof.error && proof.data === true ? data.user.id : null;
  },
};

/** Looks up public market prices. Only asset codes and a currency are sent to Yahoo, never quantities or account details. */
export async function handlePrices(
  request: Request,
  env: Parameters<typeof configuredCloud>[0] = {},
  dependencies = defaults,
): Promise<Response> {
  if (request.method !== "GET" && request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "GET, POST" } });
  }
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") {
    return json({ error: "Open Finance Studio to look up prices." }, 403);
  }
  let cloud: CloudConfig | null;
  try {
    cloud = configuredCloud(env);
  } catch {
    return json({ error: "Prices are not available right now." }, 503);
  }
  let caller = "demo";
  if (cloud) {
    const token = /^Bearer (\S{20,8192})$/.exec(request.headers.get("authorization") ?? "")?.[1];
    const user = token ? await dependencies.authenticate(token, cloud).catch(() => null) : null;
    if (!user) {
      return json({ error: "Sign in again to look up prices." }, 401);
    }
    caller = user;
  }
  if (tooMany(caller)) {
    return json({ error: "That’s a lot of lookups. Wait a minute, then try again." }, 429);
  }
  if (request.method === "GET") {
    const text = (new URL(request.url).searchParams.get("search") ?? "").trim();
    if (!/^[\p{L}\p{N} .&'^=-]{1,40}$/u.test(text)) {
      return json({ error: "Search for a name or code, such as Bitcoin or BBCA." }, 400);
    }
    try {
      return json({ assets: await searchAssets(text) });
    } catch {
      return json({ error: "Yahoo Finance isn’t answering right now." }, 503);
    }
  }
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (
    !body.success ||
    body.data.assets.some(
      asset => asset.kind === "cash" && !Object.hasOwn(currencies, asset.symbol),
    )
  ) {
    return json({ error: "Those assets couldn’t be read." }, 400);
  }

  const { assets, currency } = body.data,
    prices: PriceResult[] = Array(assets.length);

  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (next < assets.length) {
        const i = next++;
        prices[i] = await priceOf(assets[i], currency);
      }
    }),
  );
  return json({ prices });
}

import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import {
  accountHoldings,
  assetCode,
  holdingsValuation,
  holdingValue,
  parseQuantity,
  parseUnitPrice,
  priceRoute,
  showPrice,
} from "../app/lib/holdings.ts";
import { balances, emptyWorkspace, today } from "../app/lib/ledger.ts";
import { loadCloud } from "../app/lib/ledger-cloud.ts";
import { clearPriceCache, handlePrices } from "../app/lib/price-server.ts";

const now = Math.floor(Date.now() / 1000);

// What Yahoo Finance returned on 23 December 2026: no coin has a rupiah pair, and rupiah to pounds rounds to zero.
const market = {
  "BTC-USD": [46526.7, "USD"],
  "BTC-GBP": [36519.67, "GBP"],
  "USDT-USD": [0.9988, "USD"],
  "BBCA.JK": [5950, "IDR"],
  "VOD.L": [127.421, "GBp"],
  "USDIDR=X": [18442, "IDR"],
  "GBPIDR=X": [23464.88, "IDR"],
  "IDRGBP=X": [0, "GBP"],
  "IDRUSD=X": [0.0001, "USD"],
  "GBPUSD=X": [1.2737, "USD"],
  "USDGBP=X": [0.7851, "GBP"],
  "KWDUSD=X": [3.25, "USD"],
};

const yahoo = (t, { down = [], old = [] } = {}) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => {
    const code = decodeURIComponent(new URL(url).pathname.split("/").pop());
    calls.push(String(url));
    if (down.includes(code) || down === "all") {
      return new Response("Too Many Requests", { status: 429 });
    }
    const row = market[code];
    return row
      ? Response.json({
          chart: {
            result: [
              {
                meta: {
                  regularMarketPrice: row[0],
                  currency: row[1],
                  regularMarketTime: old.includes(code) ? now - 30 * 86400 : now,
                },
              },
            ],
          },
        })
      : Response.json({ chart: { result: null, error: { code: "Not Found" } } }, { status: 404 });
  });
  return calls;
};

const ask = async (currency, ...assets) => {
  const response = await handlePrices(
    new Request("http://localhost/api/prices", {
      method: "POST",
      body: JSON.stringify({
        currency,
        assets: assets.map(([kind, symbol]) => ({ key: symbol, kind, symbol })),
      }),
    }),
    {},
  );

  assert.equal(response.status, 200);
  return (await response.json()).prices;
};

const each = price => Number(price.price) * Number(price.rate);
const near = (a, b) => assert.ok(Math.abs(a / b - 1) < 1e-9, `${a} is not ${b}`);
beforeEach(clearPriceCache);

test("a coin uses its own pair, and goes through US dollars when that pair is missing", async t => {
  yahoo(t);
  const [pounds] = await ask("GBP", ["crypto", "BTC"]);
  assert.equal(pounds.price_currency, "GBP");
  assert.equal(each(pounds), 36519.67);
  const [rupiah] = await ask("IDR", ["crypto", "BTC"]);
  assert.equal(rupiah.price_currency, "USD");
  near(each(rupiah), 46526.7 * 18442);
  delete market["BTC-GBP"];
  clearPriceCache();
  try {
    const [missing] = await ask("GBP", ["crypto", "BTC"]);
    assert.equal(missing.price_currency, "USD");
    near(each(missing), 46526.7 / 1.2737);
  } finally {
    market["BTC-GBP"] = [36519.67, "GBP"];
  }
});

test("a stale direct pair gives way to US dollars", async t => {
  yahoo(t, { old: ["BTC-GBP"] });
  assert.equal((await ask("GBP", ["crypto", "BTC"]))[0].price_currency, "USD");
});

test("rates that Yahoo rounds to zero are read the other way round", async t => {
  yahoo(t);
  const [bank] = await ask("GBP", ["security", "BBCA.JK"]);
  near(each(bank), 5950 / 23464.88);
  const [cash] = await ask("IDR", ["cash", "KWD"]);
  near(each(cash), 3.25 * 18442);
});

test("shares quoted in pence count as pounds", async t => {
  yahoo(t);
  near(each((await ask("GBP", ["security", "VOD.L"]))[0]), 1.27421);
});

test("each asset succeeds or fails on its own, with a reason", async t => {
  const calls = yahoo(t, { down: ["USDT-USD"] });

  const [good, unknown, busy, noRate] = await ask(
    "IDR",
    ["crypto", "BTC"],
    ["crypto", "NOPE"],
    ["crypto", "USDT"],
    ["cash", "VND"],
  );

  assert.equal(good.ok, true);
  assert.deepEqual(
    [unknown.reason, busy.reason, noRate.reason],
    ["not_found", "unavailable", "no_rate"],
  );
  assert.ok(calls.some(url => url.includes("query2") && url.includes("USDT-USD")));
  clearPriceCache();
  t.mock.restoreAll();
  yahoo(t, { down: "all" });
  assert.deepEqual(
    (await ask("IDR", ["crypto", "BTC"], ["security", "BBCA.JK"])).map(row => row.reason),
    ["unavailable", "unavailable"],
  );
});

test("price lookups need a verified sign-in when the site has accounts, and only accept codes", async t => {
  const calls = yahoo(t),
    env = {
      SUPABASE_URL: "https://fixture.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    };

  const body = JSON.stringify({
      currency: "IDR",
      assets: [{ key: "a", kind: "crypto", symbol: "BTC" }],
    }),
    post = (headers, text = body, deps) =>
      handlePrices(
        new Request("http://localhost/api/prices", { method: "POST", headers, body: text }),
        env,
        deps,
      );

  assert.equal((await post({})).status, 401);
  assert.equal(
    (
      await post({ authorization: "Bearer " + "x".repeat(30) }, body, {
        authenticate: async () => null,
      })
    ).status,
    401,
  );

  const allow = { authenticate: async () => "user" },
    token = { authorization: "Bearer " + "x".repeat(30) };

  assert.equal((await post({ ...token, "sec-fetch-site": "cross-site" }, body, allow)).status, 403);
  assert.equal(calls.length, 0);
  assert.equal((await post(token, body, allow)).status, 200);
  for (const symbol of ["../x", "BTC?x=1", "btc", "A".repeat(40)]) {
    assert.equal(
      (
        await post(
          token,
          JSON.stringify({ currency: "IDR", assets: [{ key: "a", kind: "crypto", symbol }] }),
          allow,
        )
      ).status,
      400,
    );
  }
  assert.equal(
    (
      await post(
        token,
        JSON.stringify({
          currency: "IDR",
          assets: [{ key: "a", kind: "crypto", symbol: "BTC", quantity: "1" }],
        }),
        allow,
      )
    ).status,
    400,
  );
});

const holding = (id, extra = {}) => ({
  id,
  account_id: "fund",
  kind: "crypto",
  symbol: "BTC",
  name: id,
  quantity: "0.0125",
  cost_minor: null,
  price: "46526.7",
  price_currency: "USD",
  rate: "18442",
  priced_at: new Date().toISOString(),
  price_source: "yahoo",
  updated_on: "2026-12-01",
  ...extra,
});

const cash = (quantity, extra = {}) =>
  holding("cash", {
    kind: "cash",
    symbol: "IDR",
    quantity,
    price: "1",
    rate: "1",
    price_currency: "IDR",
    ...extra,
  });

const move = (id, occurred_on, amount_minor, kind = "investment_contribution") => ({
  id,
  occurred_on,
  kind,
  amount_minor,
  description: id,
  account_id: kind.endsWith("withdrawal") ? "fund" : "bank",
  destination_account_id: kind.endsWith("withdrawal") ? "bank" : "fund",
  category_id: null,
  notes: "",
  custom_values: {},
  reimbursable_minor: 0,
  counterparty: "",
  due_on: null,
});

const setup = (holdings, extra = {}) => ({
  ...structuredClone(emptyWorkspace),
  accounts: ["bank", "fund"].map(id => ({
    id,
    name: id,
    kind: id === "fund" ? "investment" : "bank",
    currency: "IDR",
    opening_minor: 0,
    opening_date: "2026-01-01",
    archived: false,
  })),
  investment_holdings: holdings,
  ...extra,
});

test("an account is worth its assets, its cash and money moved since they were checked", () => {
  const coin = Math.round(0.0125 * 46526.7 * 18442) * 100,
    workspace = setup([holding("btc"), cash("500000")], {
      transactions: [
        move("before", "2026-12-01", 100),
        move("after", "2026-12-05", 25_000_000),
        move("out", "2026-12-06", 5_000_000, "investment_withdrawal"),
      ],
    });

  const { total, moved } = accountHoldings(workspace, "fund", "IDR");
  assert.equal(moved, 20_000_000);
  assert.equal(total, coin + 50_000_000 + 20_000_000);
  const value = holdingsValuation(workspace, "fund", "IDR", "new");
  assert.equal(value.value_minor, total);
  assert.equal(
    balances({ ...workspace, investment_valuations: [value] }, "9999-99-99").find(
      row => row.account.id === "fund",
    ).value,
    total,
  );
});

test("a total with an unpriced asset is never saved", () => {
  const workspace = setup([
    holding("btc"),
    holding("solo", {
      symbol: "SOLO",
      price: null,
      price_currency: null,
      rate: null,
      priced_at: null,
      price_source: null,
    }),
  ]);

  assert.equal(accountHoldings(workspace, "fund", "IDR").total, null);
  assert.equal(holdingsValuation(workspace, "fund", "IDR", "new"), null);
});

test("a value typed in by hand is kept so it can be restored, and a balance recorded today wins", () => {
  const typed = {
      id: "typed",
      investment_account_id: "fund",
      valued_on: today(),
      value_minor: 777,
    },
    workspace = setup([cash("10")], { investment_valuations: [typed] });

  const first = holdingsValuation(workspace, "fund", "IDR", "new");
  assert.deepEqual([first.id, first.value_minor, first.replaced_minor], ["typed", 1000, 777]);
  assert.equal(
    holdingsValuation({ ...workspace, investment_valuations: [first] }, "fund", "IDR", "new")
      .replaced_minor,
    777,
  );
  assert.equal(
    holdingsValuation(
      {
        ...workspace,
        balance_updates: [
          {
            id: "b",
            account_id: "fund",
            recorded_on: today(),
            frequency: "weekly",
            balance_minor: 5,
          },
        ],
      },
      "fund",
      "IDR",
      "new",
    ),
    null,
  );
});

test("quantities and prices read the way people type them", () => {
  for (const [text, kind, expected] of [
    ["0,125", "crypto", "0.125"],
    ["1.250", "crypto", "1.25"],
    ["1.250", "security", "1250"],
    ["0.500", "security", "0.5"],
    ["1.250,5", "crypto", "1250.5"],
    ["1,250.50", "cash", "1250.5"],
    ["1.250.000", "cash", "1250000"],
    ["0.000000000000000001", "crypto", "0.000000000000000001"],
    ["0", "crypto", null],
    ["-1", "crypto", null],
    ["1e5", "crypto", null],
    ["1,2,3", "crypto", null],
    ["", "crypto", null],
  ]) {
    assert.equal(parseQuantity(text, kind), expected, `${text} as ${kind}`);
  }
  assert.equal(parseUnitPrice("Rp 8.500", "IDR"), "8500");
  assert.equal(parseUnitPrice("1,250.75", "GBP"), "1250.75");
  assert.equal(parseUnitPrice("0.002", "GBP"), "0.002");
  assert.equal(showPrice(858045401.4, "IDR"), "Rp\u00a0858.045.401");
  assert.equal(showPrice(0.00000834, "GBP"), "GBP\u00a00.00000834");
  assert.equal(assetCode({ kind: "crypto", symbol: "UNI7083" }), "UNI");
  assert.equal(assetCode({ kind: "security", symbol: "BBCA.JK" }), "BBCA");
  assert.equal(priceRoute(holding("btc"), "IDR"), "BTC/USD converted to IDR");
  assert.equal(
    holdingValue(
      holding("yen", { quantity: "2", price: "100", rate: "1", price_currency: "JPY" }),
      "JPY",
    ),
    200,
  );
});

test("the app still loads when the holdings table does not exist, but not when another one is missing", async () => {
  const client = broken => ({
    from: name => {
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        range: async () =>
          name === broken ? { data: null, error: { code: "PGRST205" } } : { data: [], error: null },
      };

      return query;
    },
  });

  assert.deepEqual(
    (await loadCloud(client("investment_holdings"), "user")).investment_holdings,
    [],
  );
  await assert.rejects(loadCloud(client("accounts"), "user"));
});

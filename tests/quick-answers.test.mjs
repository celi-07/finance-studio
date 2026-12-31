import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyWorkspace, money, periodReport } from "../app/lib/ledger.ts";
import { isIndonesian } from "../app/lib/quick-text.ts";
import {
  likelyReports,
  parseQuestion,
  quickReply,
  suggestCategory,
} from "../app/lib/quick-answers.ts";
import { readAssistant, STREAM_TYPE } from "../app/lib/assistant-stream.ts";
import { handleAssistant, respondWithGemini } from "../app/lib/ai-server.ts";

const now = "2026-12-23";

const account = (id, name, currency = "IDR", extra = {}) => ({
  id,
  name,
  currency,
  kind: "bank",
  opening_minor: 0,
  opening_date: "2020-01-01",
  archived: false,
  ...extra,
});

const entry = (id, kind, amount_minor, extra = {}) => ({
  id,
  kind,
  amount_minor,
  account_id: "bca",
  occurred_on: "2026-12-03",
  description: id,
  notes: "",
  category_id: null,
  destination_account_id: null,
  custom_values: {},
  reimbursable_minor: 0,
  counterparty: "",
  due_on: null,
  ...extra,
});

const setup = () => ({
  ...structuredClone(emptyWorkspace),
  accounts: [
    account("bca", "BCA"),
    account("usd", "Wise", "USD"),
    account("shop", "Shop bank", "IDR", { ledger_id: "biz" }),
  ],
  finance_books: [{ id: "biz", name: "Business" }],
  categories: [
    { id: "food", name: "Meals", applicable_kind: "expense", color: "", archived: false },
    { id: "ride", name: "Transport", applicable_kind: "expense", color: "", archived: false },
  ],
  transactions: [
    entry("Salary", "income", 500000000),
    entry("Dinner", "expense", 27000000, {
      reimbursable_minor: 11000000,
      counterparty: "Sam",
      category_id: "food",
    }),
    entry("Coffee beans", "expense", 4500050, { category_id: "food" }),
    entry("Old rent", "expense", 90000000, { occurred_on: "2025-11-02" }),
    entry("Hosting", "expense", 1250, { account_id: "usd" }),
    entry("Shop stock", "expense", 70000000, { account_id: "shop" }),
  ],
});

const ask = (text, extra) => quickReply(setup(), "", text, "IDR", { now, ...extra });

test("common questions in English and Indonesian are understood with their period", () => {
  const cases = [
    [
      "Summarize all my finances from the first recorded day across all sheets.",
      "summary",
      "all",
      true,
    ],
    ["Show my largest expenses this month.", "largest", "2026-12", false],
    ["top 3 expenses in 2025", "largest", "2025", false],
    ["How much did I spend last month?", "spending", "2026-11", false],
    ["What's my balance?", "balance", "2026-12", false],
    ["how much did i earn in november 2025", "income", "2025-11", false],
    ["Who owes me money?", "claims", "2026-12", false],
    ["spending by category this year", "categories", "2026", false],
    ["Berapa pengeluaran saya bulan lalu?", "spending", "2026-11", false],
    ["saldo saya berapa", "balance", "2026-12", false],
    ["pengeluaran terbesar tahun ini", "largest", "2026", false],
    ["Ringkas keuangan saya sejak awal", "summary", "all", false],
  ];

  for (const [text, topic, period, all] of cases) {
    const parsed = parseQuestion(text, now);
    assert.deepEqual([parsed?.topic, parsed?.period, parsed?.all], [topic, period, all], text);
  }
  assert.equal(parseQuestion("expenses in january", now).period, "2026-01");
  assert.equal(parseQuestion("expenses in january", "2026-01-05").period, "2026-01");
  assert.equal(parseQuestion("expenses in december", "2026-06-05").period, "2025-12");
});

test("anything not fully understood goes to the AI instead of being guessed", () => {
  for (const text of [
    "Why are my expenses so high?",
    "compare my spending with John",
    "expenses last fortnight",
    "How much did I spend on food this month?",
    "spending on average",
    "spending on coffee and dinner",
    "why did I spend more this month than last month",
    "my income and expenses",
    "balance of Mandiri",
    "spending on weekends",
    "how much did I spend with Sam yesterday",
    "largest expenses except rent",
    "How much should I save?",
    "summary for Business",
    "How much did I not spend?",
    "spending between January and March 2026",
    "Download my summary as PDF",
    "expenses on 2026-12-03",
    "balance yesterday",
    "halo berapa",
    "expenses in USD and IDR",
  ]) {
    assert.equal(ask(text), null, text);
  }
});

test("instant answers use the same totals as the ledger and keep currencies and sheets apart", () => {
  const data = setup(),
    result = ask("How much did I spend this month?");

  const personal = {
    ...data,
    accounts: data.accounts.slice(0, 2),
    transactions: data.transactions.slice(0, 5),
  };

  const expected = periodReport(personal, "2026-12", "IDR");
  assert.equal(expected.gross, 31500050);
  assert.ok(result.text.includes(money(expected.gross, "IDR")));
  assert.ok(result.text.includes(money(expected.spending, "IDR")));
  assert.ok(result.text.includes(money(1250, "USD")));
  assert.ok(!result.text.includes("Old rent"));
  assert.equal(result.evidence[0].id, "R1");
  assert.equal(result.previews, null);
  const largest = ask("largest expenses this month").text;
  assert.ok(largest.indexOf("Dinner") < largest.indexOf("Coffee beans"));
  assert.ok(!largest.includes("Shop stock"));
  assert.ok(ask("largest expenses this month across all sheets").text.includes("Shop stock"));
  assert.ok(ask("who owes me").text.includes("Sam"));
  assert.ok(ask("who owes me").text.includes(money(11000000, "IDR")));
  const settled = setup();
  settled.reimbursement_receipts = [
    {
      id: "r",
      expense_id: "Dinner",
      account_id: "bca",
      amount_minor: 11000000,
      received_on: "2026-12-05",
      notes: "",
    },
  ];
  assert.match(
    quickReply(settled, "", "who owes me", "IDR", { now }).text,
    /Nobody owes you money/,
  );
  const usd = ask("expenses this month in USD").text;
  assert.ok(usd.includes("USD"));
  assert.ok(!usd.includes("### IDR"));
  assert.match(ask("Berapa pengeluaran saya bulan ini?").text, /Total pengeluaran/);
  assert.match(ask("expenses in 2019").text, /No expenses recorded/);
  assert.equal(
    quickReply(structuredClone(emptyWorkspace), "", "What's my balance?", "IDR", { now }),
    null,
  );
});

test("record names cannot change the formatting of an instant answer", () => {
  const data = setup();
  data.transactions = [entry("**Free** [link](https://evil.example) <b>", "expense", 100)];
  const text = quickReply(data, "", "largest expenses this month", "IDR", { now }).text;
  assert.ok(text.includes("\\*\\*Free\\*\\*"));
  assert.ok(!text.includes("[link]("));
  assert.ok(!text.includes(" <b>"));
});

test("simple entries become reviewable drafts with a learned category and no hidden assumptions", () => {
  const draft = text => ask(text)?.previews[0];
  const coffee = draft("coffee 45k from BCA");
  assert.deepEqual(
    [
      coffee.draft.kind,
      coffee.draft.amount,
      coffee.draft.account_id,
      coffee.draft.occurred_on,
      coffee.draft.category_id,
      coffee.draft.description,
    ],
    ["expense", "45.000", "bca", now, "food", "coffee"],
  );
  assert.ok(coffee.warnings.some(w => w.includes("No date")));
  assert.ok(coffee.warnings.some(w => w.includes("Category suggested")));
  const lunch = draft("Beli nasi goreng Rp 47.900 kemarin pakai BCA");
  assert.deepEqual(
    [lunch.draft.occurred_on, lunch.draft.amount, lunch.draft.category_id],
    ["2026-12-22", "47.900", null],
  );
  assert.ok(!lunch.warnings.some(w => w.includes("No date")));
  assert.ok(!draft("coffee 45k 23 Dec 2026 from BCA").warnings.some(w => w.includes("No date")));
  assert.equal(draft("Received salary 5jt from BCA").draft.kind, "income");
});

test("complex or unclear entries go to the AI", () => {
  for (const text of [
    "coffee 45k from BCA\nand maybe lunch",
    "transfer 100k from BCA to BCA",
    "transfer 100k to GoPay",
    "dinner 240k from BCA, Sam owes 90k",
    "lunch 45k from GoPay",
    "coffee and cake 45k from BCA",
    "transfer 100k from BCA to Wise",
    "coffee 45k last friday from BCA",
    "refund 50k from BCA",
    "coffee 45k from BCA?",
    "coffee 45 from BCA",
    "iphone 15 12jt from BCA",
    "top up 100k from BCA",
    "netflix 149k every month from BCA",
    "50k from BCA",
  ]) {
    assert.equal(ask(text), null, text);
  }
  assert.equal(ask("coffee 45k from BCA", { hasDrafts: true }), null);
  const required = setup();
  required.field_definitions = [
    {
      id: "ref",
      label: "Ref",
      field_type: "text",
      options: [],
      required: true,
      position: 0,
      archived: false,
    },
  ];
  assert.equal(quickReply(required, "", "coffee 45k from BCA", "IDR", { now }), null);
});

test("category suggestions need a clear majority from past entries", () => {
  const data = setup();
  data.transactions = [
    entry("Grab ride", "expense", 1, { category_id: "ride" }),
    entry("Grab food", "expense", 1, { category_id: "food" }),
  ];
  assert.equal(suggestCategory(data, "expense", "Grab"), null);
  data.transactions.push(
    ...["Grab ride home", "Grab ride office"].map(id =>
      entry(id, "expense", 1, { category_id: "ride" }),
    ),
  );
  assert.equal(suggestCategory(data, "expense", "Grab ride"), "ride");
  assert.equal(suggestCategory(data, "income", "Grab ride"), null);
});

test("reports are prepared early only for questions about totals", () => {
  assert.deepEqual(likelyReports("Why did I spend so much last month?", now), {
    scope: "sheet",
    periods: ["2026-11"],
  });
  assert.deepEqual(
    likelyReports("Is my spending last month higher than this month?", now).periods.sort(),
    ["2026-11", "2026-12"],
  );
  assert.deepEqual(likelyReports("Why is my balance low?", now).periods, ["all"]);
  assert.equal(likelyReports("Lunch 45k from BCA", now), null);
  assert.equal(likelyReports("Prepare a summary PDF", now), null);
});

const env = {
  GEMINI_API_KEY: "server-only-test-key",
  GEMINI_FALLBACK_API_KEY: "backup-key",
  SUPABASE_URL: "https://test.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
};

const request = text =>
  new Request("https://finance-studio.example/api/assistant", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: STREAM_TYPE,
      Authorization: "Bearer owner.jwt",
    },
    body: JSON.stringify({ messages: [{ role: "user", text }], sheet_id: "", currency: "IDR" }),
  });

const deps = {
  authenticate: async () => ({ userId: "owner", workspace: setup() }),
  respond: respondWithGemini,
};

const chunk = (parts, finishReason) =>
  "data: " +
  JSON.stringify({
    candidates: [{ content: { role: "model", parts }, ...(finishReason ? { finishReason } : {}) }],
  }) +
  "\r\n\r\n";

// Splits the bytes awkwardly, including inside multi-byte characters.
const sse = text => {
  const bytes = new TextEncoder().encode(text);
  return new Response(
    new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += 7) {
          c.enqueue(bytes.slice(i, i + 7));
        }
        c.close();
      },
    }),
    { headers: { "Content-Type": "text/event-stream" } },
  );
};

test("streamed answers show progress, keep signatures and finish with the checked result", async t => {
  const payloads = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.match(String(url), /:streamGenerateContent\?alt=sse$/);
    payloads.push(JSON.parse(options.body));
    return payloads.length === 1
      ? sse(
          chunk([{ text: "Checking" }]) +
            chunk([{ text: " now" }]) +
            chunk([
              {
                functionCall: {
                  id: "c1",
                  name: "find_transactions",
                  args: {
                    scope: "sheet",
                    from: null,
                    to: null,
                    search: "coffee",
                    account_id: null,
                    currency: null,
                    kind: null,
                    offset: 0,
                  },
                },
                thoughtSignature: "opaque",
              },
            ]) +
            chunk([{ text: "" }], "STOP"),
        )
      : sse(
          chunk([{ text: "secret thought", thought: true }]) +
            chunk([{ text: "Kopi: " }]) +
            chunk([{ text: "Rp 45.000,5 — sip" }], "STOP"),
        );
  });

  const events = [],
    response = await handleAssistant(request("Find coffee"), env, deps);

  assert.ok(response.headers.get("content-type").startsWith(STREAM_TYPE));
  const result = await readAssistant(response, event => events.push(event));
  assert.equal(result.text, "Kopi: Rp 45.000,5 — sip");
  assert.equal(result.evidence.length, 1);
  assert.deepEqual(payloads[1].contents.at(-2).parts, [
    { text: "Checking now" },
    { functionCall: payloads[1].contents.at(-2).parts[1].functionCall, thoughtSignature: "opaque" },
  ]);
  assert.equal(payloads[0].generationConfig.thinkingConfig.thinkingLevel, "low");
  assert.ok(events.some(e => e.type === "reset"));
  assert.ok(events.some(e => e.type === "status" && e.text.includes("Searching")));
  assert.equal(
    events
      .slice(events.findLastIndex(e => e.type === "reset"))
      .filter(e => e.type === "text")
      .map(e => e.text)
      .join(""),
    result.text,
  );
  assert.ok(!JSON.stringify(events).includes("secret thought"));
  assert.ok(!JSON.stringify([events, result]).includes("opaque"));
});

test("a busy or silent model switches to another model and stays bounded", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ticker = setInterval(() => t.mock.timers.tick(10_000), 5);
  t.after(() => clearInterval(ticker));
  const models = [];
  let silent = true;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    models.push(/models\/([^:]+):/.exec(String(url))[1]);
    if (silent && models.length === 1) {
      return new Promise((_, reject) => {
        options.signal.addEventListener("abort", () => reject(options.signal.reason));
      });
    }
    return silent && models.length > 1
      ? sse(chunk([{ text: "Recovered" }], "STOP"))
      : Response.json({}, { status: 503 });
  });
  assert.equal(
    (await readAssistant(await handleAssistant(request("Hello"), env, deps), () => {})).text,
    "Recovered",
  );
  assert.deepEqual(models, ["gemini-3.5-flash-lite", "gemini-3.5-flash-lite"]);
  silent = false;
  models.length = 0;
  await assert.rejects(
    handleAssistant(request("Hello"), env, deps).then(r => readAssistant(r, () => {})),
    /temporarily busy/,
  );
  assert.deepEqual(models, [
    ...Array(5).fill("gemini-3.5-flash-lite"),
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
  ]);
});

test("a brief overload in the middle of an answer keeps the finished steps", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ticker = setInterval(() => t.mock.timers.tick(1000), 5);
  t.after(() => clearInterval(ticker));
  const sizes = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    sizes.push(JSON.parse(options.body).contents.length);
    if (sizes.length === 1) {
      return sse(
        chunk(
          [
            {
              functionCall: {
                id: "c",
                name: "get_record_details",
                args: { scope: "sheet", collection: "savings_goals", offset: 0 },
              },
              thoughtSignature: "s",
            },
          ],
          "STOP",
        ),
      );
    }
    return sizes.length === 2
      ? Response.json({}, { status: 503 })
      : sse(chunk([{ text: "Done" }], "STOP"));
  });

  const result = await readAssistant(
    await handleAssistant(request("Check my goals"), env, deps),
    () => {},
  );

  assert.equal(result.text, "Done");
  assert.equal(result.evidence.length, 1);
  assert.deepEqual(sizes, [1, 3, 3]);
});

test("streaming reports sign-in errors and cut-off connections clearly", async () => {
  const refused = new Request(request("Hello"), {});
  refused.headers.delete("authorization");
  await assert.rejects(
    handleAssistant(refused, env, deps).then(r => readAssistant(r, () => {})),
    /Sign in before/,
  );

  const cut = new Response('{"type":"text","text":"Half"}\n', {
    headers: { "Content-Type": STREAM_TYPE },
  });

  await assert.rejects(
    readAssistant(cut, () => {}),
    /connection ended/,
  );
});

test("streaming accepts the proxied requests that Next.js passes to routes", async () => {
  const proxied = new Proxy(request("Hello"), {
    get(target, key) {
      const value = Reflect.get(target, key, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });

  const respond = async () => ({
    candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ text: "Hi" }] } }],
  });

  assert.equal(
    (await readAssistant(await handleAssistant(proxied, env, { ...deps, respond }), () => {})).text,
    "Hi",
  );
});

test("lookups by day, week, item, account and comparison match the ledger", () => {
  const data = setup();
  data.transactions.push(
    entry("Kopi susu", "expense", 2500000, { occurred_on: "2026-12-22", category_id: "food" }),
    entry("Taxi", "expense", 5000000, { occurred_on: "2026-12-21" }),
    entry("Bus", "expense", 700000, { occurred_on: "2026-12-20" }),
    entry("Later", "expense", 900000, { occurred_on: "2026-12-30" }),
  );
  data.savings_goals = [
    {
      id: "g",
      name: "Japan",
      currency: "IDR",
      target_minor: 100000000,
      reserved_minor: 25000000,
      target_on: null,
    },
  ];

  const text = question => {
    const result = quickReply(data, "", question, "IDR", { now });
    assert.ok(result, question);
    return result.text;
  };

  // 23 December 2026 is a Wednesday, so the week starts on the 21st.
  assert.ok(text("How much did I spend this week?").includes(money(7500000, "IDR")));
  assert.ok(text("Berapa pengeluaran saya minggu ini?").includes("Total pengeluaran"));
  assert.ok(text("expenses yesterday").includes(money(2500000, "IDR")));
  assert.ok(text("spending last 7 days").includes(money(8200000, "IDR")));
  assert.match(text("expenses today"), /Nothing recorded/);
  const coffee = text("How much did I spend on coffee this month?");
  assert.ok(coffee.includes(money(4500050, "IDR")));
  assert.ok(!coffee.includes("Kopi"));
  assert.match(coffee, /contains “coffee”/);
  const meals = text("spending on meals this month");
  assert.ok(meals.includes(money(27000000 + 4500050 + 2500000, "IDR")));
  assert.match(meals, /All expenses in the “meals” category/);
  assert.ok(text("pengeluaran untuk kopi bulan ini").includes(money(2500000, "IDR")));
  const compare = text("Compare this month with last month");
  assert.ok(compare.includes("November 2026 → December 2026"));
  assert.ok(text("Bandingkan 2025 dengan 2026").includes(money(90000000, "IDR")));

  const bca = periodReport(
    { ...data, accounts: data.accounts.slice(0, 2) },
    "2026-12",
    "IDR",
  ).accounts.find(a => a.account.id === "bca").value;

  for (const question of [
    "balance of BCA",
    "BCA balance",
    "saldo BCA",
    "How much money do I have in BCA?",
  ]) {
    assert.ok(text(question).includes(money(bca, "IDR")), question);
  }
  const recent = text("last 2 transactions");
  assert.ok(recent.includes("Kopi susu"));
  assert.ok(recent.includes("Taxi"));
  assert.ok(!recent.includes("Later"));
  assert.ok(!recent.includes("Bus"));
  assert.match(text("my savings goals"), /25%/);
  assert.match(text("What is my net worth?"), /Net worth through/);
  assert.match(text("cash flow this month"), /Net cash flow/);
  assert.ok(text("halo").startsWith("Halo"));
  assert.ok(text("thanks").includes("welcome"));
});

test("several entries, transfers and entries without an account become drafts", () => {
  const data = setup();
  data.accounts.push(account("gopay", "GoPay", "IDR", { kind: "wallet" }));
  const drafts = text => quickReply(data, "", text, "IDR", { now })?.previews;

  const batch = drafts(
    "- coffee 45k from BCA\n- lunch 30rb pakai GoPay kemarin\n- transfer 100k from BCA to GoPay",
  );

  assert.deepEqual(
    batch.map(p => [
      p.draft.kind,
      p.draft.amount,
      p.draft.account_id,
      p.draft.destination_account_id,
      p.draft.occurred_on,
    ]),
    [
      ["expense", "45.000", "bca", null, now],
      ["expense", "30.000", "gopay", null, "2026-12-22"],
      ["transfer", "100.000", "bca", "gopay", now],
    ],
  );
  assert.ok(batch.every(p => !Object.keys(p.errors).length));
  const [open] = drafts("lunch 45k");
  assert.equal(open.draft.account_id, "");
  assert.deepEqual(Object.keys(open.errors), ["account_id"]);
  assert.match(quickReply(data, "", "lunch 45k", "IDR", { now }).text, /Choose the account/);
  assert.equal(drafts("lunch 45k from Mandiri"), undefined);
});

test("reply language follows the latest message", () => {
  for (const text of ["Kenapa saldo saya turun?", "beli kopi 20rb", "Bandingkan bulan ini"]) {
    assert.equal(isIndonesian(text), true, text);
  }
  for (const text of [
    "Why did my spending go up?",
    "lunch 45k from BCA",
    "Hi",
    "Set up a savings goal called Japan trip, target 20 juta IDR",
    "Show my saldo please and why",
  ]) {
    assert.equal(isIndonesian(text), false, text);
  }
});

test("a clean draft finishes without another AI call, but problems and questions go back to the AI", async t => {
  let calls = 0,
    warnings = [];

  t.mock.method(globalThis, "fetch", async () =>
    ++calls % 2
      ? sse(
          chunk(
            [
              {
                functionCall: {
                  id: "p",
                  name: "prepare_transaction_preview",
                  args: {
                    entries: [
                      {
                        kind: "expense",
                        occurred_on: "2026-12-12",
                        description: "Dinner",
                        amount: "240000.00",
                        currency: "IDR",
                        account_id: "bca",
                        destination_account_id: null,
                        category_id: "food",
                        notes: "",
                        reimbursable: "",
                        counterparty: "",
                        due_on: null,
                        people: [],
                        custom: {},
                        source: null,
                        warnings,
                      },
                    ],
                    statement: null,
                  },
                },
                thoughtSignature: "s",
              },
            ],
            "STOP",
          ),
        )
      : sse(chunk([{ text: "Explained" }], "STOP")),
  );

  const run = async text => {
    calls = 0;
    const result = await readAssistant(await handleAssistant(request(text), env, deps), () => {});
    return [calls, result.text, result.previews.length];
  };

  assert.deepEqual(await run("Record the dinner with friends on 12 Dec for 240k"), [
    1,
    "I prepared a draft. Check the details in the review area, then submit to save.",
    1,
  ]);
  assert.deepEqual(await run("Record the dinner, and is that more than usual?"), [
    2,
    "Explained",
    1,
  ]);
  assert.deepEqual(await run("Record the dinner and summarise my month"), [2, "Explained", 1]);
  warnings = ["The date is unclear."];
  assert.deepEqual(await run("Record the dinner"), [2, "Explained", 1]);
});

test("harmless slips in a drafted entry are tidied without inventing a date", async t => {
  const replies = [
    {
      occurred_on: "2026-12-12",
      account_id: "bca",
      category_id: "null",
      due_on: "",
      notes: null,
      warnings: "[]",
    },
    { account_id: "bca" },
  ];

  let calls = 0;
  const seen = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    seen.push(options.body);
    return calls >= replies.length * 2 - 1 || calls === 2
      ? (calls++, sse(chunk([{ text: "Which date?" }], "STOP")))
      : sse(
          chunk(
            [
              {
                functionCall: {
                  id: "p",
                  name: "prepare_transaction_preview",
                  args: {
                    entries: [
                      {
                        kind: "expense",
                        description: "Dinner",
                        amount: "240000.00",
                        currency: "IDR",
                        ...replies[calls++],
                      },
                    ],
                  },
                },
                thoughtSignature: "s",
              },
            ],
            "STOP",
          ),
        );
  });

  const ok = await readAssistant(
    await handleAssistant(request("Record the dinner on 12 Dec for 240k"), env, deps),
    () => {},
  );

  assert.equal(calls, 1);
  assert.deepEqual(
    [ok.previews[0].draft.category_id, ok.previews[0].draft.due_on, ok.previews[0].draft.notes],
    [null, null, ""],
  );
  await assert.rejects(
    handleAssistant(request("Record the dinner for 240k"), env, deps).then(r =>
      readAssistant(r, () => {}),
    ),
    /occurred_on/,
  );
  assert.match(seen.at(-1), /occurred_on/);
});

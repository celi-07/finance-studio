import {
  accountCurrency,
  activeFields,
  currencies,
  periodLabel,
  today,
  workspaceForBook,
  type Currency,
  type Workspace,
} from "./ledger.ts";
import type { AssistantResult } from "./ai-contract.ts";
import { financialReport, makePreviews } from "./ai-finance.ts";
import { amountFrom, quickEntry } from "./quick-entry.ts";
import { lookupAnswer, smallTalk } from "./quick-lookups.ts";
import {
  isIndonesian,
  normalizeQuestion,
  plain,
  takeAllSheets,
  takePeriod,
  unknownWords,
} from "./quick-text.ts";

// Answers routine requests in code. Anything not fully understood returns null and goes to the AI.
type Topic =
  | "worth"
  | "flow"
  | "summary"
  | "largest"
  | "balance"
  | "spending"
  | "income"
  | "claims"
  | "categories";

type Question = {
  topic: Topic;
  period: string;
  all: boolean;
  indonesian: boolean;
  limit: number;
  currency?: Currency;
};

type Report = ReturnType<typeof financialReport>;

const topics: [Topic, RegExp][] = [
  [
    "claims",
    /\b(?:who (?:still )?owes me(?: money)?|(?:outstanding|unpaid|open) (?:reimbursements?|claims?)|siapa (?:saja )?yang (?:masih )?(?:berutang|berhutang|utang|hutang)(?: (?:ke|sama) saya)?)\b/,
  ],
  [
    "categories",
    /\b(?:(?:spending|expenses?) (?:by|per) category|pengeluaran (?:per|berdasarkan) kategori)\b/,
  ],
  [
    "largest",
    /\b(?:(?:largest|biggest|highest|top)(?: \d{1,2})? (?:expenses?|spending|purchases?)|(?:\d{1,2} )?pengeluaran (?:yang )?(?:paling besar|terbesar))\b/,
  ],
  [
    "balance",
    /\b(?:(?:current |account |cash )*balances?|how much (?:money|cash) do i have|saldo|(?:uang|duit) saya (?:ada )?berapa|berapa (?:uang|duit) saya)\b/,
  ],
  [
    "spending",
    /\b(?:how much (?:did|have) i (?:spend|spent)|(?:total )?(?:spending|expenses?)|(?:total )?pengeluaran)\b/,
  ],
  [
    "income",
    /\b(?:how much (?:did|have) i (?:earn|earned|make|made)|(?:total )?income|(?:total )?(?:pemasukan|pendapatan))\b/,
  ],
  ["worth", /\b(?:net worth|total (?:assets|wealth)|total aset|kekayaan(?: bersih)?)\b/],
  ["flow", /\b(?:(?:net )?cash ?flow|arus kas(?: bersih)?)\b/],
  [
    "summary",
    /\b(?:summari[sz]e|summary|overview|ringkasan|ringkas|ringkaskan|rangkuman|rangkum|rangkumkan)\b/,
  ],
];

export function parseQuestion(text: string, now = today()): Question | null {
  if (text.length > 160) {
    return null;
  }

  const codes = [...text.matchAll(/\b[A-Z]{3}\b/g)]
    .map(match => match[0])
    .filter(code => Object.hasOwn(currencies, code));

  if (new Set(codes).size > 1) {
    return null;
  }
  let input = normalizeQuestion(text);
  const indonesian = isIndonesian(text);
  if (codes[0]) {
    input = input.replace(new RegExp(`\\b${codes[0].toLowerCase()}\\b`), " ");
  }
  const sheets = takeAllSheets(input);
  input = sheets.rest.replace(
    /\b(?:all my finances|everything|semua keuangan(?: saya)?)\b/,
    " finances ",
  );
  const dated = takePeriod(input, now);
  input = dated.rest.replace(/\s+/g, " ").trim();
  const topic = topics.find(([, pattern]) => pattern.test(input));
  if (!topic) {
    return null;
  }
  const matched = topic[1].exec(input)![0];
  if (unknownWords(input.replace(matched, " ")).length) {
    return null;
  }
  const limit = Math.min(10, Math.max(1, Number(/\d{1,2}/.exec(matched)?.[0] ?? 5)));
  return {
    topic: topic[0],
    period: dated.period ?? (topic[0] === "summary" ? "all" : now.slice(0, 7)),
    all: sheets.all,
    indonesian,
    limit,
    currency: codes[0] as Currency | undefined,
  };
}

/** Lets the server send likely reports with the first AI request, saving round trips. Comparisons get one per period. */
export function likelyReports(
  text: string,
  now = today(),
): { scope: "sheet" | "all"; periods: string[] } | null {
  const input = text.toLowerCase();
  if (
    !/\b(?:summari[sz]e|summary|overview|spend|spent|spending|expenses?|income|earn(?:ed)?|balances?|ringkas\w*|rangkum\w*|pengeluaran|pemasukan|pendapatan|saldo)\b/.test(
      input,
    )
  ) {
    return null;
  }
  // These need a search or a draft, not a period report.
  if (
    /\b(?:pdf|download|prepare|draft|record|add|save|catat|tambah|buat|unduh|week|minggu|yesterday|kemarin)\b/.test(
      input,
    )
  ) {
    return null;
  }
  const periods = new Set<string>();
  for (
    let dated = takePeriod(input, now);
    dated.period && periods.size < 3;
    dated = takePeriod(dated.rest, now)
  ) {
    periods.add(dated.period);
  }
  return {
    scope: /\ball (?:my )?sheets\b|\bsemua sheet\b/.test(input) ? "all" : "sheet",
    periods: periods.size ? [...periods] : ["all"],
  };
}

const words = {
  en: {
    through: "Balances through",
    cash: "Cash balance",
    invested: "Investments",
    owed: "Owed to you",
    income: "Income",
    gross: "Total expenses",
    spending: "Your own spending",
    flow: "Net cash flow",
    largest: "Largest expenses",
    categories: "Spending by category",
    owes: "Outstanding reimbursements",
    summary: "Summary",
    none: "Nothing recorded for this period.",
    noClaims: "Nobody owes you money.",
    noExpenses: "No expenses recorded for this period.",
    own: "your share",
    excluded: "Your own spending leaves out amounts others owe you.",
    adjusted: "Income includes positive balance updates of",
    someone: "Unnamed person",
    years: "By year",
    year: "Year",
    worth: "Net worth through",
  },
  id: {
    through: "Saldo sampai",
    cash: "Saldo kas",
    invested: "Investasi",
    owed: "Piutang Anda",
    income: "Pemasukan",
    gross: "Total pengeluaran",
    spending: "Pengeluaran pribadi",
    flow: "Arus kas bersih",
    largest: "Pengeluaran terbesar",
    categories: "Pengeluaran per kategori",
    owes: "Reimbursement yang belum dibayar",
    summary: "Ringkasan",
    none: "Tidak ada catatan untuk periode ini.",
    noClaims: "Tidak ada yang berutang kepada Anda.",
    noExpenses: "Tidak ada pengeluaran untuk periode ini.",
    own: "bagian Anda",
    excluded: "Pengeluaran pribadi tidak termasuk bagian yang akan diganti orang lain.",
    adjusted: "Pemasukan termasuk penyesuaian saldo positif sebesar",
    someone: "Tanpa nama",
    years: "Per tahun",
    year: "Tahun",
    worth: "Kekayaan bersih sampai",
  },
};

function describe(report: Report, question: Question): string {
  const t = words[question.indonesian ? "id" : "en"];
  const { topic, limit } = question;
  const nonzero = (value: { minor: string }) => value.minor !== "0";

  const sections = report.currencies
    .filter(row => !question.currency || row.currency === question.currency)
    .flatMap(row => {
      const m = row.metrics,
        lines: string[] = [];

      const add = (label: string, value: { formatted: string }) =>
        lines.push(`- ${label}: **${value.formatted}**`);

      const expenses = () =>
        row.largest_expenses
          .slice(0, limit)
          .map(
            (e, i) =>
              `${i + 1}. ${plain(e.description)}: **${e.gross_expense.formatted}** (${e.date}, ${plain(e.category)})` +
              (e.personal_spending.minor !== e.gross_expense.minor
                ? `, ${t.own} ${e.personal_spending.formatted}`
                : ""),
          );

      const categories = () =>
        row.categories.map(c => `- ${plain(c.name)}: **${c.personal_spending.formatted}**`);

      const claims = () =>
        row.outstanding_claims.map(
          c =>
            `- ${plain(c.person || t.someone)}: **${c.remaining.formatted}** (${plain(c.description)})`,
        );

      const adjustment = row.income_components.positive_cash_balance_adjustments;
      const incomeNote = nonzero(adjustment) ? ["", `${t.adjusted} ${adjustment.formatted}.`] : [];
      if (topic === "balance") {
        add(t.cash, m.cash);
        lines.push(
          ...row.accounts
            .filter(a => !a.archived || nonzero(a.balance))
            .map(a => `- ${plain(a.name)}: ${a.balance.formatted}`),
        );
      } else if (topic === "largest") {
        lines.push(...expenses());
      } else if (topic === "categories") {
        lines.push(...categories());
      } else if (topic === "claims") {
        lines.push(...claims());
      } else if (topic === "flow") {
        if (nonzero(m.income) || nonzero(m.gross) || nonzero(m.netCashFlow)) {
          add(t.flow, m.netCashFlow);
          add(t.income, m.income);
          add(t.gross, m.gross);
        }
      } else if (topic === "worth") {
        add("Total", m.totalAssets);
        add(t.cash, m.cash);
        if (nonzero(m.invested)) {
          add(t.invested, m.invested);
        }
        if (nonzero(m.receivable)) {
          add(t.owed, m.receivable);
        }
      } else if (topic === "income") {
        if (nonzero(m.income)) {
          add(t.income, m.income);
          lines.push(...incomeNote);
        }
      } else if (topic === "spending") {
        if (nonzero(m.gross)) {
          add(t.gross, m.gross);
          if (m.gross.minor !== m.spending.minor) {
            add(t.spending, m.spending);
            lines.push("", t.excluded);
          }
          const list = categories();
          if (list.length) {
            lines.push("", `**${t.categories}**`, "", ...list);
          }
        }
      } else {
        add(t.cash, m.cash);
        if (nonzero(m.invested)) {
          add(t.invested, m.invested);
        }
        if (nonzero(m.receivable)) {
          add(t.owed, m.receivable);
        }
        add(t.income, m.income);
        add(t.gross, m.gross);
        add(t.spending, m.spending);
        add(t.flow, m.netCashFlow);
        lines.push(...incomeNote);
        if (row.by_year.length > 1) {
          lines.push(
            "",
            `**${t.years}**`,
            "",
            `| ${t.year} | ${t.income} | ${t.gross} | ${t.flow} |`,
            "| --- | --- | --- | --- |",
            ...row.by_year.map(
              y =>
                `| ${y.year} | ${y.income.formatted} | ${y.gross_expenses.formatted} | ${y.net_cash_flow.formatted} |`,
            ),
          );
        }
        const top = expenses();
        if (top.length) {
          lines.push("", `**${t.largest}**`, "", ...top);
        }
      }
      return lines.length ? [`### ${row.currency}\n\n${lines.join("\n")}`] : [];
    });

  const heading = {
    summary: t.summary,
    largest: t.largest,
    balance: t.through,
    spending: t.gross,
    income: t.income,
    claims: t.owes,
    categories: t.categories,
    worth: t.worth,
    flow: t.flow,
  }[topic];

  const empty =
    topic === "claims"
      ? t.noClaims
      : ["largest", "spending", "categories"].includes(topic)
        ? t.noExpenses
        : t.none;

  return `**${heading} ${topic === "balance" || topic === "worth" ? "" : "· "}${periodLabel(question.period)}** · ${plain(report.scope)} [R1]\n\n${sections.join("\n\n") || empty}`;
}

function answerQuestion(
  workspace: Workspace,
  sheetId: string,
  text: string,
  now: string,
): AssistantResult | null {
  const question = parseQuestion(text, now);
  if (!question || !workspace.accounts.length) {
    return null;
  }
  if (
    question.currency &&
    !workspace.accounts.some(a => accountCurrency(a) === question.currency)
  ) {
    return null;
  }

  const report = financialReport(workspace, sheetId, {
    scope: question.all ? "all" : "sheet",
    period: question.period,
  });

  return {
    text: describe(report, question),
    previews: null,
    statement: null,
    downloads: [],
    changes: [],
    evidence: [
      {
        id: "R1",
        title: `Financial report · ${report.scope} · ${periodLabel(question.period)}`,
        data: report,
      },
    ],
  };
}

const tokens = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];

/** Learns from the user's own entries: past descriptions sharing words vote for their category. */
export function suggestCategory(
  workspace: Workspace,
  kind: string,
  description: string,
): string | null {
  const wanted = new Set(tokens(description)),
    votes = new Map<string, number>();

  const usable = new Set(
    workspace.categories.filter(c => !c.archived && c.applicable_kind === kind).map(c => c.id),
  );

  for (const entry of workspace.transactions) {
    if (entry.kind !== kind || !entry.category_id || !usable.has(entry.category_id)) {
      continue;
    }

    const past = new Set(tokens(entry.description)),
      shared = [...past].filter(word => wanted.has(word)).length;

    if (shared) {
      votes.set(entry.category_id, (votes.get(entry.category_id) ?? 0) + shared / past.size);
    }
  }
  const ranked = [...votes].sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((sum, [, score]) => sum + score, 0);
  // Suggest only with a clear majority; the user still reviews the draft.
  return ranked.length && ranked[0][1] / total >= 0.7 ? ranked[0][0] : null;
}

const needsAI = new RegExp(
  "[?]|\\b(?:" +
    [
      "what|which|who|when|why|how|show|find|list|berapa|apa|siapa|kapan|cari|tampilkan",
      "owes?|owed|split|share[ds]?|each|lent|lend|loan|borrow\\w*|patungan|bagi|talang\\w*|h?utang|pinjam\\w*|cicil\\w*|instal\\w*",
      "refund\\w*|cash ?back|back|sold|jual|bonus|dapat|dibayar|deposit|setor|top ?up|isi saldo|cash ?out|move[ds]?|savings?|goal|target|budget|balance|saldo",
      "and|dan|then|lalu|also|not|bukan|except|kecuali|every|tiap|setiap|monthly|weekly|bulanan|due|jatuh tempo",
      "account|akun|rekening|category|kategori|sheet|delete|hapus|remove|change|ubah|ganti|edit|correct|undo|pdf|download",
      "last|ago|tomorrow|besok|lusa|tonight|tadi|week|minggu|(?:mon|tues|wednes|thurs|fri|satur|sun)day|senin|selasa|rabu|kamis|jumat|sabtu",
    ].join("|") +
    ")\\b",
  "iu",
);

type Preview = NonNullable<AssistantResult["previews"]>[number];

const preview = (
  sheet: Workspace,
  entry: {
    kind: "income" | "expense" | "transfer";
    occurred_on: string;
    description: string;
    amount: string;
    currency: Currency;
    account_id: string | null;
    destination_account_id?: string | null;
    category_id?: string | null;
    warnings: string[];
  },
): Preview =>
  makePreviews(sheet, [
    {
      destination_account_id: null,
      category_id: null,
      notes: "",
      reimbursable: "",
      counterparty: "",
      due_on: null,
      people: [],
      custom: {},
      source: null,
      ...entry,
    },
  ])[0];

function draftTransfer(
  sheet: Workspace,
  text: string,
  preferred: Currency,
  now: string,
): Preview | null {
  const match =
    /^(?:transfer|move|pindah(?:kan)?|top ?up) (.+?) (?:from|dari) (.+?) (?:to|ke) (.+?)( today| hari ini| yesterday| kemarin)?[.!]?$/iu.exec(
      text,
    );

  if (!match) {
    return null;
  }

  const named = (name: string) =>
    sheet.accounts.filter(
      a =>
        !a.archived &&
        a.kind !== "investment" &&
        a.name.trim().toLowerCase() === name.trim().toLowerCase(),
    );

  const from = named(match[2]),
    to = named(match[3]);

  if (from.length !== 1 || to.length !== 1 || from[0].id === to[0].id) {
    return null;
  }
  let value;
  try {
    value = amountFrom(match[1], accountCurrency(from[0]) ?? preferred);
  } catch {
    return null;
  }
  if (value.token.trim() !== match[1].trim()) {
    return null;
  }

  const day = /yesterday|kemarin/i.test(match[4] ?? "")
    ? new Date(Date.parse(now + "T00:00:00Z") - 86_400_000).toISOString().slice(0, 10)
    : now;

  const draft = preview(sheet, {
    kind: "transfer",
    occurred_on: day,
    description: `Transfer to ${to[0].name}`.slice(0, 240),
    amount: value.amount,
    currency: value.currency,
    account_id: from[0].id,
    destination_account_id: to[0].id,
    warnings: match[4] ? [] : ["No date was given, so this uses today."],
  });

  return Object.keys(draft.errors).length ? null : draft;
}

function draftEntry(
  sheet: Workspace,
  text: string,
  preferred: Currency,
  now: string,
): Preview | null {
  if (text.length > 160 || needsAI.test(text)) {
    return null;
  }
  // Require wording or an amount format that clearly describes money.
  if (
    !/\b(?:beli|bayar|spent|paid|bought|received|earned|terima|gaji|salary)\b|\d\s*(?:k|rb|ribu|jt|juta)\b|\brp\b|\brp\d/iu.test(
      text,
    ) &&
    !Object.keys(currencies).some(code => new RegExp(`\\b${code}\\b`).test(text))
  ) {
    return null;
  }
  let quick, dated;
  try {
    quick = quickEntry(sheet, text, preferred, now);
    // Parse against another day: only an entry without its own date moves with it.
    dated =
      /\b(?:today|hari ini|yesterday|kemarin)\b/iu.test(text) ||
      quickEntry(sheet, text, preferred, "2001-01-01").draft.occurred_on !== "2001-01-01";
  } catch {
    return null;
  }
  const { draft, currency } = quick;
  // An unmatched "from X" may name an account we do not know, so do not guess.
  if (
    !draft.description ||
    /\b(?:from|via|using|with|pakai|dari|lewat)\b/iu.test(draft.description)
  ) {
    return null;
  }
  const warnings: string[] = [];
  if (!dated) {
    warnings.push("No date was given, so this uses today.");
  }
  if (!draft.account_id) {
    if (
      !sheet.accounts.some(
        a => !a.archived && a.kind !== "investment" && accountCurrency(a) === currency,
      )
    ) {
      return null;
    }
    warnings.push("Choose the account for this entry.");
  }
  const category_id = draft.category_id ?? suggestCategory(sheet, draft.kind, draft.description);
  if (category_id && !draft.category_id) {
    warnings.push("Category suggested from your earlier entries.");
  }

  const result = preview(sheet, {
    kind: draft.kind as "income" | "expense",
    occurred_on: draft.occurred_on,
    description: draft.description,
    amount: draft.amount,
    currency,
    account_id: draft.account_id || null,
    category_id,
    warnings,
  });

  return Object.keys(result.errors).some(field => field !== "account_id" || draft.account_id)
    ? null
    : result;
}

function draftEntries(
  sheet: Workspace,
  text: string,
  preferred: Currency,
  now: string,
): AssistantResult | null {
  if (activeFields(sheet).some(field => field.required)) {
    return null;
  }

  const lines = text
    .split("\n")
    .map(line => line.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/, "").trim())
    .filter(Boolean);

  if (!lines.length || lines.length > 30) {
    return null;
  }
  const previews: Preview[] = [];
  for (const line of lines) {
    // One unclear line sends the whole message to the AI, so nothing is dropped.
    const draft =
      draftTransfer(sheet, line, preferred, now) ?? draftEntry(sheet, line, preferred, now);

    if (!draft) {
      return null;
    }
    previews.push(draft);
  }
  const needsAccount = previews.some(p => !p.draft.account_id);
  return {
    text: draftReply(isIndonesian(text), previews.length, needsAccount),
    previews,
    statement: null,
    evidence: [],
    downloads: [],
    changes: [],
  };
}

export function draftReply(indonesian: boolean, count: number, needsAccount = false) {
  if (indonesian) {
    return `${count === 1 ? "Draf" : `${count} draf`} siap. ${needsAccount ? "Pilih akunnya di area review" : "Periksa detailnya di area review"}, lalu kirim untuk menyimpan.`;
  }
  return `I prepared ${count === 1 ? "a draft" : `${count} drafts`}. ${needsAccount ? "Choose the account in the review area" : "Check the details in the review area"}, then submit to save.`;
}

export function quickReply(
  workspace: Workspace,
  sheetId: string,
  text: string,
  preferred: Currency,
  { hasDrafts = false, now = today() } = {},
): AssistantResult | null {
  const input = text.trim();
  try {
    return (
      smallTalk(input) ??
      answerQuestion(workspace, sheetId, input, now) ??
      lookupAnswer(workspace, sheetId, input, now) ??
      (hasDrafts ? null : draftEntries(workspaceForBook(workspace, sheetId), input, preferred, now))
    );
  } catch {
    return null;
  }
}

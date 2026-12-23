import { accountCurrency, activeFields, currencies, periodLabel, shiftMonth, today, workspaceForBook, type Currency, type Workspace } from "./ledger.ts";
import type { AssistantResult } from "./ai-contract.ts";
import { financialReport, makePreviews } from "./ai-finance.ts";
import { quickEntry } from "./quick-entry.ts";

// Answers routine requests in code. Anything not fully understood returns null and goes to the AI.
type Topic = "summary" | "largest" | "balance" | "spending" | "income" | "claims" | "categories";
type Question = { topic: Topic; period: string; all: boolean; indonesian: boolean; limit: number; currency?: Currency };
type Report = ReturnType<typeof financialReport>;

const months = ["jan|january|januari", "feb|february|februari", "mar|march|maret", "apr|april", "may|mei", "jun|june|juni", "jul|july|juli",
  "aug|august|agu|agt|agustus", "sep|sept|september", "oct|october|okt|oktober", "nov|november", "dec|december|des|desember"];
const topics: [Topic, RegExp][] = [
  ["claims", /\b(?:who (?:still )?owes me(?: money)?|(?:outstanding|unpaid|open) (?:reimbursements?|claims?)|siapa (?:saja )?yang (?:masih )?(?:berutang|berhutang|utang|hutang)(?: (?:ke|sama) saya)?)\b/],
  ["categories", /\b(?:(?:spending|expenses?) (?:by|per) category|pengeluaran (?:per|berdasarkan) kategori)\b/],
  ["largest", /\b(?:(?:largest|biggest|highest|top)(?: \d{1,2})? (?:expenses?|spending|purchases?)|(?:\d{1,2} )?pengeluaran (?:yang )?(?:paling besar|terbesar))\b/],
  ["balance", /\b(?:(?:current |account |cash )*balances?|how much (?:money|cash) do i have|saldo|(?:uang|duit) saya (?:ada )?berapa|berapa (?:uang|duit) saya)\b/],
  ["spending", /\b(?:how much (?:did|have) i (?:spend|spent)|(?:total )?(?:spending|expenses?)|(?:total )?pengeluaran)\b/],
  ["income", /\b(?:how much (?:did|have) i (?:earn|earned|make|made)|(?:total )?income|(?:total )?(?:pemasukan|pendapatan))\b/],
  ["summary", /\b(?:summari[sz]e|summary|overview|ringkasan|ringkas|ringkaskan|rangkuman|rangkum|rangkumkan)\b/],
];
const filler = new Set(("show me my what what's whats is are was were the a of for in on do i have please can could you give tell now "
  + "tolong coba tampilkan lihat berapa apa saya aku ku gue di pada untuk selama yang saat sekarang dong ya finances finance keuangan total from").split(" "));
const indonesianWords = /\b(?:saldo|pengeluaran|pemasukan|pendapatan|ringkas\w*|rangkum\w*|berapa|siapa|bulan|tahun|keuangan|tolong|tampilkan)\b/;

function takePeriod(input: string, now: string): { rest: string; period?: string } {
  const month = now.slice(0, 7), year = now.slice(0, 4);
  const fixed: [RegExp, string][] = [
    [/\b(?:(?:from|since) (?:the )?(?:first (?:recorded )?day|beginning|start)|all[ -]time|all (?:saved )?history|(?:dari|sejak) (?:awal|hari pertama)|sepanjang waktu|semua waktu)\b/, "all"],
    [/\b(?:this month|bulan ini)\b/, month], [/\b(?:last month|previous month|bulan lalu|bulan kemarin)\b/, shiftMonth(month, -1)],
    [/\b(?:this year|tahun ini)\b/, year], [/\b(?:last year|previous year|tahun lalu|tahun kemarin)\b/, String(Number(year) - 1)],
    [/\b(?:right now|today's|currently)\b/, month],
  ];
  for (const [pattern, period] of fixed) if (pattern.test(input)) return { rest: input.replace(pattern, " "), period };
  const named = new RegExp(`\\b(?:bulan )?(${months.join("|")})(?: ((?:19|20|21)\\d{2}))?\\b`).exec(input);
  if (named) {
    const number = String(months.findIndex(names => names.split("|").includes(named[1])) + 1).padStart(2, "0");
    // A month without a year means the latest one that has started.
    const guess = `${named[2] ?? year}-${number}`;
    return { rest: input.replace(named[0], " "), period: !named[2] && guess > month ? `${Number(year) - 1}-${number}` : guess };
  }
  const numeric = /\b(?:tahun )?((?:19|20|21)\d{2}(?:-(?:0[1-9]|1[0-2]))?)\b(?!-)/.exec(input);
  return numeric ? { rest: input.replace(numeric[0], " "), period: numeric[1] } : { rest: input };
}

export function parseQuestion(text: string, now = today()): Question | null {
  if (text.length > 160) return null;
  const codes = [...text.matchAll(/\b[A-Z]{3}\b/g)].map(match => match[0]).filter(code => Object.hasOwn(currencies, code));
  if (new Set(codes).size > 1) return null;
  let input = text.toLowerCase().replace(/[’`]/g, "'").replace(/[?!.,:;"()]/g, " ").replace(/\s+/g, " ").trim();
  const indonesian = indonesianWords.test(input);
  if (codes[0]) input = input.replace(new RegExp(`\\b${codes[0].toLowerCase()}\\b`), " ");
  let all = false;
  input = input.replace(/\b(?:(?:across |in |for )?all (?:my )?sheets|(?:di )?semua sheet)\b/, () => { all = true; return " "; })
    .replace(/\b(?:all my finances|everything|semua keuangan(?: saya)?)\b/, " finances ");
  const dated = takePeriod(input, now);
  input = dated.rest.replace(/\s+/g, " ").trim();
  const topic = topics.find(([, pattern]) => pattern.test(input));
  if (!topic) return null;
  const matched = topic[1].exec(input)![0];
  const leftover = input.replace(matched, " ").split(" ").filter(word => word && !filler.has(word));
  if (leftover.length) return null;
  const limit = Math.min(10, Math.max(1, Number(/\d{1,2}/.exec(matched)?.[0] ?? 5)));
  return { topic: topic[0], period: dated.period ?? (topic[0] === "summary" ? "all" : now.slice(0, 7)), all, indonesian, limit, currency: codes[0] as Currency | undefined };
}

/** Lets the server send likely reports with the first AI request, saving round trips. Comparisons get one per period. */
export function likelyReports(text: string, now = today()): { scope: "sheet" | "all"; periods: string[] } | null {
  const input = text.toLowerCase();
  if (!/\b(?:summari[sz]e|summary|overview|spend|spent|spending|expenses?|income|earn(?:ed)?|balances?|ringkas\w*|rangkum\w*|pengeluaran|pemasukan|pendapatan|saldo)\b/.test(input)) return null;
  // These need a search or a draft, not a period report.
  if (/\b(?:pdf|download|prepare|draft|record|add|save|catat|tambah|buat|unduh|week|minggu|yesterday|kemarin)\b/.test(input)) return null;
  const periods = new Set<string>();
  for (let dated = takePeriod(input, now); dated.period && periods.size < 3; dated = takePeriod(dated.rest, now)) periods.add(dated.period);
  return { scope: /\ball (?:my )?sheets\b|\bsemua sheet\b/.test(input) ? "all" : "sheet", periods: periods.size ? [...periods] : ["all"] };
}

const words = {
  en: { through: "Balances through", cash: "Cash balance", invested: "Investments", owed: "Owed to you", income: "Income", gross: "Total expenses", spending: "Your own spending", flow: "Net cash flow",
    largest: "Largest expenses", categories: "Spending by category", owes: "Outstanding reimbursements", summary: "Summary", none: "Nothing recorded for this period.", noClaims: "Nobody owes you money.", noExpenses: "No expenses recorded for this period.",
    own: "your share", excluded: "Your own spending leaves out amounts others owe you.", adjusted: "Income includes positive balance updates of", someone: "Unnamed person", years: "By year", year: "Year" },
  id: { through: "Saldo sampai", cash: "Saldo kas", invested: "Investasi", owed: "Piutang Anda", income: "Pemasukan", gross: "Total pengeluaran", spending: "Pengeluaran pribadi", flow: "Arus kas bersih",
    largest: "Pengeluaran terbesar", categories: "Pengeluaran per kategori", owes: "Reimbursement yang belum dibayar", summary: "Ringkasan", none: "Tidak ada catatan untuk periode ini.", noClaims: "Tidak ada yang berutang kepada Anda.", noExpenses: "Tidak ada pengeluaran untuk periode ini.",
    own: "bagian Anda", excluded: "Pengeluaran pribadi tidak termasuk bagian yang akan diganti orang lain.", adjusted: "Pemasukan termasuk penyesuaian saldo positif sebesar", someone: "Tanpa nama", years: "Per tahun", year: "Tahun" },
};
// Record names are data, so they must not change the reply's formatting.
const plain = (value: string) => value.replace(/\s+/g, " ").replace(/([\\`*_[\]<>|#~])/g, "\\$1");

function describe(report: Report, question: Question): string {
  const t = words[question.indonesian ? "id" : "en"];
  const { topic, limit } = question;
  const nonzero = (value: { minor: string }) => value.minor !== "0";
  const sections = report.currencies.filter(row => !question.currency || row.currency === question.currency).flatMap(row => {
    const m = row.metrics, lines: string[] = [];
    const add = (label: string, value: { formatted: string }) => lines.push(`- ${label}: **${value.formatted}**`);
    const expenses = () => row.largest_expenses.slice(0, limit).map((e, i) => `${i + 1}. ${plain(e.description)}: **${e.gross_expense.formatted}** (${e.date}, ${plain(e.category)})`
      + (e.personal_spending.minor !== e.gross_expense.minor ? `, ${t.own} ${e.personal_spending.formatted}` : ""));
    const categories = () => row.categories.map(c => `- ${plain(c.name)}: **${c.personal_spending.formatted}**`);
    const claims = () => row.outstanding_claims.map(c => `- ${plain(c.person || t.someone)}: **${c.remaining.formatted}** (${plain(c.description)})`);
    const adjustment = row.income_components.positive_cash_balance_adjustments;
    const incomeNote = nonzero(adjustment) ? ["", `${t.adjusted} ${adjustment.formatted}.`] : [];
    if (topic === "balance") {
      add(t.cash, m.cash);
      lines.push(...row.accounts.filter(a => !a.archived || nonzero(a.balance)).map(a => `- ${plain(a.name)}: ${a.balance.formatted}`));
    } else if (topic === "largest") lines.push(...expenses());
    else if (topic === "categories") lines.push(...categories());
    else if (topic === "claims") lines.push(...claims());
    else if (topic === "income") { if (nonzero(m.income)) { add(t.income, m.income); lines.push(...incomeNote); } }
    else if (topic === "spending") {
      if (nonzero(m.gross)) {
        add(t.gross, m.gross);
        if (m.gross.minor !== m.spending.minor) { add(t.spending, m.spending); lines.push("", t.excluded); }
        const list = categories(); if (list.length) lines.push("", `**${t.categories}**`, "", ...list);
      }
    } else {
      add(t.cash, m.cash); if (nonzero(m.invested)) add(t.invested, m.invested); if (nonzero(m.receivable)) add(t.owed, m.receivable);
      add(t.income, m.income); add(t.gross, m.gross); add(t.spending, m.spending); add(t.flow, m.netCashFlow); lines.push(...incomeNote);
      if (row.by_year.length > 1) lines.push("", `**${t.years}**`, "", `| ${t.year} | ${t.income} | ${t.gross} | ${t.flow} |`, "| --- | --- | --- | --- |",
        ...row.by_year.map(y => `| ${y.year} | ${y.income.formatted} | ${y.gross_expenses.formatted} | ${y.net_cash_flow.formatted} |`));
      const top = expenses(); if (top.length) lines.push("", `**${t.largest}**`, "", ...top);
    }
    return lines.length ? [`### ${row.currency}\n\n${lines.join("\n")}`] : [];
  });
  const heading = { summary: t.summary, largest: t.largest, balance: t.through, spending: t.gross, income: t.income, claims: t.owes, categories: t.categories }[topic];
  const empty = topic === "claims" ? t.noClaims : ["largest", "spending", "categories"].includes(topic) ? t.noExpenses : t.none;
  return `**${heading} ${topic === "balance" ? "" : "· "}${periodLabel(question.period)}** · ${plain(report.scope)} [R1]\n\n${sections.join("\n\n") || empty}`;
}

function answerQuestion(workspace: Workspace, sheetId: string, text: string, now: string): AssistantResult | null {
  const question = parseQuestion(text, now);
  if (!question || !workspace.accounts.length) return null;
  if (question.currency && !workspace.accounts.some(a => accountCurrency(a) === question.currency)) return null;
  const report = financialReport(workspace, sheetId, { scope: question.all ? "all" : "sheet", period: question.period });
  return { text: describe(report, question), previews: null, statement: null, downloads: [], changes: [],
    evidence: [{ id: "R1", title: `Financial report · ${report.scope} · ${periodLabel(question.period)}`, data: report }] };
}

const tokens = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];
/** Learns from the user's own entries: past descriptions sharing words vote for their category. */
export function suggestCategory(workspace: Workspace, kind: string, description: string): string | null {
  const wanted = new Set(tokens(description)), votes = new Map<string, number>();
  const usable = new Set(workspace.categories.filter(c => !c.archived && c.applicable_kind === kind).map(c => c.id));
  for (const entry of workspace.transactions) {
    if (entry.kind !== kind || !entry.category_id || !usable.has(entry.category_id)) continue;
    const past = new Set(tokens(entry.description)), shared = [...past].filter(word => wanted.has(word)).length;
    if (shared) votes.set(entry.category_id, (votes.get(entry.category_id) ?? 0) + shared / past.size);
  }
  const ranked = [...votes].sort((a, b) => b[1] - a[1]);
  const total = ranked.reduce((sum, [, score]) => sum + score, 0);
  // Suggest only with a clear majority; the user still reviews the draft.
  return ranked.length && ranked[0][1] / total >= 0.7 ? ranked[0][0] : null;
}

const needsAI = new RegExp("[?\\n]|\\b(?:" + ["what|which|who|when|why|how|show|find|list|berapa|apa|siapa|kapan|cari|tampilkan",
  "owes?|owed|split|share[ds]?|each|lent|lend|loan|borrow\\w*|patungan|bagi|talang\\w*|h?utang|pinjam\\w*|cicil\\w*|instal\\w*",
  "refund\\w*|cash ?back|back|sold|jual|bonus|dapat|dibayar|deposit|setor|top ?up|isi saldo|cash ?out|move[ds]?|savings?|goal|target|budget|balance|saldo",
  "and|dan|then|lalu|also|not|bukan|except|kecuali|every|tiap|setiap|monthly|weekly|bulanan|due|jatuh tempo",
  "account|akun|rekening|category|kategori|sheet|delete|hapus|remove|change|ubah|ganti|edit|correct|undo|pdf|download",
  "last|ago|tomorrow|besok|lusa|tonight|tadi|week|minggu|(?:mon|tues|wednes|thurs|fri|satur|sun)day|senin|selasa|rabu|kamis|jumat|sabtu"].join("|") + ")\\b", "iu");

function draftEntry(sheet: Workspace, text: string, preferred: Currency, now: string): AssistantResult | null {
  if (text.length > 160 || needsAI.test(text) || activeFields(sheet).some(field => field.required)) return null;
  // Require wording or an amount format that clearly describes money.
  if (!/\b(?:beli|bayar|spent|paid|bought|received|earned|terima|gaji|salary)\b|\d\s*(?:k|rb|ribu|jt|juta)\b|\brp\b|\brp\d/iu.test(text) && !Object.keys(currencies).some(code => new RegExp(`\\b${code}\\b`).test(text))) return null;
  let quick;
  try { quick = quickEntry(sheet, text, preferred, now); } catch { return null; }
  const { draft, currency } = quick;
  // An unmatched "from X" may name an account we do not know, so do not guess.
  if (!draft.account_id || !draft.description || /\b(?:from|via|using|with|pakai|dari|lewat)\b/iu.test(draft.description)) return null;
  const warnings: string[] = [];
  // Parse against another day: only an entry without its own date moves with it.
  const dated = /\b(?:today|hari ini|yesterday|kemarin)\b/iu.test(text) || quickEntry(sheet, text, preferred, "2001-01-01").draft.occurred_on !== "2001-01-01";
  if (!dated) warnings.push("No date was given, so this uses today.");
  const category_id = draft.category_id ?? suggestCategory(sheet, draft.kind, draft.description);
  if (category_id && !draft.category_id) warnings.push("Category suggested from your earlier entries.");
  const [preview] = makePreviews(sheet, [{ kind: draft.kind as "income" | "expense", occurred_on: draft.occurred_on, description: draft.description, amount: draft.amount, currency,
    account_id: draft.account_id, destination_account_id: null, category_id, notes: "", reimbursable: "", counterparty: "", due_on: null, people: [], custom: {}, source: null, warnings }]);
  if (Object.keys(preview.errors).length) return null;
  const indonesian = /\b(?:beli|bayar|terima|gaji|kemarin|hari ini|pakai|dari|lewat|rb|ribu|jt|juta)\b|\d(?:rb|jt)\b/iu.test(text);
  return { text: indonesian ? "Draf siap. Periksa detailnya di area review, lalu kirim untuk menyimpan." : "I prepared a draft. Check the details in the review area, then submit it to save.",
    previews: [preview], statement: null, evidence: [], downloads: [], changes: [] };
}

export function quickReply(workspace: Workspace, sheetId: string, text: string, preferred: Currency, { hasDrafts = false, now = today() } = {}): AssistantResult | null {
  const input = text.trim();
  try { return answerQuestion(workspace, sheetId, input, now) ?? (hasDrafts ? null : draftEntry(workspaceForBook(workspace, sheetId), input, preferred, now)); }
  catch { return null; }
}

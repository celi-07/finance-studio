import { shiftMonth } from "./ledger.ts";

// Shared wording rules for the instant answers.
const months = [
  "jan|january|januari",
  "feb|february|februari",
  "mar|march|maret",
  "apr|april",
  "may|mei",
  "jun|june|juni",
  "jul|july|juli",
  "aug|august|agu|agt|agustus",
  "sep|sept|september",
  "oct|october|okt|oktober",
  "nov|november",
  "dec|december|des|desember",
];

const filler = new Set(
  (
    "show me my what what's whats is are was were the a of for in on do i have please can could you give tell now " +
    "tolong coba tampilkan lihat berapa apa saya aku ku gue di pada untuk selama yang saat sekarang dong ya finances finance keuangan total from is it"
  ).split(" "),
);

/** Words we do not understand. Any left over means the question goes to the AI. */
export const unknownWords = (input: string) =>
  input.split(" ").filter(word => word && !filler.has(word));

const indonesianWords =
  /\b(?:saya|aku|yang|dan|untuk|dengan|dari|pada|berapa|kenapa|mengapa|bagaimana|gimana|apa|apakah|siapa|kapan|tidak|nggak|bukan|sudah|belum|ini|itu|bulan|tahun|minggu|hari|kemarin|saldo|pengeluaran|pemasukan|pendapatan|ringkas\w*|rangkum\w*|keuangan|tolong|tampilkan|lihat|buat|buatkan|catat|bandingkan|transaksi|tabungan|beli|bayar|terima|gaji|pakai|lewat|rb|ribu|jt|juta|halo)\b|\d(?:rb|jt)\b/gi;

const englishWords =
  /\b(?:the|my|is|are|was|did|do|does|how|what|why|who|when|and|of|for|with|from|than|this|that|last|month|year|please|show|spend|spent|spending|expenses?|income|paid|bought|owes?|should|can|could|would|i|me|a|an|set|up|add|create|make|record|savings?|goal|called|named|today|yesterday|on|in|to|have|lunch|dinner|coffee)\b/gi;

export const isIndonesian = (text: string) =>
  (text.match(indonesianWords)?.length ?? 0) > (text.match(englishWords)?.length ?? 0);

export const normalizeQuestion = (text: string) =>
  text
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[?!.,:;"()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function takeAllSheets(input: string) {
  let all = false;

  const rest = input
    .replace(/\b(?:(?:across |in |for )?all (?:my )?sheets|(?:di )?semua sheet)\b/, () => {
      all = true;
      return " ";
    })
    .replace(/\s+/g, " ")
    .trim();

  return { rest, all };
}

export function takePeriod(input: string, now: string): { rest: string; period?: string } {
  const month = now.slice(0, 7),
    year = now.slice(0, 4);

  const fixed: [RegExp, string][] = [
    [
      /\b(?:(?:from|since) (?:the )?(?:first (?:recorded )?day|beginning|start)|all[ -]time|all (?:saved )?history|(?:dari|sejak) (?:awal|hari pertama)|sepanjang waktu|semua waktu)\b/,
      "all",
    ],
    [/\b(?:this month|bulan ini)\b/, month],
    [/\b(?:last month|previous month|bulan lalu|bulan kemarin)\b/, shiftMonth(month, -1)],
    [/\b(?:this year|tahun ini)\b/, year],
    [/\b(?:last year|previous year|tahun lalu|tahun kemarin)\b/, String(Number(year) - 1)],
    [/\b(?:right now|today's|currently)\b/, month],
  ];

  for (const [pattern, period] of fixed) {
    if (pattern.test(input)) {
      return { rest: input.replace(pattern, " "), period };
    }
  }

  const named = new RegExp(`\\b(?:bulan )?(${months.join("|")})(?: ((?:19|20|21)\\d{2}))?\\b`).exec(
    input,
  );

  if (named) {
    const number = String(
      months.findIndex(names => names.split("|").includes(named[1])) + 1,
    ).padStart(2, "0");

    // A month without a year means the latest one that has started.
    const guess = `${named[2] ?? year}-${number}`;
    return {
      rest: input.replace(named[0], " "),
      period: !named[2] && guess > month ? `${Number(year) - 1}-${number}` : guess,
    };
  }
  const numeric = /\b(?:tahun )?((?:19|20|21)\d{2}(?:-(?:0[1-9]|1[0-2]))?)\b(?!-)/.exec(input);
  return numeric ? { rest: input.replace(numeric[0], " "), period: numeric[1] } : { rest: input };
}

// Record names are data, so they must not change the reply's formatting.
export const plain = (value: string) =>
  value.replace(/\s+/g, " ").replace(/([\\`*_[\]<>|#~])/g, "\\$1");

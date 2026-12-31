import {
  accountCurrency,
  accountName,
  categoryName,
  dayLabel,
  money,
  monthLabel,
  periodLabel,
  periodReport,
  today,
  workspaceForBook,
  type Currency,
  type Entry,
  type Workspace,
} from "./ledger.ts";
import type { AssistantResult } from "./ai-contract.ts";
import {
  isIndonesian,
  normalizeQuestion,
  plain,
  takeAllSheets,
  takePeriod,
  unknownWords,
} from "./quick-text.ts";

// Lookups that need more than one period report. Like the other instant answers, unclear wording returns null.
type Context = {
  workspace: Workspace;
  scopeName: string;
  currencies: Currency[];
  now: string;
  id: boolean;
};

const reply = (text: string, title?: string, data?: Record<string, unknown>): AssistantResult => ({
  text,
  previews: null,
  statement: null,
  downloads: [],
  changes: [],
  evidence: title && data ? [{ id: "R1", title, data }] : [],
});

const amount = (value: number, currency: Currency) => ({
  minor: String(value),
  formatted: money(value, currency),
});

const sum = <T>(rows: T[], value: (row: T) => number) =>
  rows.reduce((total, row) => total + value(row), 0);

const shiftDay = (day: string, delta: number) =>
  new Date(Date.parse(day + "T00:00:00Z") + delta * 86_400_000).toISOString().slice(0, 10);

function takeRange(input: string, now: string): { rest: string; from: string; to: string } | null {
  const weekday = (new Date(now + "T00:00:00Z").getUTCDay() + 6) % 7,
    monday = shiftDay(now, -weekday);

  const ranges: [RegExp, string, string][] = [
    [/\b(?:this week|minggu ini)\b/, monday, now],
    [
      /\b(?:last week|previous week|minggu lalu|minggu kemarin)\b/,
      shiftDay(monday, -7),
      shiftDay(monday, -1),
    ],
    [/\b(?:today|hari ini)\b/, now, now],
    [/\b(?:yesterday|(?<!bulan |tahun )kemarin)\b/, shiftDay(now, -1), shiftDay(now, -1)],
  ];

  for (const [pattern, from, to] of ranges) {
    if (pattern.test(input)) {
      return { rest: input.replace(pattern, " ").trim(), from, to };
    }
  }

  const days = /\b(?:(?:in )?(?:the )?(?:last|past) (\d{1,2}) days|(\d{1,2}) hari terakhir)\b/.exec(
    input,
  );

  const count = Number(days?.[1] ?? days?.[2]);
  return days && count > 0
    ? { rest: input.replace(days[0], " ").trim(), from: shiftDay(now, 1 - count), to: now }
    : null;
}

const spendWords =
  /\b(?:how much (?:did|have) i (?:spend|spent)|(?:total )?(?:spending|expenses?)|(?:total )?pengeluaran|berapa (?:saya )?(?:habis|keluar))\b/;

const incomeWords =
  /\b(?:how much (?:did|have) i (?:earn|earned|make|made)|(?:total )?income|(?:total )?(?:pemasukan|pendapatan))\b/;

function rangeAnswer({ workspace, scopeName, currencies, now, id }: Context, input: string) {
  const range = takeRange(input, now);
  if (!range) {
    return null;
  }

  const income = incomeWords.test(range.rest),
    words = income ? incomeWords : spendWords;

  if (!words.test(range.rest) || unknownWords(range.rest.replace(words, " ")).length) {
    return null;
  }
  const within = (day: string) => day >= range.from && day <= range.to;

  const rows = currencies.flatMap(currency => {
    // Reuse the ledger's own rules for linked deposits and balance updates.
    const report = periodReport(workspace, "all", currency);

    const entries = report.entries.filter(
      e => e.kind === (income ? "income" : "expense") && within(e.occurred_on),
    );

    const updates = sum(
      report.adjustments.filter(a => !a.investment && within(a.update.recorded_on)),
      a => Math.max(0, income ? a.difference : -a.difference),
    );

    const total = sum(entries, e => e.amount_minor) + updates;
    return total
      ? [
          {
            currency,
            entries,
            total,
            updates,
            own: sum(entries, e => e.amount_minor - e.reimbursable_minor) + updates,
          },
        ]
      : [];
  });

  const when =
    range.from === range.to
      ? dayLabel(range.from)
      : `${dayLabel(range.from)} – ${dayLabel(range.to)}`;

  const label = income
    ? id
      ? "Pemasukan"
      : "Income"
    : id
      ? "Total pengeluaran"
      : "Total expenses";

  const body = rows.map(row =>
    [
      `### ${row.currency}`,
      "",
      `- ${label}: **${money(row.total, row.currency)}**`,
      ...(row.own !== row.total && !income
        ? [
            `- ${id ? "Pengeluaran pribadi" : "Your own spending"}: **${money(row.own, row.currency)}**`,
          ]
        : []),
      ...(row.updates
        ? [
            `- ${id ? "Termasuk penyesuaian saldo" : "Includes balance updates"}: ${money(row.updates, row.currency)}`,
          ]
        : []),
      "",
      ...listEntries(workspace, row.entries.slice(0, 5), row.currency),
      ...(row.entries.length > 5
        ? [
            "",
            id
              ? `Menampilkan 5 dari ${row.entries.length} transaksi.`
              : `Showing 5 of ${row.entries.length} entries.`,
          ]
        : []),
    ].join("\n"),
  );

  return reply(
    `**${label} · ${when}** · ${plain(scopeName)} [R1]\n\n${body.join("\n\n") || (id ? "Tidak ada catatan untuk periode ini." : "Nothing recorded for this period.")}`,
    `${income ? "Income" : "Expenses"} · ${when}`,
    {
      scope: scopeName,
      from: range.from,
      to: range.to,
      totals: rows.map(row => ({
        currency: row.currency,
        total: amount(row.total, row.currency),
        entries: row.entries.length,
      })),
    },
  );
}

function listEntries(workspace: Workspace, entries: Entry[], currency: Currency) {
  return entries.map(
    e =>
      `- ${e.occurred_on} · ${plain(e.description || "—")}: ${money(e.amount_minor, currency)} (${plain(categoryName(workspace, e.category_id))})`,
  );
}

const vague =
  /^(?:average|avg|each|every|week\w*|month\w*|day|days|daily|year\w*|and|or|besides|except|excluding|without|not|total|everything|anything|stuff|things?|card|cash|it|that|this|them|him|her|me|myself|most|least|dan|atau|kecuali|selain|setiap|tiap|rata|hari|semua|apa|between|before|after|since|until|from|via|using|with|pakai|dari|by|per|than|more|less|in|at|to)$/;

const words = (text: string) =>
  (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).map(word =>
    word.length > 3 ? word.replace(/s$/, "") : word,
  );

function subjectAnswer({ workspace, scopeName, currencies, now, id }: Context, input: string) {
  const range = takeRange(input, now),
    dated = range ? { rest: range.rest, period: undefined } : takePeriod(input, now);

  const match =
    /^(?:how much (?:did|have) i (?:spend|spent) (?:on|for)|(?:show |what are |what is |what's )?(?:my )?(?:total )?(?:spending|expenses?) (?:on|for)|(?:berapa )?(?:total )?pengeluaran (?:saya |ku )?(?:untuk|buat)|berapa (?:saya )?(?:habis|keluar) (?:untuk|buat)) (.+)$/.exec(
      dated.rest.replace(/\s+/g, " ").trim(),
    );

  const subject = match?.[1]
    .replace(/^(?:the|my) /, "")
    .replace(/ (?:saya|ku|in|on|for|pada|di|please|dong|ya)$/, "")
    .trim();

  if (
    !subject ||
    subject.split(" ").length > 3 ||
    !/^[\p{L}\p{N} &-]+$/u.test(subject) ||
    subject.split(" ").some(word => vague.test(word))
  ) {
    return null;
  }

  const wanted = words(subject),
    period = dated.period ?? now.slice(0, 7);

  const category = workspace.categories
    .filter(c => c.applicable_kind === "expense" && c.name.trim().toLowerCase() === subject)
    .map(c => c.id);

  const matches = (e: Entry) =>
    category.length
      ? category.includes(e.category_id ?? "")
      : wanted.every(word =>
          words(e.description + " " + categoryName(workspace, e.category_id)).includes(word),
        );

  const rows = currencies.flatMap(currency => {
    const entries = periodReport(workspace, range ? "all" : period, currency).entries.filter(
      e =>
        e.kind === "expense" &&
        (!range || (e.occurred_on >= range.from && e.occurred_on <= range.to)) &&
        matches(e),
    );

    return entries.length
      ? [
          {
            currency,
            entries,
            total: sum(entries, e => e.amount_minor),
            own: sum(entries, e => e.amount_minor - e.reimbursable_minor),
          },
        ]
      : [];
  });

  // Nothing found may mean different wording, such as "food" for a Meals category. The AI can work that out.
  if (!rows.length) {
    return null;
  }

  const when = range
    ? range.from === range.to
      ? dayLabel(range.from)
      : `${dayLabel(range.from)} – ${dayLabel(range.to)}`
    : periodLabel(period);

  const body = rows.map(row =>
    [
      `### ${row.currency}`,
      "",
      `- Total: **${money(row.total, row.currency)}** (${row.entries.length} ${id ? "transaksi" : row.entries.length === 1 ? "entry" : "entries"})`,
      ...(row.own !== row.total
        ? [`- ${id ? "Bagian Anda" : "Your share"}: **${money(row.own, row.currency)}**`]
        : []),
      "",
      ...listEntries(workspace, row.entries.slice(0, 5), row.currency),
    ].join("\n"),
  );

  const basis = category.length
    ? id
      ? `Semua pengeluaran dalam kategori “${plain(subject)}”.`
      : `All expenses in the “${plain(subject)}” category.`
    : id
      ? `Hanya pengeluaran yang deskripsi atau kategorinya memuat “${plain(subject)}”.`
      : `Only expenses whose description or category contains “${plain(subject)}”.`;

  return reply(
    `**${plain(subject)} · ${when}** · ${plain(scopeName)} [R1]\n\n${body.join("\n\n")}\n\n${basis}`,
    `Expenses matching “${subject}” · ${when}`,
    {
      scope: scopeName,
      period: when,
      matching: subject,
      totals: rows.map(row => ({
        currency: row.currency,
        total: amount(row.total, row.currency),
        your_share: amount(row.own, row.currency),
        entries: row.entries.length,
      })),
    },
  );
}

function accountAnswer({ workspace, scopeName, now, id }: Context, input: string) {
  const match =
    /^(?:(?:what is|what's|show|berapa) )?(?:me )?(?:my |the )?(?:(?:current )?(?:balance|saldo) (?:(?:of|in|on|for|di|rekening|akun) )?(?:my |the )?(.+)|(.+?) (?:balance|saldo)|how much (?:money )?(?:is|do i have) in (?:my |the )?(.+))$/.exec(
      input,
    );

  const name = (match?.[1] ?? match?.[2] ?? match?.[3])
    ?.replace(/ (?:account|saya|berapa|sekarang|now)$/, "")
    .trim();

  if (!name) {
    return null;
  }
  const found = workspace.accounts.filter(a => !a.archived && normalizeQuestion(a.name) === name);
  if (found.length !== 1) {
    return null;
  }

  const [account] = found,
    currency = accountCurrency(account),
    month = now.slice(0, 7);

  const row = periodReport(workspace, month, currency).accounts.find(
    item => item.account.id === account.id,
  );

  if (!row) {
    return null;
  }
  return reply(
    `**${plain(account.name)}** · ${plain(scopeName)} [R1]\n\n- ${id ? "Saldo sampai" : "Balance through"} ${monthLabel(month)}: **${money(row.value, currency)}**`,
    `Balance · ${account.name}`,
    { account: account.name, through: month, balance: amount(row.value, currency) },
  );
}

function compareAnswer({ workspace, scopeName, currencies, now, id }: Context, input: string) {
  if (
    !/\b(?:compare|vs|versus|bandingkan|dibanding(?:kan)?|compared|higher|lower|more|less)\b/.test(
      input,
    )
  ) {
    return null;
  }

  const first = takePeriod(input, now),
    second = first.period ? takePeriod(first.rest, now) : first;

  if (!first.period || first.period === "all" || second.period === "all") {
    return null;
  }
  const other = second.period ?? now.slice(0, first.period.length);
  if (other === first.period || other.length !== first.period.length) {
    return null;
  }

  const rest = second.rest.replace(
    /\b(?:compare|vs|versus|bandingkan|dibanding(?:kan)?|compared|higher|lower|more|less|than|to|with|and|dan|dengan|did i spend|did i earn|spending|expenses?|income|pengeluaran|pemasukan)\b/g,
    " ",
  );

  if (unknownWords(rest).length) {
    return null;
  }
  const periods = [first.period, other].sort();

  const rows = currencies.flatMap(currency => {
    const reports = periods.map(period => periodReport(workspace, period, currency));

    const lines = (
      [
        ["income", id ? "Pemasukan" : "Income"],
        ["gross", id ? "Total pengeluaran" : "Total expenses"],
        ["spending", id ? "Pengeluaran pribadi" : "Your own spending"],
        ["netCashFlow", id ? "Arus kas bersih" : "Net cash flow"],
      ] as const
    ).map(([key, label]) => ({ label, before: reports[0][key], after: reports[1][key] }));

    return lines.some(line => line.before || line.after) ? [{ currency, lines }] : [];
  });

  if (!rows.length) {
    return null;
  }

  const change = (value: number, currency: Currency) =>
    (value > 0 ? "+" : "") + money(value, currency);

  return reply(
    `**${periods.map(periodLabel).join(" → ")}** · ${plain(scopeName)} [R1]\n\n` +
      rows
        .map(row =>
          [
            `### ${row.currency}`,
            "",
            `| | ${periods.map(periodLabel).join(" | ")} | ${id ? "Selisih" : "Change"} |`,
            "| --- | --- | --- | --- |",
            ...row.lines.map(
              l =>
                `| ${l.label} | ${money(l.before, row.currency)} | ${money(l.after, row.currency)} | ${change(l.after - l.before, row.currency)} |`,
            ),
          ].join("\n"),
        )
        .join("\n\n"),
    `Comparison · ${periods.map(periodLabel).join(" → ")}`,
    {
      scope: scopeName,
      periods,
      comparisons: rows.flatMap(row =>
        row.lines.map(l => ({
          currency: row.currency,
          measure: l.label,
          before: amount(l.before, row.currency),
          after: amount(l.after, row.currency),
        })),
      ),
    },
  );
}

const kindLabels: Record<string, [string, string]> = {
  income: ["Income", "Pemasukan"],
  expense: ["Expense", "Pengeluaran"],
  transfer: ["Transfer", "Transfer"],
  investment_contribution: ["Investment", "Investasi"],
  investment_withdrawal: ["Investment withdrawal", "Penarikan investasi"],
};

function recentAnswer({ workspace, scopeName, now, id }: Context, input: string) {
  const match =
    /^(?:show |list |what are |tampilkan |lihat )?(?:me )?(?:my |the )?(?:(\d{1,2}) )?(?:(?:last|latest|recent|most recent) (?:(\d{1,2}) )?(?:transactions?|entries)|transaksi (?:terakhir|terbaru)(?: saya)?)$/.exec(
      input,
    );

  if (!match) {
    return null;
  }
  const count = Math.min(20, Math.max(1, Number(match[1] ?? match[2] ?? 5)));

  const rows = workspace.transactions
    .filter(e => e.occurred_on <= now)
    .toSorted((a, b) => b.occurred_on.localeCompare(a.occurred_on) || a.id.localeCompare(b.id))
    .slice(0, count)
    .map(e => ({
      e,
      currency: accountCurrency(workspace.accounts.find(a => a.id === e.account_id)),
    }));

  const title = id ? "Transaksi terakhir" : "Latest entries";
  return reply(
    `**${title}** · ${plain(scopeName)} [R1]\n\n${rows.map(({ e, currency }) => `- ${e.occurred_on} · ${plain(e.description || "—")}: **${money(e.amount_minor, currency)}** (${kindLabels[e.kind]?.[id ? 1 : 0] ?? e.kind}, ${plain(accountName(workspace, e.account_id))})`).join("\n") || (id ? "Belum ada transaksi." : "No entries yet.")}`,
    title,
    {
      scope: scopeName,
      entries: rows.map(({ e, currency }) => ({
        date: e.occurred_on,
        description: e.description,
        amount: amount(e.amount_minor, currency),
      })),
    },
  );
}

function goalsAnswer({ workspace, scopeName, id }: Context, input: string) {
  if (
    !/^(?:(?:show|list|what are|how are|tampilkan|lihat) )?(?:me )?(?:my )?(?:savings? goals?|goals?|target tabungan)(?: saya)?(?: progress| doing)?$/.test(
      input,
    )
  ) {
    return null;
  }

  const goals = workspace.savings_goals.map(g => ({
    ...g,
    percent: g.target_minor > 0 ? Math.floor((g.reserved_minor * 100) / g.target_minor) : 0,
  }));

  return reply(
    `**${id ? "Target tabungan" : "Savings goals"}** · ${plain(scopeName)} [R1]\n\n${goals.map(g => `- ${plain(g.name)}: **${money(g.reserved_minor, g.currency)}** ${id ? "dari" : "of"} ${money(g.target_minor, g.currency)} (${g.percent}%)`).join("\n") || (id ? "Belum ada target tabungan." : "No savings goals yet.")}`,
    id ? "Target tabungan" : "Savings goals",
    {
      scope: scopeName,
      goals: goals.map(g => ({
        name: g.name,
        set_aside: amount(g.reserved_minor, g.currency),
        target: amount(g.target_minor, g.currency),
        percent: g.percent,
      })),
    },
  );
}

export function smallTalk(text: string): AssistantResult | null {
  const input = normalizeQuestion(text);
  if (/^(?:thanks|thank you|thx|makasih|terima kasih|ok thanks|oke makasih)$/.test(input)) {
    return reply(/kasih/.test(input) ? "Sama-sama!" : "You’re welcome!");
  }
  if (
    !/^(?:hi|hello|hey|halo|hai|help|bantuan|what can you do|kamu bisa apa|bisa apa saja)$/.test(
      input,
    )
  ) {
    return null;
  }
  return reply(
    /^(?:halo|hai|bantuan|kamu|bisa)/.test(input)
      ? "Halo! Beberapa hal yang bisa saya jawab langsung:\n\n- Berapa pengeluaran saya minggu ini?\n- Pengeluaran untuk kopi bulan ini\n- Bandingkan bulan ini dengan bulan lalu\n- Makan siang 45rb pakai BCA\n\nAnda juga bisa melampirkan rekening koran atau menanyakan hal lain."
      : "Hi! Some things I can answer right away:\n\n- How much did I spend this week?\n- Spending on coffee this month\n- Compare this month with last month\n- Lunch 45k from BCA\n\nYou can also attach a bank statement or ask me anything else about your records.",
  );
}

export function lookupAnswer(
  data: Workspace,
  sheetId: string,
  text: string,
  now = today(),
): AssistantResult | null {
  if (text.length > 160 || !data.accounts.length) {
    return null;
  }
  const { rest, all } = takeAllSheets(normalizeQuestion(text));
  const workspace = all ? data : workspaceForBook(data, sheetId);
  if (!workspace.accounts.length) {
    return null;
  }

  const context: Context = {
    workspace,
    now,
    id: isIndonesian(text),
    currencies: [...new Set(workspace.accounts.map(accountCurrency))].sort(),
    scopeName: all
      ? "All sheets"
      : (data.finance_books.find(book => book.id === sheetId)?.name ?? "Personal"),
  };

  for (const answer of [
    recentAnswer,
    goalsAnswer,
    compareAnswer,
    subjectAnswer,
    rangeAnswer,
    accountAnswer,
  ]) {
    const result = answer(context, rest);
    if (result) {
      return result;
    }
  }
  return null;
}

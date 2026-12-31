"use client";

import { useContext } from "react";
import {
  ArrowLeftRight,
  BanknoteArrowDown,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ChevronRight,
  HeartPulse,
  House,
  type LucideIcon,
  PenTool,
  ReceiptText,
  ShoppingBag,
  TicketCheck,
  TrainFront,
  TrendingDown,
  TrendingUp,
  Utensils,
} from "lucide-react";
import {
  accountName,
  type Activity,
  activityLabel,
  activityMoney,
  currencyForAccount,
  dayLabel,
  type Workspace,
} from "@/lib/ledger";
import { FreshEntries } from "./FreshEntries";

const activityStyles: Record<Activity["kind"], { icon: LucideIcon; tone: string }> = {
  expense: { icon: ReceiptText, tone: "coral" },
  income: { icon: BanknoteArrowDown, tone: "mint" },
  transfer: { icon: ArrowLeftRight, tone: "blue" },
  investment_contribution: { icon: TrendingUp, tone: "orchid" },
  investment_withdrawal: { icon: TrendingDown, tone: "blue" },
  reimbursement_receipt: { icon: TicketCheck, tone: "mint" },
  balance_update: { icon: ChartNoAxesCombined, tone: "orchid" },
};

const categoryIcons: Record<string, LucideIcon> = {
  "food & drink": Utensils,
  transport: TrainFront,
  "home & bills": House,
  shopping: ShoppingBag,
  health: HeartPulse,
  salary: BriefcaseBusiness,
  freelance: PenTool,
};

const categoryTones = new Map([
  ["green", "mint"],
  ["blue", "blue"],
  ["amber", "amber"],
  ["violet", "orchid"],
  ["rose", "coral"],
  ["teal", "mint"],
  ["cyan", "blue"],
  ["indigo", "orchid"],
  ["plum", "orchid"],
  ["peach", "coral"],
  ["lime", "mint"],
  ["slate", "blue"],
  ["gold", "amber"],
]);

export function ActivityRow({
  row,
  workspace,
  onOpen,
}: {
  row: Activity;
  workspace: Workspace;
  onOpen: (row: Activity) => void;
}) {
  const fresh = useContext(FreshEntries).has(row.entry?.id ?? "");
  const fallback = activityStyles[row.kind];
  const category = workspace.categories.find(item => item.id === row.entry?.category_id);

  const Icon = category
    ? (categoryIcons[category.name.toLowerCase()] ?? fallback.icon)
    : fallback.icon;

  const tone = (category && categoryTones.get(category.color)) || fallback.tone;
  const amount = activityMoney(row, currencyForAccount(workspace, row.accountId));
  return (
    <button
      type="button"
      className="activity-row"
      data-fresh={fresh || undefined}
      onClick={() => onOpen(row)}
      aria-label={"View " + row.title + ", " + activityLabel(row) + ", " + amount}
    >
      <span className="glyph" data-tone={tone} aria-hidden="true">
        <Icon size={17} />
      </span>
      <span className="activity-text">
        <strong>{row.title}</strong>
        <small>
          {row.category} <span aria-hidden="true">·</span> {accountName(workspace, row.accountId)}
        </small>
      </span>
      <span className="activity-meta">
        <strong className={row.amount > 0 && row.kind !== "transfer" ? "positive" : ""}>
          {amount}
        </strong>
        <small>{dayLabel(row.date)}</small>
      </span>
      <ChevronRight className="activity-chevron" size={15} aria-hidden="true" />
    </button>
  );
}

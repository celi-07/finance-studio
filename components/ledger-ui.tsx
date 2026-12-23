"use client";

import { createContext, useContext, useEffect, useRef, type ComponentProps, type PointerEvent, type ReactNode } from "react";
import {
  ArrowLeftRight, Banknote, BanknoteArrowDown, BriefcaseBusiness, ChartNoAxesCombined, ChevronRight, CircleDollarSign,
  HeartPulse, House, Landmark, LogOut, PenTool, ReceiptText, ShoppingBag, TicketCheck, TrainFront, TrendingDown, TrendingUp, Utensils, WalletMinimal, X, type LucideIcon,
} from "lucide-react";
import { accountName, activityLabel, activityMoney, currencyForAccount, dayLabel, formatMoneyInput, type AccountKind, type Activity, type Currency, type Workspace } from "@/lib/ledger";

export const accountIcons: Record<AccountKind, LucideIcon> = { bank: Landmark, wallet: WalletMinimal, cash: Banknote, investment: ChartNoAxesCombined };
export const accountTones: Record<AccountKind, string> = { bank: "blue", wallet: "amber", cash: "mint", investment: "orchid" };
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
  "food & drink": Utensils, transport: TrainFront, "home & bills": House,
  shopping: ShoppingBag, health: HeartPulse, salary: BriefcaseBusiness, freelance: PenTool,
};
const categoryTones = new Map([
  ["green", "mint"], ["blue", "blue"], ["amber", "amber"], ["violet", "orchid"], ["rose", "coral"],
  ["teal", "mint"], ["cyan", "blue"], ["indigo", "orchid"], ["plum", "orchid"],
  ["peach", "coral"], ["lime", "mint"], ["slate", "blue"], ["gold", "amber"],
]);
export const palette = ["green", "blue", "amber", "violet", "rose", "teal", "cyan", "indigo", "plum", "peach", "lime", "slate", "gold"];

export function MoneyInput({ currency, ...props }: Omit<ComponentProps<"input">, "type" | "inputMode" | "onBlur"> & { currency: Currency }) {
  return <input {...props} inputMode="decimal" onBlur={event => {
    const input = event.currentTarget;
    input.value = formatMoneyInput(input.value, currency);
  }}/>;
}

export function Modal({ title, subtitle, onClose, children, wide, accentHeader, locked }: {
  title: string; subtitle?: string; onClose: () => void; children: ReactNode; wide?: boolean; accentHeader?: boolean; locked?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const prior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      if (prior?.isConnected) prior.focus();
    };
  }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" className={"modal " + (wide ? "modal-wide" : "")}
    onCancel={event => { event.preventDefault(); if (!locked) onClose(); }}>
    <div className="modal-scroll" tabIndex={-1}>
      <div className={"modal-header" + (accentHeader ? " modal-header-accent" : "")}>
        <div><h2 id="dialog-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <button className="icon-button" type="button" aria-label="Close dialog" onClick={onClose} disabled={locked}><X size={20} /></button>
      </div>
      {children}
    </div>
  </dialog>;
}
export function Empty({ title, description, action, icon: Icon }: {
  title: string; description: string; action?: ReactNode; icon?: LucideIcon;
}) {
  return <div className="empty">{Icon ? <span className="glyph"><Icon size={22}/></span> : <span className="empty-coins" aria-hidden="true"><i/><i/><i>Rp</i></span>}<h3>{title}</h3><p>{description}</p>{action}</div>;
}
export function Field({ label, children, error, full, hint }: { label: string; children: ReactNode; error?: string; full?: boolean; hint?: string }) {
  return <label className={"field" + (full ? " full" : "")}>
    <span>{label}</span>{children}{error ? <small className="field-error">{error}</small> : hint && <small>{hint}</small>}
  </label>;
}
export function SignedInAccount({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  return <div className="session-account" role="group" aria-label="Signed-in account">
    <span className="session-avatar" aria-hidden="true">{email.trim().slice(0, 1).toUpperCase() || "U"}</span>
    <span className="session-identity"><small>Signed in</small><strong title={email}>{email || "Your account"}</strong></span>
    <button type="button" className="button quiet session-signout" onClick={onSignOut}><LogOut size={16} aria-hidden="true"/>Sign out</button>
  </div>;
}
/** Entries saved a moment ago, so their rows can land into place. */
export const FreshEntries = createContext<ReadonlySet<string>>(new Set());
/** Lean a card slightly toward the cursor. */
export const lean = {
  onPointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === "touch" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const card = event.currentTarget, box = card.getBoundingClientRect(), x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
    card.style.setProperty("--lean-x", (0.5 - y) * 2.4 + "deg"); card.style.setProperty("--lean-y", (x - 0.5) * 2.4 + "deg");
    card.style.setProperty("--light-x", x * 100 + "%"); card.style.setProperty("--light-y", y * 100 + "%");
  },
  onPointerLeave(event: PointerEvent<HTMLElement>) { event.currentTarget.style.setProperty("--lean-x", "0deg"); event.currentTarget.style.setProperty("--lean-y", "0deg"); },
};
export function ActivityRow({ row, workspace, onOpen }: { row: Activity; workspace: Workspace; onOpen: (row: Activity) => void }) {
  const fresh = useContext(FreshEntries).has(row.entry?.id ?? "");
  const fallback = activityStyles[row.kind];
  const category = workspace.categories.find(item => item.id === row.entry?.category_id);
  const Icon = category ? categoryIcons[category.name.toLowerCase()] ?? fallback.icon : fallback.icon;
  const tone = (category && categoryTones.get(category.color)) || fallback.tone;
  const amount = activityMoney(row, currencyForAccount(workspace, row.accountId));
  return <button type="button" className="activity-row" data-fresh={fresh || undefined} onClick={() => onOpen(row)} aria-label={"View " + row.title + ", " + activityLabel(row) + ", " + amount}>
    <span className="glyph" data-tone={tone} aria-hidden="true"><Icon size={17} /></span>
    <span className="activity-text"><strong>{row.title}</strong><small>{row.category} <span aria-hidden="true">·</span> {accountName(workspace, row.accountId)}</small></span>
    <span className="activity-meta"><strong className={row.amount > 0 && row.kind !== "transfer" ? "positive" : ""}>{amount}</strong><small>{dayLabel(row.date)}</small></span>
    <ChevronRight className="activity-chevron" size={15} aria-hidden="true"/>
  </button>;
}
export function Brand() {
  return <div className="brand"><img className="brand-mark" src="/favicon.svg" alt="" width={36} height={36}/><strong>Finance Studio</strong></div>;
}

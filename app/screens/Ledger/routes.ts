import {
  ChartNoAxesCombined,
  HandCoins,
  PanelsTopLeft,
  ReceiptText,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

export const routes = {
  overview: { label: "Overview", caption: "", icon: PanelsTopLeft },
  transactions: { label: "Entries", caption: "Income, expenses and transfers", icon: ReceiptText },
  reimbursements: { label: "Claims", caption: "Claims and payments", icon: HandCoins },
  investments: {
    label: "Invest",
    caption: "Holdings and cash movements",
    icon: ChartNoAxesCombined,
  },
  assistant: {
    label: "Assistant",
    caption: "Ask about records, prepare changes and download reports",
    icon: Sparkles,
  },
  settings: {
    label: "Settings",
    caption: "Accounts, categories and entry fields",
    icon: SlidersHorizontal,
  },
} as const;

export type Route = keyof typeof routes;

export const personalSheet = "personal";

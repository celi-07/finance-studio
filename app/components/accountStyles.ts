import {
  Banknote,
  ChartNoAxesCombined,
  Landmark,
  type LucideIcon,
  WalletMinimal,
} from "lucide-react";
import type { AccountKind } from "@/lib/ledger";

export const accountIcons: Record<AccountKind, LucideIcon> = {
  bank: Landmark,
  wallet: WalletMinimal,
  cash: Banknote,
  investment: ChartNoAxesCombined,
};

export const accountTones: Record<AccountKind, string> = {
  bank: "blue",
  wallet: "amber",
  cash: "mint",
  investment: "orchid",
};

export const palette = [
  "green",
  "blue",
  "amber",
  "violet",
  "rose",
  "teal",
  "cyan",
  "indigo",
  "plum",
  "peach",
  "lime",
  "slate",
  "gold",
];

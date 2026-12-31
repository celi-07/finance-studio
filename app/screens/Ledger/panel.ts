import type {
  BalanceUpdate,
  Entry,
  FinanceBook,
  Holding,
  Kind,
  Receipt,
  SavingsGoal,
} from "@/lib/ledger";
import type { Management } from "@/screens/Ledger/Settings/management";

export type Panel =
  | { type: "entry"; original?: Entry; kind?: Kind; preset?: string; bulk?: boolean }
  | { type: "balance"; accountId?: string; original?: BalanceUpdate; allSheets?: boolean }
  | { type: "delete-balance"; update: BalanceUpdate }
  | { type: "receive"; id?: string; incomeId?: string }
  | { type: "value"; id: string }
  | { type: "holding"; accountId: string; holding?: Holding }
  | { type: "delete-holding"; holding: Holding }
  | { type: "manage"; edit: Management }
  | { type: "delete"; entry: Entry }
  | { type: "receipt"; receipt: Receipt }
  | { type: "delete-receipt"; receipt: Receipt }
  | { type: "reset" }
  | { type: "guide" }
  | { type: "book"; book?: FinanceBook }
  | { type: "delete-sheet"; book: FinanceBook }
  | { type: "goal"; goal?: SavingsGoal }
  | { type: "delete-goal"; goal: SavingsGoal };

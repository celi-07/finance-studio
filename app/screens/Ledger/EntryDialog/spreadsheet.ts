import { kinds } from "@/lib/ledger";

export const maxRows = 250;

export const requiredColumns = new Set([
  "occurred_on",
  "kind",
  "description",
  "amount",
  "account_id",
]);

export const batchValidationMessage = "Correct the highlighted cells before saving.";

export const splitColumns = new Set(["reimbursable", "counterparty", "due_on"]);

export const cellDirections = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  Enter: [1, 0],
} as const;

export function kindMatch(value: string) {
  const normalized = value.trim().toLowerCase().replaceAll(" ", "_");
  return Object.hasOwn(kinds, normalized) ? normalized : value.trim();
}

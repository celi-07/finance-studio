import {
  type Account,
  type Category,
  currencies,
  type Field as Definition,
  type FieldType,
  type ReimbursementPerson,
} from "@/lib/ledger";

export type Management =
  | { collection: "accounts"; row?: Account }
  | { collection: "categories"; row?: Category }
  | { collection: "field_definitions"; row?: Definition }
  | { collection: "reimbursement_people"; row?: ReimbursementPerson };

export const kindLabels = {
  bank: "Bank account",
  wallet: "E-wallet",
  cash: "Cash on hand",
  investment: "Investment account",
};

export const currencyOptions = Object.entries(currencies).map(([value, label]) => ({
  value,
  label: value + " · " + label,
}));

export const typeLabels: Record<FieldType, string> = {
  text: "Text",
  number: "Number",
  date: "Date",
  select: "Select",
  checkbox: "Checkbox",
};

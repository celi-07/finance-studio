"use client";

import { hasDestination, savedPeople } from "@/components/EntryFields/entryRules";
import { Picker } from "@/components/Picker";
import { DatePicker } from "@/components/Picker/DatePicker";
import {
  accountCurrency,
  editableAccounts,
  type EntryDraft,
  type Field as Definition,
  fullReimbursement,
  kinds,
  parseDate,
  type Workspace,
} from "@/lib/ledger";

export function SpreadsheetChoice({
  workspace,
  row,
  column,
  field,
  text,
  label,
  choose,
  disabled,
}: {
  workspace: Workspace;
  row: EntryDraft;
  column: string;
  field?: Definition;
  text: string;
  label: string;
  choose: (value: string) => void;
  disabled?: boolean;
}) {
  if (column === "occurred_on" || column === "due_on" || field?.field_type === "date") {
    return (
      <DatePicker
        compact
        label={label}
        value={parseDate(text) ?? ""}
        onChange={choose}
        min={column === "due_on" ? (parseDate(row.occurred_on) ?? undefined) : undefined}
        required={column === "occurred_on" || field?.required}
      />
    );
  }
  const knownType = Object.hasOwn(kinds, row.kind);
  let options: { value: string; label: string; swatch?: string; disabled?: boolean }[] = [];
  let selection = text;
  if (column === "kind") {
    options = Object.values(kinds).map(label => ({ value: label, label }));
  } else if (column === "category_id") {
    if (knownType && row.kind !== "expense" && row.kind !== "income") {
      return <Picker compact label={label + " (income and expenses only)"} options={[]} disabled />;
    }
    selection = row.category_id ?? "";
    options = [
      { value: "", label: "Uncategorized" },
      ...workspace.categories
        .filter(
          category => !category.archived && (!knownType || category.applicable_kind === row.kind),
        )
        .map(category => ({
          value: category.id,
          label: knownType
            ? category.name
            : category.name + " · " + kinds[category.applicable_kind],
          swatch: category.color,
        })),
    ];
  } else if (column === "account_id" || column === "destination_account_id") {
    const destination = column === "destination_account_id";
    if (destination && !hasDestination(row.kind)) {
      return <Picker compact label={label} options={[]} disabled />;
    }
    const source = workspace.accounts.find(account => account.id === row.account_id);

    const accounts = knownType
      ? editableAccounts(workspace, row.kind, destination)
      : workspace.accounts.filter(account => !account.archived);

    options = accounts
      .filter(
        account =>
          !destination ||
          (account.id !== row.account_id &&
            (!source || accountCurrency(account) === accountCurrency(source))),
      )
      .map(account => ({
        value: account.name,
        label: account.name + " · " + accountCurrency(account),
      }));
    if (!options.length) {
      options = [
        { value: "__unavailable__", label: "No eligible accounts for this row", disabled: true },
      ];
    }
  } else if (column === "reimbursable" && (!knownType || row.kind === "expense")) {
    selection = text.trim().toLowerCase() === "full" ? fullReimbursement : text;
    options = [
      { value: fullReimbursement, label: "Full expense amount" },
      { value: "", label: "No reimbursement" },
    ];
  } else if (column === "counterparty" && (!knownType || row.kind === "expense")) {
    options = savedPeople(workspace);
  } else if (field?.field_type === "select") {
    options = field.options.map(label => ({ value: label, label }));
  } else if (field?.field_type === "checkbox") {
    options = [
      { value: "true", label: "Yes" },
      { value: "false", label: "No" },
    ];
  }
  return options.length ? (
    <Picker
      compact
      label={label}
      options={options}
      value={selection}
      onValueChange={choose}
      disabled={disabled}
    />
  ) : null;
}

"use client";

import { useState } from "react";
import { Field } from "@/components/Field";
import { MoneyInput } from "@/components/MoneyInput";
import { Picker } from "@/components/Picker";
import { DatePicker } from "@/components/Picker/DatePicker";
import { TaskForm } from "@/components/TaskForm";
import {
  amountText,
  type Currency,
  currencyLabel,
  isCurrency,
  newId,
  parseDate,
  parseMoney,
  type SavingsGoal,
} from "@/lib/ledger";

export function GoalDialog({
  goal,
  sheetId,
  currencies,
  preferred,
  close,
  onSave,
  onDelete,
}: {
  goal?: SavingsGoal;
  sheetId: string;
  currencies: Currency[];
  preferred: Currency;
  close: () => void;
  onSave: (goal: SavingsGoal) => Promise<void>;
  onDelete: (goal: SavingsGoal) => void;
}) {
  const [id] = useState(newId);

  const [currency, setCurrency] = useState(
    goal?.currency ?? (currencies.includes(preferred) ? preferred : currencies[0]),
  );

  return (
    <TaskForm
      title={goal ? "Edit savings goal" : "Add savings goal"}
      close={close}
      label={goal ? "Save goal" : "Create goal"}
      submit={async data => {
        const name = String(data.get("name") ?? "").trim();
        const target = parseMoney(String(data.get("target") ?? ""), currency);
        const reserved = parseMoney(String(data.get("reserved") || "0"), currency);
        const deadline = String(data.get("deadline") ?? "");
        const date = deadline ? parseDate(deadline) : null;
        if (!name || name.length > 70 || !target || reserved === null || (deadline && !date)) {
          throw Error("Enter a name, a positive target, and a valid amount to set aside.");
        }
        await onSave({
          id: goal?.id ?? id,
          ledger_id: goal ? (goal.ledger_id ?? null) : sheetId || null,
          name,
          currency,
          target_minor: target,
          reserved_minor: reserved,
          target_on: date,
        });
      }}
    >
      <Field label="Goal name" full>
        <input
          name="name"
          defaultValue={goal?.name}
          placeholder="e.g. Emergency fund"
          maxLength={70}
          required
        />
      </Field>
      <Field label="Currency">
        <Picker
          label="Goal currency"
          value={currency}
          disabled={!!goal}
          options={currencies.map(code => ({ value: code, label: code }))}
          onValueChange={code => {
            if (isCurrency(code)) {
              setCurrency(code);
            }
          }}
        />
      </Field>
      <Field label="Target date (optional)">
        <DatePicker label="Target date" name="deadline" defaultValue={goal?.target_on ?? ""} />
      </Field>
      <Field label={`Target (${currencyLabel(currency)})`}>
        <MoneyInput
          key={"target-" + currency}
          currency={currency}
          name="target"
          defaultValue={goal ? amountText(goal.target_minor, currency) : ""}
          required
        />
      </Field>
      <Field
        label={`Set aside (${currencyLabel(currency)})`}
        hint="You can change this amount any time."
      >
        <MoneyInput
          key={"reserve-" + currency}
          currency={currency}
          name="reserved"
          defaultValue={goal ? amountText(goal.reserved_minor, currency) : ""}
        />
      </Field>
      {goal && (
        <button type="button" className="button danger quiet" onClick={() => onDelete(goal)}>
          Remove goal
        </button>
      )}
    </TaskForm>
  );
}

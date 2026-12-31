"use client";

import { useState } from "react";
import { Field } from "@/components/Field";
import { value } from "@/components/formValue";
import { MoneyInput } from "@/components/MoneyInput";
import { DatePicker } from "@/components/Picker/DatePicker";
import { TaskForm } from "@/components/TaskForm";
import {
  accountCurrency,
  accountName,
  amountText,
  currencyLabel,
  newId,
  parseDate,
  parseMoney,
  today,
  type Valuation,
  type Workspace,
} from "@/lib/ledger";
import type { Save } from "@/screens/Ledger/save";

export function ValueDialog({
  workspace,
  accountId,
  close,
  save,
}: {
  workspace: Workspace;
  accountId: string;
  close: () => void;
  save: Save;
}) {
  const [id] = useState(newId);
  const account = workspace.accounts.find(item => item.id === accountId);
  const currency = accountCurrency(account);

  const latest = workspace.investment_valuations
    .filter(item => item.investment_account_id === accountId)
    .toSorted((a, b) => b.valued_on.localeCompare(a.valued_on))[0];

  async function submit(data: FormData) {
    const amount = parseMoney(value(data, "value"), currency);
    const date = parseDate(value(data, "date"));
    if (amount === null) {
      throw Error("Enter a valid value of zero or more.");
    }
    if (!date || !account || date < account.opening_date || date > today()) {
      throw Error("Choose a date from the account opening through today.");
    }
    if (
      workspace.balance_updates.some(
        item => item.account_id === accountId && item.recorded_on === date,
      )
    ) {
      throw Error("Edit the balance update for this date in Transactions.");
    }

    const sameDay = workspace.investment_valuations.find(
      item => item.investment_account_id === accountId && item.valued_on === date,
    );

    const valuation: Valuation = {
      id: sameDay?.id ?? id,
      investment_account_id: accountId,
      valued_on: date,
      value_minor: amount,
      ...(sameDay?.source ? { source: null, replaced_minor: null } : {}),
    };

    await save("investment_valuations", [valuation]);
  }

  return (
    <TaskForm
      title="Update valuation"
      subtitle={
        accountName(workspace, accountId) + " · Enter the total investment value on this date."
      }
      close={close}
      submit={submit}
      label="Save valuation"
    >
      <Field label={`Value (${currencyLabel(currency)})`}>
        <MoneyInput
          currency={currency}
          name="value"
          placeholder={latest ? amountText(latest.value_minor, currency) : "0"}
          required
        />
      </Field>
      <Field label="Valuation date">
        <DatePicker
          label="Valuation date"
          name="date"
          defaultValue={today()}
          min={account?.opening_date}
          max={today()}
          required
        />
      </Field>
    </TaskForm>
  );
}

"use client";

import { useMemo, useState } from "react";
import { Field } from "@/components/Field";
import { Picker } from "@/components/Picker";
import { DatePicker } from "@/components/Picker/DatePicker";
import { TaskForm } from "@/components/TaskForm";
import {
  accountCurrency,
  amountExample,
  amountText,
  balanceBeforeUpdate,
  type BalanceUpdate,
  balanceUpdateTitle,
  currencyLabel,
  dayLabel,
  formatMoneyInput,
  money,
  newId,
  parseDate,
  parseMoney,
  signed,
  today,
  type Workspace,
} from "@/lib/ledger";

export function BalanceUpdateDialog({
  workspace,
  accountId,
  original,
  month,
  close,
  save,
  onDelete,
}: {
  workspace: Workspace;
  accountId?: string;
  original?: BalanceUpdate;
  month: string;
  close: () => void;
  save: (update: BalanceUpdate) => Promise<void>;
  onDelete: () => void;
}) {
  const [id] = useState(newId);
  const now = today();
  const accounts = workspace.accounts.filter(item => !item.archived && item.opening_date <= now);

  const [selected, setSelected] = useState(
    original?.account_id ?? accountId ?? accounts[0]?.id ?? "",
  );

  const account = workspace.accounts.find(item => item.id === selected);
  const currency = accountCurrency(account);

  const [frequency, setFrequency] = useState<BalanceUpdate["frequency"]>(
    original?.frequency ?? "monthly",
  );

  const [date, setDate] = useState(() => {
    if (original) {
      return original.recorded_on;
    }
    const [year, monthNumber] = month.split("-").map(Number);
    const monthEnd = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
    const end = monthEnd < now ? monthEnd : now;
    return account && end < account.opening_date ? account.opening_date : end;
  });

  const [amount, setAmount] = useState(() =>
    original
      ? original.balance_minor < 0
        ? "-" + amountText(-original.balance_minor, currency)
        : amountText(original.balance_minor, currency) || "0"
      : "",
  );

  const validDate =
    !!account && parseDate(date) === date && date >= account.opening_date && date <= now;

  const existing = workspace.balance_updates.find(
    item => item.account_id === selected && item.recorded_on === date,
  );

  const ledgerBalance = useMemo(
    () => (validDate ? balanceBeforeUpdate(workspace, selected, date) : null),
    [workspace, selected, date, validDate],
  );

  const negative = /^[−-]/.test(amount.trim());
  const magnitude = amount.trim().replace(/^[−-]\s*/, "");
  const parsed = parseMoney(magnitude, currency);
  const balance = parsed === null ? null : negative ? -parsed : parsed;
  const investment = account?.kind === "investment";
  const difference = ledgerBalance === null || balance === null ? null : balance - ledgerBalance;

  async function submit() {
    if (!account || account.archived) {
      throw Error("Choose an active account.");
    }
    if (!validDate) {
      throw Error("Choose a date from the account opening through today.");
    }
    if (balance === null || (investment && balance < 0)) {
      throw Error(
        investment ? "Enter an investment value of zero or more." : "Enter a valid ending balance.",
      );
    }
    if (!Number.isSafeInteger(difference)) {
      throw Error("The balance difference is outside the supported amount range.");
    }
    await save({
      id: existing?.id ?? id,
      account_id: account.id,
      recorded_on: date,
      frequency,
      balance_minor: balance,
    });
  }

  return (
    <TaskForm
      title={original ? "Edit balance update" : "Record balance"}
      subtitle="Enter what the account held at the end of a day. Finance Studio calculates the difference from your ledger."
      close={close}
      submit={submit}
      label="Save balance"
      disabled={!account || account.archived}
    >
      <Field label="Account" full>
        <Picker
          label="Balance account"
          value={selected}
          disabled={!!original}
          onValueChange={next => {
            setSelected(next);
            setAmount("");
            const opening = accounts.find(item => item.id === next)?.opening_date;
            if (opening && date < opening) {
              setDate(opening);
            }
          }}
          options={(original && account ? [account] : accounts).map(item => ({
            value: item.id,
            label:
              item.name +
              " · " +
              accountCurrency(item) +
              (workspace.finance_books.length
                ? " · " +
                  (workspace.finance_books.find(sheet => sheet.id === item.ledger_id)?.name ??
                    "Personal")
                : ""),
          }))}
        />
      </Field>
      <Field label="Update frequency">
        <Picker
          label="Update frequency"
          value={frequency}
          onValueChange={next => setFrequency(next === "weekly" ? "weekly" : "monthly")}
          options={[
            { value: "weekly", label: "Weekly" },
            { value: "monthly", label: "Monthly" },
          ]}
        />
      </Field>
      <Field
        label="Balance date"
        hint={original ? undefined : "Choose the last date you’re totaling."}
      >
        {original ? (
          <strong>{dayLabel(date)}</strong>
        ) : (
          <DatePicker
            label="Balance date"
            value={date}
            onChange={setDate}
            min={account?.opening_date}
            max={now}
            required
          />
        )}
      </Field>
      <Field label={`Actual ending balance (${currencyLabel(currency)})`} full>
        <input
          inputMode="decimal"
          required
          value={amount}
          placeholder={existing ? money(existing.balance_minor, currency) : amountExample(currency)}
          onChange={event => setAmount(event.target.value)}
          onBlur={() => {
            if (parsed !== null) {
              setAmount((negative ? "-" : "") + formatMoneyInput(magnitude, currency));
            }
          }}
        />
      </Field>
      {ledgerBalance !== null && (
        <div className="payment-summary balance-update-preview full">
          <div>
            <small>Ledger balance on this date</small>
            <strong>{money(ledgerBalance, currency)}</strong>
          </div>
          {difference !== null &&
            Number.isSafeInteger(difference) &&
            (!investment || (balance ?? 0) >= 0) && (
              <div>
                <small>{balanceUpdateTitle(frequency, difference, investment)}</small>
                <strong>{signed(difference, currency)}</strong>
              </div>
            )}
        </div>
      )}
      {!original && existing && (
        <p className="full muted">Saving replaces the balance update for this account and date.</p>
      )}
      {original && (
        <div className="full">
          <button type="button" className="button danger quiet" onClick={onDelete}>
            Delete balance update
          </button>
        </div>
      )}
    </TaskForm>
  );
}

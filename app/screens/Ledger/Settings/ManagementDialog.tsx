"use client";

import { useState } from "react";
import { palette } from "@/components/accountStyles";
import { Field } from "@/components/Field";
import { value } from "@/components/formValue";
import { MoneyInput } from "@/components/MoneyInput";
import { Picker } from "@/components/Picker";
import { DatePicker } from "@/components/Picker/DatePicker";
import { TaskForm } from "@/components/TaskForm";
import {
  type Account,
  accountCurrency,
  amountExample,
  amountText,
  type Category,
  type Currency,
  currencyLabel,
  type FieldType,
  isCurrency,
  newId,
  parseDate,
  parseMoney,
  today,
  type Workspace,
} from "@/lib/ledger";
import type { Save } from "@/screens/Ledger/save";
import { currencyOptions, kindLabels, type Management, typeLabels } from "./management";

export function ManagementDialog({
  edit,
  workspace,
  initialCurrency,
  close,
  save,
}: {
  edit: Management;
  workspace: Workspace;
  initialCurrency: Currency;
  close: () => void;
  save: Save;
}) {
  const [id] = useState(newId);

  const [fieldType, setFieldType] = useState<FieldType>(
    edit.collection === "field_definitions" ? (edit.row?.field_type ?? "text") : "text",
  );

  const isAccount = edit.collection === "accounts";

  const [currency, setCurrency] = useState(() =>
    isAccount && edit.row ? accountCurrency(edit.row) : initialCurrency,
  );

  const isCategory = edit.collection === "categories";

  const singular = isAccount
    ? "account"
    : isCategory
      ? "category"
      : edit.collection === "reimbursement_people"
        ? "person"
        : "custom field";

  async function submit(data: FormData) {
    const name = value(data, "name");
    const archived = data.has("archived");
    if (!name || name.length > 70) {
      throw Error("Enter a name up to 70 characters.");
    }
    if (edit.collection === "accounts") {
      const duplicate = workspace.accounts.some(
        row => row.id !== edit.row?.id && row.name.toLowerCase() === name.toLowerCase(),
      );

      if (duplicate) {
        throw Error("An account with this name already exists.");
      }
      const opening = parseMoney(value(data, "opening") || "0", currency);
      const date = parseDate(value(data, "date"));
      const kind = edit.row?.kind ?? (value(data, "kind") as Account["kind"]);
      if (opening === null) {
        throw Error("Enter a starting balance like " + amountExample(currency) + ".");
      }
      if (!date || !Object.hasOwn(kindLabels, kind)) {
        throw Error("Enter a valid date and account type.");
      }

      const linkedHistory =
        edit.row &&
        date > edit.row.opening_date &&
        (workspace.reimbursement_receipts.some(
          receipt => receipt.account_id === edit.row?.id && receipt.received_on < date,
        ) ||
          workspace.investment_valuations.some(
            valuation =>
              valuation.investment_account_id === edit.row?.id && valuation.valued_on < date,
          ) ||
          workspace.balance_updates.some(
            update => update.account_id === edit.row?.id && update.recorded_on < date,
          ));

      if (linkedHistory) {
        throw Error(
          "Choose a tracking date on or before the earliest linked payment, valuation, or balance update.",
        );
      }
      await save("accounts", [
        {
          id: edit.row?.id ?? id,
          name,
          kind,
          currency,
          opening_minor: opening,
          opening_date: date,
          archived,
        },
      ]);
    } else if (edit.collection === "categories") {
      const applicable =
        edit.row?.applicable_kind ?? (value(data, "kind") as Category["applicable_kind"]);

      if (
        workspace.categories.some(
          row =>
            row.id !== edit.row?.id &&
            row.applicable_kind === applicable &&
            row.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        throw Error("A category with this name already exists for that type.");
      }
      await save("categories", [
        {
          id: edit.row?.id ?? id,
          name,
          applicable_kind: applicable,
          color: value(data, "color"),
          archived,
        },
      ]);
    } else if (edit.collection === "reimbursement_people") {
      if (
        workspace.reimbursement_people.some(
          row => row.id !== edit.row?.id && row.name.toLowerCase() === name.toLowerCase(),
        )
      ) {
        throw Error("A person with this name is already saved.");
      }
      await save("reimbursement_people", [{ id: edit.row?.id ?? id, name, archived }]);
    } else {
      if (
        workspace.field_definitions.some(
          row => row.id !== edit.row?.id && row.label.toLowerCase() === name.toLowerCase(),
        )
      ) {
        throw Error("A field with this label already exists.");
      }

      const options =
        fieldType === "select"
          ? [
              ...new Set(
                value(data, "options")
                  .split("\n")
                  .map(option => option.trim())
                  .filter(Boolean),
              ),
            ]
          : [];

      if (
        fieldType === "select" &&
        (!options.length || options.length > 40 || options.some(option => option.length > 100))
      ) {
        throw Error("Enter 1 to 40 options, one per line, up to 100 characters each.");
      }

      const position =
        edit.row?.position ??
        Math.max(-1, ...workspace.field_definitions.map(field => field.position)) + 1;

      await save("field_definitions", [
        {
          id: edit.row?.id ?? id,
          label: name,
          field_type: fieldType,
          options,
          required: data.has("required"),
          position,
          archived,
        },
      ]);
    }
  }

  const title = (edit.row ? "Edit " : "Add ") + (isAccount ? "financial account" : singular);

  const subtitle =
    isAccount && !edit.row
      ? "Track a bank account, e-wallet, cash balance or investment. Entries you record update its balance."
      : undefined;

  return (
    <TaskForm
      title={title}
      subtitle={subtitle}
      close={close}
      submit={submit}
      label={edit.row ? "Save changes" : title}
    >
      <Field label={edit.collection === "field_definitions" ? "Field label" : "Name"} full>
        <input
          name="name"
          defaultValue={edit.collection === "field_definitions" ? edit.row?.label : edit.row?.name}
          maxLength={70}
          required
        />
      </Field>
      {isAccount && (
        <>
          <Field label="Account type" full>
            <Picker
              label="Account type"
              name="kind"
              defaultValue={edit.row?.kind ?? "bank"}
              disabled={!!edit.row}
              options={Object.entries(kindLabels).map(([value, label]) => ({ value, label }))}
            />
          </Field>
          <Field label="Currency" full hint="Currency is set when you add the account.">
            <Picker
              label="Account currency"
              value={currency}
              disabled={!!edit.row}
              options={currencyOptions}
              onValueChange={code => {
                if (isCurrency(code)) {
                  setCurrency(code);
                }
              }}
            />
          </Field>
          <Field
            label={`Starting balance (${currencyLabel(currency)})`}
            hint="Balance at the start of tracking."
          >
            <MoneyInput
              currency={currency}
              name="opening"
              defaultValue={edit.row ? amountText(edit.row.opening_minor, currency) : ""}
              placeholder={amountExample(currency)}
            />
          </Field>
          <Field
            label="Start tracking from"
            hint="Earlier entries appear in reports. This balance starts on the selected date."
          >
            <DatePicker
              label="Start tracking from"
              name="date"
              defaultValue={edit.row?.opening_date ?? today()}
              required
            />
          </Field>
        </>
      )}
      {isCategory && (
        <>
          <Field label="Applies to">
            <Picker
              label="Applies to"
              name="kind"
              defaultValue={edit.row?.applicable_kind ?? "expense"}
              disabled={!!edit.row}
              options={[
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income" },
              ]}
            />
          </Field>
          <Field label="Color">
            <Picker
              label="Color"
              name="color"
              defaultValue={edit.row?.color ?? "green"}
              options={palette.map(color => ({
                value: color,
                label: color[0].toUpperCase() + color.slice(1),
                swatch: color,
              }))}
            />
          </Field>
        </>
      )}
      {edit.collection === "field_definitions" && (
        <>
          <Field label="Field type" full>
            <Picker
              label="Field type"
              value={fieldType}
              onValueChange={type => setFieldType(type as FieldType)}
              disabled={!!edit.row}
              options={Object.entries(typeLabels).map(([value, label]) => ({ value, label }))}
            />
          </Field>
          {fieldType === "select" && (
            <Field label="Options" hint="Enter one option per line." full>
              <textarea
                name="options"
                defaultValue={edit.row?.options.join("\n")}
                rows={4}
                required
              />
            </Field>
          )}
          <label className="checkbox-field full">
            <input name="required" type="checkbox" defaultChecked={edit.row?.required} /> Required
            in entry forms
          </label>
        </>
      )}
      {edit.row && (
        <label className="checkbox-field full">
          <input name="archived" type="checkbox" defaultChecked={edit.row.archived} /> Archive this{" "}
          {singular}
        </label>
      )}
    </TaskForm>
  );
}

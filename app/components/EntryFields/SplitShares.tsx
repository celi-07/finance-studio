"use client";

import { Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/Field";
import { DatePicker } from "@/components/Picker/DatePicker";
import {
  type Currency,
  currencyLabel,
  type EntryDraft,
  formatMoneyInput,
  maxReimbursementPeople,
  parseDate,
  type ReimbursementDraft,
  type Workspace,
} from "@/lib/ledger";
import { blankShare, savedPeople } from "./entryRules";
import { PersonInput } from "./PersonInput";

export function SplitShares({
  workspace,
  draft,
  setDraft,
  currency,
  errors,
}: {
  workspace: Workspace;
  draft: EntryDraft;
  setDraft: (update: (draft: EntryDraft) => EntryDraft) => void;
  currency: Currency;
  errors: Record<string, string>;
}) {
  const people = savedPeople(workspace);
  const unit = currencyLabel(currency);
  const setPeople = (people: ReimbursementDraft[]) => setDraft(current => ({ ...current, people }));

  const updatePerson = (id: string, values: Partial<ReimbursementDraft>) =>
    setDraft(current => ({
      ...current,
      people: current.people?.map(person => (person.id === id ? { ...person, ...values } : person)),
    }));

  return (
    <div className="reimbursement-people full">
      <p className="muted">
        Give each person their own amount and optional due date. Shares can cover part or all of
        this expense.
      </p>
      {draft.people?.map((person, index) => (
        <fieldset className="reimbursement-person form-grid" key={person.id}>
          <legend>Person {index + 1}</legend>
          <Field label="Owed by" error={errors[person.id + "-person"]}>
            <PersonInput
              options={people}
              value={person.counterparty}
              invalid={!!errors[person.id + "-person"]}
              onChange={counterparty => updatePerson(person.id, { counterparty })}
            />
          </Field>
          <Field label={`Share amount (${unit})`} error={errors[person.id + "-amount"]}>
            <input
              value={person.amount}
              inputMode="decimal"
              aria-invalid={!!errors[person.id + "-amount"]}
              onBlur={() =>
                updatePerson(person.id, { amount: formatMoneyInput(person.amount, currency) })
              }
              onChange={event => updatePerson(person.id, { amount: event.target.value })}
            />
          </Field>
          <Field label="Due date (optional)" error={errors[person.id + "-date"]}>
            <DatePicker
              label={"Due date for person " + (index + 1)}
              value={person.due_on ?? ""}
              min={parseDate(draft.occurred_on) ?? undefined}
              invalid={!!errors[person.id + "-date"]}
              onChange={date => updatePerson(person.id, { due_on: date || null })}
            />
          </Field>
          <button
            className="button danger quiet remove-reimbursement-person"
            type="button"
            aria-label={"Remove person " + (index + 1)}
            disabled={
              (draft.people?.length ?? 0) <= 1 ||
              workspace.reimbursement_receipts.some(
                receipt =>
                  receipt.expense_id === draft.id && (receipt.claim_id ?? draft.id) === person.id,
              )
            }
            onClick={() => setPeople((draft.people ?? []).filter(item => item.id !== person.id))}
          >
            <Trash2 size={16} /> Remove
          </button>
        </fieldset>
      ))}
      {errors.reimbursable && (
        <small className="field-error" role="alert">
          {errors.reimbursable}
        </small>
      )}
      <button
        className="button secondary"
        type="button"
        disabled={(draft.people?.length ?? 0) >= maxReimbursementPeople}
        onClick={() => setPeople([...(draft.people ?? []), blankShare()])}
      >
        <Plus size={16} /> Add person
      </button>
    </div>
  );
}

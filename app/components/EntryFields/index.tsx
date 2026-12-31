"use client";

import { Field } from "@/components/Field";
import { Picker } from "@/components/Picker";
import { DatePicker } from "@/components/Picker/DatePicker";
import {
  accountCurrency,
  activeFields,
  type Currency,
  currencyForAccount,
  currencyLabel,
  editableAccounts,
  type Entry,
  type EntryDraft,
  formatMoneyInput,
  historicalAccounts,
  kinds,
  needsDestination,
  type ReimbursementMode,
  type Workspace,
} from "@/lib/ledger";
import { CustomInput } from "./CustomInput";
import { blankShare, changeKind, savedPeople } from "./entryRules";
import { PersonInput } from "./PersonInput";
import { SplitShares } from "./SplitShares";

export function EntryFields({
  workspace,
  draft,
  setDraft,
  currency,
  original,
  errors,
  claim,
  setClaim,
  lockCurrency,
}: {
  workspace: Workspace;
  draft: EntryDraft;
  setDraft: (update: (draft: EntryDraft) => EntryDraft) => void;
  currency: Currency;
  original?: Entry;
  errors: Record<string, string>;
  claim: ReimbursementMode;
  setClaim: (claim: ReimbursementMode) => void;
  lockCurrency?: boolean;
}) {
  const fields = activeFields(workspace);
  const people = savedPeople(workspace);

  const entryCurrency = draft.account_id
    ? currencyForAccount(workspace, draft.account_id)
    : currency;

  const unit = currencyLabel(entryCurrency);

  const activeCategories = workspace.categories.filter(
    category =>
      category.applicable_kind === draft.kind &&
      (!category.archived || original?.category_id === category.id),
  );

  const set = <K extends keyof EntryDraft>(key: K, value: EntryDraft[K]) =>
    setDraft(current => ({ ...current, [key]: value }));

  const beforeTracking = historicalAccounts(workspace, draft);

  const availableAccounts = (destination: boolean) =>
    editableAccounts(
      workspace,
      draft.kind,
      destination,
      destination ? original?.destination_account_id : original?.account_id,
    ).filter(account =>
      destination
        ? accountCurrency(account) === entryCurrency
        : original || lockCurrency
          ? accountCurrency(account) === entryCurrency
          : true,
    );

  return (
    <>
      <div className="form-grid">
        <Field label="Type" error={errors.kind}>
          <Picker
            label="Type"
            value={draft.kind}
            invalid={!!errors.kind}
            onValueChange={kind => setDraft(current => changeKind(workspace, current, kind))}
            options={Object.entries(kinds)
              .filter(([value]) => !lockCurrency || value === "expense" || value === "income")
              .map(([value, label]) => ({ value, label }))}
          />
        </Field>
        <Field label="Date" error={errors.occurred_on}>
          <DatePicker
            label="Date"
            value={draft.occurred_on}
            invalid={!!errors.occurred_on}
            required
            onChange={date => set("occurred_on", date)}
          />
        </Field>
        <Field label={`Amount (${unit})`} error={errors.amount} full>
          <input
            className="entry-amount"
            value={draft.amount}
            inputMode="decimal"
            placeholder="0"
            aria-invalid={!!errors.amount}
            onBlur={() => set("amount", formatMoneyInput(draft.amount, entryCurrency))}
            onChange={event => set("amount", event.target.value)}
          />
        </Field>
        <Field label="Description" error={errors.description} full>
          <input
            value={draft.description}
            placeholder="e.g. Grocery run"
            aria-invalid={!!errors.description}
            onChange={event => set("description", event.target.value)}
          />
        </Field>
        <Field
          label={needsDestination(draft.kind) ? "From account" : "Account"}
          error={errors.account_id}
        >
          <Picker
            label={needsDestination(draft.kind) ? "From account" : "Account"}
            value={draft.account_id}
            invalid={!!errors.account_id}
            onValueChange={id =>
              setDraft(current => ({
                ...current,
                account_id: id,
                destination_account_id:
                  current.destination_account_id &&
                  currencyForAccount(workspace, current.destination_account_id) ===
                    currencyForAccount(workspace, id)
                    ? current.destination_account_id
                    : null,
              }))
            }
            options={[
              { value: "", label: "Choose account" },
              ...availableAccounts(false).map(account => ({
                value: account.id,
                label: `${account.name} · ${accountCurrency(account)}`,
              })),
            ]}
          />
        </Field>
        {needsDestination(draft.kind) ? (
          <Field label="To account" error={errors.destination_account_id}>
            <Picker
              label="To account"
              value={draft.destination_account_id ?? ""}
              invalid={!!errors.destination_account_id}
              onValueChange={id => set("destination_account_id", id || null)}
              options={[
                { value: "", label: "Choose account" },
                ...availableAccounts(true)
                  .filter(account => account.id !== draft.account_id)
                  .map(account => ({ value: account.id, label: account.name })),
              ]}
            />
          </Field>
        ) : (
          <Field label="Category" error={errors.category_id}>
            <Picker
              label="Category"
              value={draft.category_id ?? ""}
              invalid={!!errors.category_id}
              onValueChange={id => set("category_id", id || null)}
              options={[
                { value: "", label: "Uncategorized" },
                ...activeCategories.map(category => ({
                  value: category.id,
                  label: category.name,
                  swatch: category.color,
                })),
              ]}
            />
          </Field>
        )}
        {draft.kind === "expense" && (
          <fieldset className="reimbursement-choice full">
            <legend>Reimbursement</legend>
            {(["none", "partial", "full", "split"] as const).map((value, index) => (
              <label key={value}>
                <input
                  type="radio"
                  value={value}
                  checked={claim === value}
                  onChange={() => {
                    if (value === "split" && !draft.people) {
                      set("people", [
                        {
                          id: draft.id,
                          amount: claim === "full" ? draft.amount : draft.reimbursable,
                          counterparty: draft.counterparty,
                          due_on: draft.due_on,
                        },
                        blankShare(),
                      ]);
                    }
                    setClaim(value);
                  }}
                  name="reimbursement-mode"
                />
                <span>{["None", "Partial", "Full amount", "Split by person"][index]}</span>
              </label>
            ))}
            {claim === "none" && errors.reimbursable && (
              <small className="field-error full" role="alert">
                {errors.reimbursable}
              </small>
            )}
          </fieldset>
        )}
        {draft.kind === "expense" && claim === "split" && (
          <SplitShares
            workspace={workspace}
            draft={draft}
            setDraft={setDraft}
            currency={entryCurrency}
            errors={errors}
          />
        )}
        {draft.kind === "expense" && (claim === "partial" || claim === "full") && (
          <>
            <Field
              label={`Reimbursable amount (${unit})`}
              error={errors.reimbursable}
              hint={claim === "full" ? "Matches the full expense amount." : undefined}
            >
              <input
                value={claim === "full" ? draft.amount : draft.reimbursable}
                readOnly={claim === "full"}
                aria-invalid={!!errors.reimbursable}
                inputMode="decimal"
                placeholder="0"
                onBlur={() => {
                  if (claim === "partial") {
                    set("reimbursable", formatMoneyInput(draft.reimbursable, entryCurrency));
                  }
                }}
                onChange={event => set("reimbursable", event.target.value)}
              />
            </Field>
            <Field label="Owed by" error={errors.counterparty}>
              <PersonInput
                options={people}
                value={draft.counterparty}
                invalid={!!errors.counterparty}
                onChange={name => set("counterparty", name)}
              />
            </Field>
            <Field label="Due date (optional)" error={errors.due_on}>
              <DatePicker
                label="Due date"
                value={draft.due_on ?? ""}
                invalid={!!errors.due_on}
                onChange={date => set("due_on", date || null)}
              />
            </Field>
          </>
        )}
        {fields.map(definition => (
          <Field
            key={definition.id}
            label={definition.label + (definition.required ? " *" : " (optional)")}
            error={errors[definition.id]}
          >
            <CustomInput
              definition={definition}
              prior={!!original}
              value={draft.custom[definition.id]}
              invalid={!!errors[definition.id]}
              set={value =>
                setDraft(current => ({
                  ...current,
                  custom: { ...current.custom, [definition.id]: value },
                }))
              }
            />
          </Field>
        ))}
        {original &&
          workspace.field_definitions
            .filter(
              definition =>
                definition.archived && Object.hasOwn(original.custom_values, definition.id),
            )
            .map(definition => (
              <div className="archived-field" key={definition.id}>
                <span>{definition.label} (archived)</span>
                <strong>{String(original.custom_values[definition.id])}</strong>
              </div>
            ))}
        <Field label="Notes (optional)" full>
          <textarea
            value={draft.notes}
            rows={2}
            onChange={event => set("notes", event.target.value)}
          />
        </Field>
      </div>
      {beforeTracking.length > 0 && (
        <p className="history-note" role="status">
          This entry predates tracking for {beforeTracking.map(account => account.name).join(", ")}.
          It appears in reports, and the affected tracked{" "}
          {beforeTracking.length === 1 ? "balance stays" : "balances stay"} the same.
        </p>
      )}
    </>
  );
}

"use client";

import { EntryFields } from "@/components/EntryFields";
import type { DraftPreview } from "@/lib/ai-contract";
import {
  type EntryDraft,
  money,
  parseMoney,
  type ReimbursementMode,
  type Workspace,
} from "@/lib/ledger";

export function DraftCard({
  workspace,
  preview,
  index,
  selected,
  open,
  claim,
  locked,
  onSelect,
  onEdit,
  onClaim,
}: {
  workspace: Workspace;
  preview: DraftPreview;
  index: number;
  selected: boolean;
  open: true | undefined;
  claim: ReimbursementMode;
  locked: boolean;
  onSelect: (checked: boolean) => void;
  onEdit: (update: (draft: EntryDraft) => EntryDraft) => void;
  onClaim: (mode: ReimbursementMode) => void;
}) {
  const amount = parseMoney(preview.draft.amount, preview.currency);
  return (
    <div className="assistant-draft">
      <label className="assistant-select-row">
        <input
          type="checkbox"
          checked={selected}
          disabled={locked}
          onChange={e => onSelect(e.target.checked)}
        />
        <span>
          <strong>
            {index + 1}. {preview.draft.description || "Untitled entry"}
          </strong>
          <small>
            {preview.draft.occurred_on || "Date needed"} ·{" "}
            {amount === null ? "Amount needed" : money(amount, preview.currency)}
          </small>
        </span>
      </label>
      {!!preview.duplicates.length && (
        <p className="form-message error">
          Possible duplicate. Select only if this is a separate transaction.
        </p>
      )}
      {preview.warnings.map((warning, n) => (
        <p className="history-note" key={n}>
          {warning}
        </p>
      ))}
      {!!Object.keys(preview.errors).length && (
        <p className="form-message error">Review: {Object.values(preview.errors).join(" ")}</p>
      )}
      {preview.source && (
        <blockquote className="assistant-source">
          <strong>
            {preview.source.filename}
            {preview.source.page ? ` · page ${preview.source.page}` : ""}
          </strong>
          <p>{preview.source.quote}</p>
        </blockquote>
      )}
      <details open={open}>
        <summary>Edit entry details</summary>
        <fieldset disabled={locked}>
          <EntryFields
            workspace={workspace}
            draft={preview.draft}
            setDraft={onEdit}
            currency={preview.currency}
            errors={preview.errors}
            claim={claim}
            setClaim={onClaim}
            lockCurrency
          />
        </fieldset>
      </details>
    </div>
  );
}

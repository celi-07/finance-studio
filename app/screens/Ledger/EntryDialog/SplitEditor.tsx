"use client";

import { SplitShares } from "@/components/EntryFields/SplitShares";
import { type Currency, currencyForAccount, type EntryDraft, type Workspace } from "@/lib/ledger";

export function SplitEditor({
  workspace,
  splitRow,
  splitIndex,
  currency,
  errors,
  updateRow,
  closeSplit,
}: {
  workspace: Workspace;
  splitRow: EntryDraft;
  splitIndex: number;
  currency: Currency;
  errors: Record<string, string>;
  updateRow: (row: EntryDraft, change: (item: EntryDraft) => EntryDraft) => void;
  closeSplit: (rowId: string) => void;
}) {
  return (
    <section
      className="panel sheet-split-editor"
      id="sheet-split-editor"
      tabIndex={-1}
      aria-label={"Reimbursement split for row " + (splitIndex + 1)}
    >
      <div className="sheet-split-heading">
        <h3>Reimbursement split · Row {splitIndex + 1}</h3>
        <button className="button quiet" type="button" onClick={() => closeSplit(splitRow.id)}>
          Done
        </button>
      </div>
      <SplitShares
        workspace={workspace}
        draft={splitRow}
        setDraft={change => updateRow(splitRow, change)}
        currency={
          splitRow.account_id ? currencyForAccount(workspace, splitRow.account_id) : currency
        }
        errors={errors}
      />
      <button
        className="button quiet"
        type="button"
        onClick={() => {
          updateRow(splitRow, row => ({ ...row, people: undefined }));
          closeSplit(splitRow.id);
        }}
      >
        Use single reimbursement
      </button>
    </section>
  );
}

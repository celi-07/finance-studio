"use client";

import { useState } from "react";
import { Field } from "@/components/Field";
import { value } from "@/components/formValue";
import { TaskForm } from "@/components/TaskForm";
import type { FinanceBook } from "@/lib/ledger";

export function DeleteSheetDialog({
  book,
  close,
  onDelete,
}: {
  book: FinanceBook;
  close: () => void;
  onDelete: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const matches = name.trim() === book.name;
  return (
    <TaskForm
      title="Delete this sheet?"
      subtitle={book.name}
      close={close}
      label="Delete sheet"
      destructive
      disabled={!matches}
      submit={async data => {
        if (value(data, "sheet-name") !== book.name) {
          throw Error("Enter the sheet’s exact name.");
        }
        await onDelete();
      }}
    >
      <p className="full muted">
        This permanently deletes the sheet and its accounts, transactions, reimbursements,
        investments, goals, and settings.
      </p>
      <Field label="Type the sheet name to confirm" full>
        <input
          name="sheet-name"
          value={name}
          autoComplete="off"
          onChange={event => setName(event.target.value)}
          required
        />
      </Field>
    </TaskForm>
  );
}

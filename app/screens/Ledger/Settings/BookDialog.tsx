"use client";

import { useState } from "react";
import { Field } from "@/components/Field";
import { value } from "@/components/formValue";
import { TaskForm } from "@/components/TaskForm";
import { type FinanceBook, newId } from "@/lib/ledger";

export function BookDialog({
  book,
  books,
  onSave,
  close,
}: {
  book?: FinanceBook;
  books: FinanceBook[];
  onSave: (book: FinanceBook) => Promise<void>;
  close: () => void;
}) {
  const [id] = useState(newId);
  return (
    <TaskForm
      title={book ? "Rename sheet" : "Add finance sheet"}
      subtitle="Give this part of your finances its own accounts, categories and entries."
      close={close}
      label={book ? "Save name" : "Create sheet"}
      submit={async data => {
        const name = value(data, "name");
        if (!name || name.length > 60) {
          throw Error("Enter a sheet name up to 60 characters.");
        }
        if (
          name.toLowerCase() === "personal" ||
          books.some(item => item.id !== book?.id && item.name.toLowerCase() === name.toLowerCase())
        ) {
          throw Error("A sheet with this name already exists.");
        }
        await onSave({ id: book?.id ?? id, name });
      }}
    >
      <Field label="Sheet name" full>
        <input
          name="name"
          defaultValue={book?.name}
          placeholder="e.g. Small business"
          maxLength={60}
          required
        />
      </Field>
    </TaskForm>
  );
}

"use client";

import { ChevronDown, Plus } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { maxRows } from "./spreadsheet";

export function AddRows({
  rowCount,
  dialog,
  working,
  addRows,
}: {
  rowCount: number;
  dialog: HTMLDialogElement | null;
  working: boolean;
  addRows: (count: number) => void;
}) {
  return (
    <div className="row-actions" role="group" aria-label="Add spreadsheet rows">
      <button
        type="button"
        className="button quiet"
        onClick={() => addRows(1)}
        disabled={rowCount >= maxRows || working}
      >
        <Plus size={16} /> Add row
      </button>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger
          className="button quiet row-actions-menu"
          type="button"
          aria-label="Add multiple rows"
          disabled={rowCount > maxRows - 2 || working}
        >
          <ChevronDown size={16} aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal container={dialog ?? undefined}>
          <DropdownMenu.Content
            className="picker-menu row-menu"
            sideOffset={6}
            align="end"
            collisionPadding={10}
          >
            {[2, 5, 10, 25].map(count => (
              <DropdownMenu.Item
                className="picker-option"
                key={count}
                disabled={rowCount + count > maxRows}
                onSelect={() => addRows(count)}
              >
                Add {count} rows
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}

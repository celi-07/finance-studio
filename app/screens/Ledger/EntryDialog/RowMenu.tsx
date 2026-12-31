"use client";

import { ListPlus } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { maxRows } from "./spreadsheet";

export function RowMenu({
  index,
  rowCount,
  dialog,
  working,
  onInsert,
  onMove,
}: {
  index: number;
  rowCount: number;
  dialog: HTMLDialogElement | null;
  working: boolean;
  onInsert: (position: "above" | "below") => void;
  onMove: (offset: number) => void;
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        type="button"
        className="icon-button"
        title="Row actions"
        aria-label={"Actions for row " + (index + 1)}
        disabled={working}
      >
        <ListPlus size={15} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal container={dialog ?? undefined}>
        <DropdownMenu.Content
          className="picker-menu row-menu"
          sideOffset={6}
          align="start"
          collisionPadding={10}
        >
          <DropdownMenu.Item
            className="picker-option"
            disabled={rowCount >= maxRows}
            onSelect={() => onInsert("above")}
          >
            Insert row above
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className="picker-option"
            disabled={rowCount >= maxRows}
            onSelect={() => onInsert("below")}
          >
            Insert row below
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className="picker-option"
            disabled={index === 0}
            onSelect={() => onMove(-1)}
          >
            Move row up
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className="picker-option"
            disabled={index === rowCount - 1}
            onSelect={() => onMove(1)}
          >
            Move row down
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

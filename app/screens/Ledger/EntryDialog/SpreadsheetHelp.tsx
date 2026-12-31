"use client";

export function SpreadsheetHelp() {
  return (
    <div className="bulk-help">
      <strong>Paste from Excel or Sheets</strong>
      <p>
        Use account and category names from this sheet. Each row uses its account’s currency. Enter
        dates like 2026-11-07 or 07/11/2026. Use the person-plus button in an expense’s
        Reimbursement column to add several people.
      </p>
      <p>
        Tap Alt while focused in the grid to switch between cell navigation and text editing. Press
        F2 to edit the current cell. Drag a row by its grip, or use its row menu.
      </p>
      <p>
        Drag a cell’s corner up or down to fill. Shift-click for a range, or Ctrl/⌘-click to select
        individual cells in the same row. Ctrl/⌘+D copies from above, and Alt+Shift+↑ copies from
        below.
      </p>
    </div>
  );
}

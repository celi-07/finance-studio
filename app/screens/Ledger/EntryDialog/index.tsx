"use client";

import {
  type ClipboardEvent,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useRef,
  useState,
} from "react";
import { CircleAlert, GripVertical, HandCoins, Trash2, UserRoundPlus } from "lucide-react";
import { EntryFields } from "@/components/EntryFields";
import {
  blankShare,
  hasDestination,
  splitValidationMessage,
} from "@/components/EntryFields/entryRules";
import { Modal } from "@/components/Modal";
import {
  accountCurrency,
  activeFields,
  blankDraft,
  type Currency,
  currencyForAccount,
  draftFrom,
  type Entry,
  type EntryDraft,
  formatMoneyInput,
  fullReimbursement,
  groupNumber,
  historicalAccounts,
  type Kind,
  kinds,
  type ReimbursementMode,
  validateFormEntry,
  validateSpreadsheetEntry,
  type Workspace,
  workspaceForCurrency,
} from "@/lib/ledger";
import { AddRows } from "./AddRows";
import { RowMenu } from "./RowMenu";
import { SplitEditor } from "./SplitEditor";
import {
  batchValidationMessage,
  cellDirections,
  kindMatch,
  maxRows,
  requiredColumns,
  splitColumns,
} from "./spreadsheet";
import { SpreadsheetChoice } from "./SpreadsheetChoice";
import { SpreadsheetHelp } from "./SpreadsheetHelp";

type Props = {
  workspace: Workspace;
  month: string;
  currency: Currency;
  original?: Entry;
  kind?: Kind;
  preset?: string;
  initialBulk?: boolean;
  onSave: (entries: Entry[]) => Promise<void>;
  onDelete?: (entry: Entry) => void;
  onClose: () => void;
  onPayment?: () => void;
};

export function EntryDialog({
  workspace,
  month,
  currency,
  original,
  kind,
  preset,
  initialBulk,
  onSave,
  onDelete,
  onClose,
  onPayment,
}: Props) {
  const make = () => {
    const scope = workspaceForCurrency(
      workspace,
      preset ? currencyForAccount(workspace, preset) : currency,
    );

    return blankDraft(scope.accounts.length ? scope : workspace, month, kind, preset);
  };

  const originalCurrency = original ? currencyForAccount(workspace, original.account_id) : currency;

  const [draft, setDraft] = useState(() =>
    original ? draftFrom(original, originalCurrency) : make(),
  );

  const [bulk, setBulk] = useState(!!initialBulk);

  const makeRow = () => ({
    ...make(),
    occurred_on: "",
    kind: "",
    account_id: "",
    destination_account_id: null,
  });

  const [rows, setRows] = useState<EntryDraft[]>(() => [makeRow()]);
  const [splitRowId, setSplitRowId] = useState<string | null>(null);

  const splitIndex = rows.findIndex(
    row => row.id === splitRowId && row.kind === "expense" && row.people,
  );

  const splitRow = rows[splitIndex];
  const [editingAmount, setEditingAmount] = useState<string | null>(null);

  const [selected, setSelected] = useState<{
    row: string;
    anchor: number;
    columns: number[];
  } | null>(null);

  const [fill, setFill] = useState<{ start: number; end: number; columns: number[] } | null>(null);
  const dragFill = useRef<typeof fill>(null);
  const [rowMove, setRowMove] = useState<{ source: string; target: string } | null>(null);
  const dragRow = useRef<typeof rowMove>(null);
  const movingRowIndex = rowMove ? rows.findIndex(row => row.id === rowMove.source) : -1;
  const editingCell = useRef(false);
  const [arrowNavigation, setArrowNavigation] = useState(true);
  const altTap = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<HTMLDialogElement | null>(null);

  const bindGrid = useCallback((node: HTMLDivElement | null) => {
    grid.current = node;
    setDialog(node?.closest("dialog") ?? null);
  }, []);

  const [rowErrors, setRowErrors] = useState<Record<string, Record<string, string>>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");
  const [working, setWorking] = useState(false);

  const [claim, setClaim] = useState<ReimbursementMode>(() =>
    original?.reimbursement_claims
      ? "split"
      : original?.reimbursable_minor
        ? original.reimbursable_minor === original.amount_minor
          ? "full"
          : "partial"
        : "none",
  );

  const fields = activeFields(workspace);

  const earlyRows = rows.filter(
    row =>
      (row.description.trim() || row.amount.trim()) && historicalAccounts(workspace, row).length,
  ).length;

  const fixedColumns = [
    [
      "occurred_on",
      "Date",
      "Date the transaction happened. Type YYYY-MM-DD or DD/MM/YYYY, or pick a day.",
    ],
    [
      "kind",
      "Type",
      "How the money moved, such as income, expense, transfer, or an investment movement.",
    ],
    ["description", "Description", "A short name for the transaction, such as Groceries."],
    ["amount", "Amount", "Full transaction amount in the source account’s currency."],
    [
      "account_id",
      "Account",
      "The account the money came from, or the account that received income.",
    ],
    [
      "category_id",
      "Category",
      "Optional label for an income or expense. The options follow the selected type.",
    ],
    [
      "destination_account_id",
      "Destination",
      "Receiving account for a transfer or investment movement. Use the same currency.",
    ],
    [
      "reimbursable",
      "Reimbursement (optional)",
      "Choose Full to use the expense amount, or enter a partial amount.",
    ],
    ["counterparty", "Owed by", "The person or organization paying the reimbursement."],
    [
      "due_on",
      "Due date",
      "Optional deadline for the reimbursement. Leave blank if there is no deadline.",
    ],
    ["notes", "Notes", "Optional context to keep with the transaction."],
  ] as const;

  const columns = [
    ...fixedColumns,
    ...fields.map(
      field =>
        [
          field.id,
          field.label,
          `${field.required ? "Required" : "Optional"} custom field · ${field.field_type}.`,
        ] as const,
    ),
  ];

  const fieldById = new Map(fields.map(field => [field.id, field]));

  const match = (name: string, items: { id: string; name: string }[]) =>
    items.find(
      item => item.name.toLowerCase() === name.trim().toLowerCase() || item.id === name.trim(),
    )?.id ?? name.trim();

  function cellText(row: EntryDraft, key: string): string {
    if (fieldById.has(key)) {
      return String(row.custom[key] ?? "");
    }
    const value = row[key as keyof EntryDraft];
    if (typeof value !== "string") {
      return "";
    }
    if (key === "account_id" || key === "destination_account_id") {
      return workspace.accounts.find(account => account.id === value)?.name ?? value;
    }
    if (key === "category_id") {
      return workspace.categories.find(category => category.id === value)?.name ?? value;
    }
    return key === "kind" && Object.hasOwn(kinds, value) ? kinds[value as Kind] : value;
  }

  function assign(row: EntryDraft, key: string, value: string): EntryDraft {
    const field = fieldById.get(key);
    if (field) {
      let next: string | boolean = value;
      if (field.field_type === "checkbox") {
        const choice = value.trim();
        if (/^(true|yes|1|checked|x)$/i.test(choice)) {
          next = true;
        } else if (/^(false|no|0|unchecked)$/i.test(choice)) {
          next = false;
        }
      }
      return { ...row, custom: { ...row.custom, [key]: next } };
    }
    if (row.people && splitColumns.has(key)) {
      return row;
    }
    if (key === "kind") {
      const kind = kindMatch(value);
      const category = row.category_id;
      const typedCategory = category && !workspace.categories.some(item => item.id === category);

      const category_id = typedCategory
        ? match(
            category,
            workspace.categories.filter(item => item.applicable_kind === kind),
          )
        : category;

      return {
        ...row,
        kind,
        category_id,
        destination_account_id: hasDestination(kind) ? row.destination_account_id : null,
      };
    }
    if (key === "destination_account_id" && !hasDestination(row.kind)) {
      return row;
    }
    if (key === "account_id" || key === "destination_account_id") {
      return { ...row, [key]: match(value, workspace.accounts) };
    }
    if (key === "category_id") {
      const typed = value.trim();
      const exact = workspace.categories.find(category => category.id === typed);

      const choices = workspace.categories.filter(
        category =>
          !category.archived &&
          (!Object.hasOwn(kinds, row.kind) || category.applicable_kind === row.kind) &&
          category.name.toLowerCase() === typed.toLowerCase(),
      );

      return {
        ...row,
        category_id: (exact?.id ?? (choices.length === 1 ? choices[0].id : typed)) || null,
      };
    }
    return { ...row, [key]: value };
  }

  const usedRow = (row: EntryDraft) =>
    !!row.people?.length || columns.some(([key]) => cellText(row, key).trim());

  const validateRow = (row: EntryDraft) => validateSpreadsheetEntry(workspace, row);

  function updateCell(row: EntryDraft, key: string, value: string) {
    updateRow(row, item => assign(item, key, value));
  }

  function updateRow(row: EntryDraft, change: (item: EntryDraft) => EntryDraft) {
    setRows(current => current.map(item => (item.id === row.id ? change(item) : item)));
    if (!rowErrors[row.id]) {
      return;
    }
    const edited = change(row);
    const errors = usedRow(edited) ? validateRow(edited).errors : undefined;
    const next = { ...rowErrors };
    if (errors) {
      next[row.id] = errors;
    } else {
      delete next[row.id];
    }
    setRowErrors(next);
    if (
      !Object.keys(next).length &&
      (problem === batchValidationMessage || problem === splitValidationMessage)
    ) {
      setProblem("");
    }
  }

  function openSplit(row: EntryDraft) {
    if (!row.people) {
      const amount =
        row.reimbursable.trim().toLowerCase() === fullReimbursement.toLowerCase()
          ? row.amount
          : row.reimbursable;

      const people = [
        { id: row.id, amount, counterparty: row.counterparty, due_on: row.due_on },
        blankShare(),
      ];

      updateRow(row, item => ({ ...item, people }));
    }
    setSplitRowId(row.id);
    requestAnimationFrame(() => document.getElementById("sheet-split-editor")?.focus());
  }

  function closeSplit(rowId: string) {
    setSplitRowId(null);
    requestAnimationFrame(() => document.getElementById("sheet-split-" + rowId)?.focus());
  }

  function paste(event: ClipboardEvent<HTMLInputElement>, rowIndex: number, columnIndex: number) {
    const value = event.clipboardData.getData("text/plain");
    if (!/[\t\r\n]/.test(value)) {
      return;
    }
    event.preventDefault();

    const pasted = value
      .replace(/\r\n?/g, "\n")
      .replace(/\n+$/, "")
      .split("\n")
      .map(line => line.split("\t"));

    const hasHeader =
      columnIndex === 0 &&
      /^(date|occurred_on)$/i.test(pasted[0]?.[0]?.trim() ?? "") &&
      /^(type|kind)$/i.test(pasted[0]?.[1]?.trim() ?? "");

    if (hasHeader) {
      pasted.shift();
    }
    if (rowIndex + pasted.length > maxRows) {
      setProblem("Paste up to 250 rows at a time.");
      return;
    }
    if (pasted.some(line => line.length + columnIndex > columns.length)) {
      setProblem(
        "The pasted cells exceed the available columns. Start at the matching first column.",
      );
      return;
    }

    const destinationOffset =
      columns.findIndex(([key]) => key === "destination_account_id") - columnIndex;

    const typeOffset = columns.findIndex(([key]) => key === "kind") - columnIndex;

    const skippedDestination = pasted.some(
      (line, offset) =>
        line[destinationOffset]?.trim() &&
        !hasDestination(kindMatch(line[typeOffset] ?? rows[rowIndex + offset]?.kind ?? "")),
    );

    setProblem(
      skippedDestination
        ? "Skipped pasted destinations on rows without a transfer or investment movement type."
        : "",
    );
    setRowErrors({});
    setRows(current => {
      const next = [...current];
      pasted.forEach((line, offset) => {
        const index = rowIndex + offset;
        let row = next[index] ?? makeRow();
        line.forEach((cell, i) => {
          row = assign(row, columns[columnIndex + i][0], cell);
        });
        next[index] = row;
      });
      return next;
    });
  }

  function selectCell(event: MouseEvent<HTMLInputElement>, row: string, column: number) {
    const range = event.shiftKey;
    const toggle = event.ctrlKey || event.metaKey;
    setSelected(current => {
      if (!current || current.row !== row || (!range && !toggle)) {
        return { row, anchor: column, columns: [column] };
      }
      if (range) {
        const first = Math.min(current.anchor, column);
        return {
          ...current,
          columns: Array.from(
            { length: Math.abs(current.anchor - column) + 1 },
            (_, index) => first + index,
          ),
        };
      }

      const next = current.columns.includes(column)
        ? current.columns.filter(value => value !== column)
        : [...current.columns, column];

      return next.length
        ? { row, anchor: next.includes(column) ? column : next.at(-1)!, columns: next }
        : null;
    });
  }

  function fillFrom(start: number, end: number, selectedColumns: number[]) {
    if (end === start) {
      return;
    }
    const keys = selectedColumns.toSorted((a, b) => a - b).map(column => columns[column][0]);
    setRows(current => {
      const source = current[start];
      if (!source) {
        return current;
      }

      const cells = keys
        .filter(
          key =>
            (!source.people || !splitColumns.has(key)) &&
            (key !== "destination_account_id" || hasDestination(source.kind)),
        )
        .map(key => [key, cellText(source, key)] as const);

      return current.map((row, index) =>
        index !== start && index >= Math.min(start, end) && index <= Math.max(start, end)
          ? cells.reduce((next, [key, value]) => assign(next, key, value), row)
          : row,
      );
    });
    setRowErrors({});
  }

  function beginFill(event: PointerEvent<HTMLButtonElement>, start: number, column: number) {
    if (working || event.button !== 0 || dragRow.current) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    const selectedColumns =
      selected?.row === rows[start].id && selected.columns.includes(column)
        ? selected.columns
        : [column];

    dragFill.current = { start, end: start, columns: selectedColumns };
    setFill(dragFill.current);
  }

  function rowAtPointer(event: PointerEvent<HTMLElement>) {
    if (!grid.current) {
      return;
    }
    const area = grid.current.getBoundingClientRect();
    if (event.clientY > area.bottom - 24) {
      grid.current.scrollTop += 16;
    } else if (event.clientY < area.top + 45) {
      grid.current.scrollTop -= 16;
    }
    const bodyTop = grid.current.querySelector("thead")?.getBoundingClientRect().bottom ?? area.top;

    const row = document
      .elementFromPoint(
        Math.min(area.right - 4, Math.max(area.left + 4, event.clientX)),
        Math.min(area.bottom - 4, Math.max(bodyTop + 1, event.clientY)),
      )
      ?.closest<HTMLElement>("tr[data-sheet-row]");

    if (row) {
      return Number(row.dataset.sheetRow);
    }
  }

  function moveFill(event: PointerEvent<HTMLButtonElement>) {
    const selection = dragFill.current;
    if (!selection) {
      return;
    }
    const end = rowAtPointer(event);
    if (end === undefined || end === selection.end) {
      return;
    }
    dragFill.current = { ...selection, end };
    setFill(dragFill.current);
  }

  function finishFill(commit: boolean) {
    const selection = dragFill.current;
    dragFill.current = null;
    setFill(null);
    if (selection && commit) {
      fillFrom(selection.start, selection.end, selection.columns);
    }
  }

  function addRows(count: number, anchorId?: string, position: "above" | "below" = "above") {
    setRows(current => {
      const anchor = anchorId ? current.findIndex(row => row.id === anchorId) : current.length;
      if (anchor < 0) {
        return current;
      }
      const at = anchorId && position === "below" ? anchor + 1 : anchor;
      const inserted = Array.from({ length: Math.min(count, maxRows - current.length) }, makeRow);
      return [...current.slice(0, at), ...inserted, ...current.slice(at)];
    });
  }

  function moveRow(sourceId: string, targetId: string) {
    if (sourceId === targetId) {
      return;
    }
    setRows(current => {
      const source = current.findIndex(row => row.id === sourceId);
      const target = current.findIndex(row => row.id === targetId);
      if (source < 0 || target < 0) {
        return current;
      }
      const next = [...current];
      const [row] = next.splice(source, 1);
      next.splice(target, 0, row);
      return next;
    });
  }

  function beginRowMove(event: PointerEvent<HTMLSpanElement>, rowId: string) {
    if (working || event.button !== 0 || !event.isPrimary || rows.length < 2 || dragFill.current) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRow.current = { source: rowId, target: rowId };
    setRowMove(dragRow.current);
  }

  function previewRowMove(event: PointerEvent<HTMLSpanElement>) {
    const move = dragRow.current;
    if (!move) {
      return;
    }
    const index = rowAtPointer(event);
    const target = index === undefined ? undefined : rows[index]?.id;
    if (!target || target === move.target) {
      return;
    }
    dragRow.current = { ...move, target };
    setRowMove(dragRow.current);
  }

  function finishRowMove(event?: PointerEvent<HTMLSpanElement>) {
    const move = dragRow.current;
    dragRow.current = null;
    setRowMove(null);
    const area = grid.current?.getBoundingClientRect();
    if (
      move &&
      event &&
      area &&
      event.clientX >= area.left &&
      event.clientX < area.right &&
      event.clientY >= area.top &&
      event.clientY < area.bottom
    ) {
      moveRow(move.source, move.target);
    }
  }

  function focusCell(index: number, col: number) {
    const input = grid.current?.querySelector<HTMLInputElement>("#cell-" + index + "-" + col);
    if (!input || input.disabled) {
      return false;
    }
    input.focus();
    setSelected({ row: rows[index].id, anchor: col, columns: [col] });
    return true;
  }

  function toggleArrowNavigation() {
    editingCell.current = false;
    setArrowNavigation(current => !current);
  }

  function trackAlt(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Alt" && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      if (!event.repeat) {
        altTap.current = true;
      }
      event.preventDefault();
    } else {
      altTap.current = false;
    }
  }

  function releaseAlt(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Alt" || !altTap.current) {
      return;
    }
    altTap.current = false;
    event.preventDefault();
    toggleArrowNavigation();
  }

  function advance(event: KeyboardEvent<HTMLInputElement>, index: number, col: number) {
    if (event.nativeEvent.isComposing || working) {
      return;
    }
    const copyFromBelow = event.altKey && event.shiftKey && event.key === "ArrowUp";

    const copyFromAbove =
      (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === "d";

    const sourceIndex = index + (copyFromBelow ? 1 : -1);
    if ((copyFromBelow || copyFromAbove) && sourceIndex >= 0 && sourceIndex < rows.length) {
      event.preventDefault();

      const selectedColumns =
        selected?.row === rows[index].id && selected.columns.includes(col)
          ? selected.columns
          : [col];

      fillFrom(sourceIndex, index, selectedColumns);
      return;
    }
    if (event.key === "F2") {
      event.preventDefault();
      editingCell.current = true;
      const input = event.currentTarget;
      input.setSelectionRange(input.value.length, input.value.length);
      return;
    }
    if (editingCell.current && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      editingCell.current = false;
      return;
    }
    if (!Object.hasOwn(cellDirections, event.key)) {
      return;
    }
    const enter = event.key === "Enter";
    if (
      !enter &&
      (!arrowNavigation ||
        editingCell.current ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey)
    ) {
      return;
    }
    event.preventDefault();
    const [rowStep, columnStep] = cellDirections[event.key as keyof typeof cellDirections];
    let nextRow = index + rowStep;
    let nextColumn = col + columnStep;
    while (
      nextRow >= 0 &&
      nextRow < rows.length &&
      nextColumn >= 0 &&
      nextColumn < columns.length
    ) {
      if (focusCell(nextRow, nextColumn)) {
        return;
      }
      nextRow += rowStep;
      nextColumn += columnStep;
    }
    if (enter && rows.length < maxRows) {
      addRows(1);
      setSelected(null);
      requestAnimationFrame(() =>
        grid.current?.querySelector<HTMLInputElement>("#cell-" + nextRow + "-" + col)?.focus(),
      );
    }
  }

  async function saveForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) {
      return;
    }
    setProblem("");
    const result = validateFormEntry(workspace, draft, claim);
    setErrors(result.errors ?? {});
    if (!result.entry) {
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('dialog [aria-invalid="true"]')?.focus(),
      );
      return;
    }

    const saveAnother =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "another";

    setWorking(true);
    try {
      await onSave([result.entry]);
      if (saveAnother) {
        setDraft(make());
        setClaim("none");
      } else {
        onClose();
      }
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "The entry could not be saved.");
    } finally {
      setWorking(false);
    }
  }

  async function saveRows(event: FormEvent) {
    event.preventDefault();
    if (working || splitRow) {
      return;
    }
    const filled = rows.filter(usedRow);
    if (!filled.length) {
      setProblem("Enter at least one row to save.");
      return;
    }
    const parsed = filled.map(row => [row.id, validateRow(row)] as const);

    const invalid = Object.fromEntries(
      parsed.flatMap(([id, result]) => (result.errors ? [[id, result.errors]] : [])),
    );

    setRowErrors(invalid);
    if (Object.keys(invalid).length) {
      const invalidSplit = filled.find(
        row =>
          row.people &&
          row.kind === "expense" &&
          Object.keys(invalid[row.id] ?? {}).some(
            key =>
              key === "reimbursable" || row.people?.some(person => key.startsWith(person.id + "-")),
          ),
      );

      setProblem(
        invalidSplit &&
          Object.values(invalid).every(
            errors => !Object.keys(errors).some(key => requiredColumns.has(key)),
          )
          ? splitValidationMessage
          : batchValidationMessage,
      );
      if (invalidSplit) {
        setSplitRowId(invalidSplit.id);
      }
      requestAnimationFrame(() =>
        (
          document.querySelector<HTMLElement>('dialog [aria-invalid="true"]:not(:disabled)') ??
          document.getElementById("sheet-split-editor")
        )?.focus(),
      );
      return;
    }
    setProblem("");
    setWorking(true);
    try {
      await onSave(parsed.flatMap(([, result]) => (result.entry ? [result.entry] : [])));
      onClose();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "The rows could not be saved.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <Modal
      title={original ? "Edit entry" : "Add entries"}
      subtitle={
        original ? "Update the details in your ledger." : "Choose how to enter your transactions."
      }
      onClose={onClose}
      wide={bulk}
      accentHeader
      locked={working}
    >
      {!original && (
        <div className="entry-toolbar">
          <div
            className="mode-switch segmented"
            style={{ "--selection": bulk ? 1 : 0 } as CSSProperties}
            role="group"
            aria-label="Entry mode"
          >
            <button
              type="button"
              aria-pressed={!bulk}
              onClick={() => {
                setBulk(false);
                setProblem("");
              }}
            >
              Form
            </button>
            <button
              type="button"
              aria-pressed={bulk}
              onClick={() => {
                setBulk(true);
                setProblem("");
              }}
            >
              Spreadsheet
            </button>
          </div>
          {bulk && (
            <button
              type="button"
              className="button secondary sheet-arrow-toggle"
              aria-label="Move between cells with arrow keys"
              aria-pressed={arrowNavigation}
              onClick={toggleArrowNavigation}
            >
              <span>Arrow keys · {arrowNavigation ? "Cells" : "Text"}</span>
              <kbd aria-hidden="true">Alt</kbd>
            </button>
          )}
          {onPayment && (
            <button
              type="button"
              className="button secondary"
              onClick={onPayment}
              disabled={working}
            >
              <HandCoins size={16} /> Reimbursement payment
            </button>
          )}
        </div>
      )}
      {bulk ? (
        <form className="entry-mode" key="bulk" onSubmit={saveRows} noValidate>
          <SpreadsheetHelp />
          <div
            className="grid-scroll"
            ref={bindGrid}
            tabIndex={0}
            aria-label="Spreadsheet entry grid"
            onKeyDownCapture={trackAlt}
            onKeyUpCapture={releaseAlt}
            onBlurCapture={() => {
              altTap.current = false;
            }}
          >
            <table className="entry-grid">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  {columns.map(([key, label, hint]) => (
                    <th
                      key={key}
                      scope="col"
                      className={"col-" + key}
                      title={hint}
                      aria-description={hint}
                    >
                      {label}
                    </th>
                  ))}
                  <th scope="col">Remove</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr
                    key={row.id}
                    data-sheet-row={index}
                    data-row-moving={rowMove?.source === row.id || undefined}
                    data-row-drop={
                      rowMove?.target === row.id && index !== movingRowIndex
                        ? index < movingRowIndex
                          ? "above"
                          : "below"
                        : undefined
                    }
                  >
                    <th scope="row">
                      <span className="sheet-row-label">
                        {rows.length > 1 && (
                          <span
                            className="sheet-row-grip"
                            title="Drag to move row"
                            aria-hidden="true"
                            onPointerDown={event => beginRowMove(event, row.id)}
                            onPointerMove={previewRowMove}
                            onPointerUp={finishRowMove}
                            onPointerCancel={() => finishRowMove()}
                            onLostPointerCapture={() => finishRowMove()}
                          >
                            <GripVertical size={15} />
                          </span>
                        )}
                        <span>{index + 1}</span>
                        <RowMenu
                          index={index}
                          rowCount={rows.length}
                          dialog={dialog}
                          working={working}
                          onInsert={position => addRows(1, row.id, position)}
                          onMove={offset => moveRow(row.id, rows[index + offset].id)}
                        />
                      </span>
                    </th>
                    {columns.map(([key, label], col) => {
                      const error = rowErrors[row.id]?.[key];

                      const cellSelected =
                        selected?.row === row.id && selected.columns.includes(col);

                      const monetary = key === "amount" || key === "reimbursable";
                      const amountId = row.id + "/" + key;
                      const splitButton = key === "reimbursable" && row.kind === "expense";

                      const personCount = splitButton
                        ? (row.people?.filter(person => person.counterparty.trim()).length ?? 0)
                        : 0;

                      const splitLabel =
                        (row.people ? "Edit split" : "Split by person") + " for row " + (index + 1);

                      const splitCell =
                        !!row.people && row.kind === "expense" && splitColumns.has(key);

                      const destination = key === "destination_account_id";
                      const unavailableDestination = destination && !hasDestination(row.kind);
                      const disabled = splitCell || unavailableDestination;
                      const text = disabled ? "" : cellText(row, key);

                      const rowAccount = monetary
                        ? workspace.accounts.find(account => account.id === row.account_id)
                        : undefined;

                      const display =
                        monetary && editingAmount !== amountId
                          ? formatMoneyInput(
                              text,
                              rowAccount ? accountCurrency(rowAccount) : currency,
                            )
                          : text;

                      return (
                        <td
                          key={key}
                          title={
                            unavailableDestination
                              ? "Available for transfers and investment movements."
                              : undefined
                          }
                          data-selected={(!disabled && cellSelected) || undefined}
                          data-fill={
                            (!disabled &&
                              fill &&
                              fill.columns.includes(col) &&
                              index >= Math.min(fill.start, fill.end) &&
                              index <= Math.max(fill.start, fill.end)) ||
                            undefined
                          }
                        >
                          <div className="sheet-cell">
                            <input
                              id={"cell-" + index + "-" + col}
                              aria-label={"Row " + (index + 1) + ", " + label}
                              aria-invalid={!!error && !disabled}
                              aria-describedby={
                                error && !disabled ? "error-" + index + "-" + col : undefined
                              }
                              value={display}
                              disabled={disabled}
                              required={requiredColumns.has(key) || (destination && !disabled)}
                              inputMode={monetary ? "decimal" : undefined}
                              onFocus={monetary ? () => setEditingAmount(amountId) : undefined}
                              onChange={event => updateCell(row, key, event.target.value)}
                              onBlur={event => {
                                editingCell.current = false;
                                if (monetary) {
                                  setEditingAmount(null);
                                  return;
                                }
                                const value = event.target.value;

                                const next =
                                  fieldById.get(key)?.field_type === "number"
                                    ? groupNumber(value)
                                    : value;

                                if (next !== value) {
                                  updateCell(row, key, next);
                                }
                              }}
                              onClick={event => selectCell(event, row.id, col)}
                              onPaste={event => paste(event, index, col)}
                              onKeyDown={event => advance(event, index, col)}
                            />
                            {splitButton && (
                              <button
                                type="button"
                                id={"sheet-split-" + row.id}
                                className="cell-choice sheet-split-button"
                                title={splitLabel}
                                aria-label={
                                  splitLabel +
                                  (personCount
                                    ? ", " +
                                      personCount +
                                      (personCount === 1 ? " person" : " people")
                                    : "")
                                }
                                aria-expanded={splitRowId === row.id}
                                aria-controls={
                                  splitRowId === row.id ? "sheet-split-editor" : undefined
                                }
                                onClick={() => openSplit(row)}
                                disabled={working}
                              >
                                <UserRoundPlus size={15} aria-hidden="true" />
                                {personCount > 0 && (
                                  <span className="sheet-split-count" aria-hidden="true">
                                    {personCount}
                                  </span>
                                )}
                              </button>
                            )}
                            {(!splitCell || splitButton) && (
                              <SpreadsheetChoice
                                workspace={workspace}
                                row={row}
                                column={key}
                                field={fieldById.get(key)}
                                text={text}
                                label={`Choose ${label} for row ${index + 1}`}
                                choose={value => updateCell(row, key, value)}
                                disabled={disabled}
                              />
                            )}
                            {!disabled && rows.length > 1 && (cellSelected || text) && (
                              <button
                                type="button"
                                className="fill-handle"
                                tabIndex={-1}
                                aria-hidden="true"
                                onPointerDown={event => beginFill(event, index, col)}
                                onPointerMove={moveFill}
                                onPointerUp={() => finishFill(true)}
                                onPointerCancel={() => finishFill(false)}
                                onLostPointerCapture={() => finishFill(false)}
                              />
                            )}
                          </div>
                          {error && !disabled && (
                            <small className="field-error" id={"error-" + index + "-" + col}>
                              {error}
                            </small>
                          )}
                        </td>
                      );
                    })}
                    <td>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={"Remove row " + (index + 1)}
                        disabled={rows.length < 2}
                        onClick={() =>
                          setRows(current => current.filter(item => item.id !== row.id))
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {splitRow && (
            <SplitEditor
              workspace={workspace}
              splitRow={splitRow}
              splitIndex={splitIndex}
              currency={currency}
              errors={rowErrors[splitRow.id] ?? {}}
              updateRow={updateRow}
              closeSplit={closeSplit}
            />
          )}
          {earlyRows > 0 && (
            <p className="history-note" role="status">
              {earlyRows} {earlyRows === 1 ? "row predates" : "rows predate"} an account’s tracking
              date. These rows appear in reports. Earlier amounts are excluded from the affected
              balances.
            </p>
          )}
          <div className="bulk-add">
            <AddRows rowCount={rows.length} dialog={dialog} working={working} addRows={addRows} />
            {selected && selected.columns.length > 1 && (
              <span className="sheet-selection-count" role="status">
                {selected.columns.length} cells selected
              </span>
            )}
          </div>
          {problem && (
            <p className="form-message error" role="alert">
              <CircleAlert size={17} />
              {problem}
            </p>
          )}
          <div className="modal-footer">
            {splitRow && (
              <small className="sheet-save-hint" id="sheet-save-hint" role="status">
                Choose Done in the split editor to enable saving.
              </small>
            )}
            <button type="button" className="button secondary" onClick={onClose} disabled={working}>
              Cancel
            </button>
            <button
              className="button primary"
              disabled={working || !!splitRow}
              aria-describedby={splitRow ? "sheet-save-hint" : undefined}
            >
              {working ? "Saving…" : "Save all entries"}
            </button>
          </div>
        </form>
      ) : (
        <form className="entry-mode" key="form" onSubmit={saveForm} noValidate>
          <EntryFields
            workspace={workspace}
            draft={draft}
            setDraft={setDraft}
            currency={currency}
            original={original}
            errors={errors}
            claim={claim}
            setClaim={setClaim}
          />
          {problem && (
            <p className="form-message error" role="alert">
              <CircleAlert size={17} />
              {problem}
            </p>
          )}
          <div className="modal-footer">
            {original?.kind === "income" && onPayment && (
              <button
                type="button"
                className="button secondary"
                onClick={onPayment}
                disabled={working}
              >
                <HandCoins size={16} /> Link to reimbursement
              </button>
            )}
            {original && onDelete && (
              <button
                className="button danger quiet push"
                type="button"
                onClick={() => onDelete(original)}
                disabled={working}
              >
                <Trash2 size={16} /> Delete
              </button>
            )}
            <button type="button" className="button secondary" onClick={onClose} disabled={working}>
              Cancel
            </button>
            {!original && (
              <button className="button secondary" type="submit" value="another" disabled={working}>
                Save and add another
              </button>
            )}
            <button className="button primary" type="submit" disabled={working}>
              {working ? "Saving…" : "Save entry"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

import {
  editableAccounts,
  type EntryDraft,
  kinds,
  needsDestination,
  newId,
  type ReimbursementDraft,
  type Workspace,
} from "@/lib/ledger";

export const splitValidationMessage = "Review the highlighted reimbursement shares before saving.";

export const hasDestination = (kind: string) =>
  Object.hasOwn(kinds, kind) && needsDestination(kind);

export function changeKind(workspace: Workspace, draft: EntryDraft, kind: string) {
  if (draft.kind === kind) {
    return draft;
  }
  return {
    ...draft,
    kind,
    category_id: null,
    account_id: editableAccounts(workspace, kind).some(account => account.id === draft.account_id)
      ? draft.account_id
      : "",
    destination_account_id: null,
  };
}

export const blankShare = (): ReimbursementDraft => ({
  id: newId(),
  amount: "",
  counterparty: "",
  due_on: null,
});

export const savedPeople = (workspace: Workspace) =>
  workspace.reimbursement_people
    .filter(person => !person.archived)
    .toSorted((a, b) => a.name.localeCompare(b.name))
    .map(person => ({ value: person.name, label: person.name }));

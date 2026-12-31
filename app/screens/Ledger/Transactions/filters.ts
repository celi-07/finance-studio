import { accountName, activity, type Currency, type Workspace } from "@/lib/ledger";

export type Filters = { search: string; kind: string; account: string };

export function filterActivity(
  workspace: Workspace,
  period: string,
  filters: Filters,
  currency: Currency,
) {
  const query = filters.search.trim().toLowerCase();
  return activity(workspace, period, currency).filter(
    row =>
      (!filters.kind ||
        row.kind === filters.kind ||
        (filters.kind === "balance_update" && row.balanceUpdate)) &&
      (!filters.account ||
        row.accountId === filters.account ||
        row.entry?.destination_account_id === filters.account) &&
      (!query ||
        [
          row.title,
          row.category,
          accountName(workspace, row.accountId),
          row.entry?.notes,
          row.entry?.counterparty,
        ].some(value => value?.toLowerCase().includes(query))),
  );
}

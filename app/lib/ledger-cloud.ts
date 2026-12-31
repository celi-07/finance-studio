import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { emptyWorkspace, type Collection, type FinanceBook, type Workspace } from "./ledger.ts";
import type { CloudConfig } from "./ledger-cloud-config.ts";

let connection: { url: string; key: string; client: SupabaseClient } | undefined;

export function getSupabase({ url, key }: CloudConfig) {
  if (connection?.url === url && connection.key === key) {
    return connection.client;
  }

  const client = createClient(url, key, {
    auth: {
      flowType: "pkce",
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });

  connection = { url, key, client };
  return client;
}

/** This page has old data. Refreshing it is the way forward, so the app offers that. */
export class ConflictError extends Error {
  constructor(problem: string) {
    super(problem + " Refresh to get the latest version.");
  }
}

function writeIssue(error: { code: string; message: string }, fallback: string) {
  if (error.code === "P0001") {
    return Error(error.message);
  }
  if (error.code === "23505") {
    return new ConflictError("A record with these details already exists.");
  }
  if (error.code === "23503") {
    return new ConflictError("This change conflicts with a linked record.");
  }
  if (missingTable(error)) {
    return Error("Holdings need a database update first. Your other records are unaffected.");
  }
  return Error(fallback);
}

// Before migration 013, or after undoing it, the rest of the app keeps working without holdings.
const missingTable = (error: { code: string }) =>
  error.code === "PGRST205" || error.code === "42P01";

export async function loadCloud(supabase: SupabaseClient, userId: string): Promise<Workspace> {
  const collections = Object.keys(emptyWorkspace) as Collection[];

  const records = await Promise.all(
    collections.map(async collection => {
      const rows: unknown[] = [];
      const size = 500;
      for (let offset = 0; ; offset += size) {
        const { data, error } = await supabase
          .from(collection)
          .select("*")
          .eq("user_id", userId)
          .order("id")
          .range(offset, offset + size - 1);

        if (error && collection === "investment_holdings" && missingTable(error)) {
          break;
        }
        if (error) {
          throw Error("Couldn’t load your records. Try again in a moment.");
        }
        rows.push(...data);
        if (data.length < size) {
          break;
        }
      }
      return [collection, rows];
    }),
  );

  return Object.fromEntries(records) as Workspace;
}

type Filters = {
  eq: (column: string, value: unknown) => Filters;
  is: (column: string, value: null) => Filters;
};

/** Limits a change to the version that this page has, in the same statement as the change. */
function matchVersion<Query>(builder: Query, original: object) {
  let query = builder as Filters;
  if ("updated_at" in original && original.updated_at) {
    return query.eq("updated_at", original.updated_at) as Query;
  }
  // Only entries have a version, so other records are compared value by value.
  for (const [key, value] of Object.entries(original)) {
    if (["id", "user_id", "created_at"].includes(key) || value === undefined) {
      continue;
    }
    query =
      value === null
        ? query.is(key, null)
        : query.eq(key, typeof value === "object" ? JSON.stringify(value) : value);
  }
  return query as Query;
}

async function addRows<K extends Collection>(
  supabase: SupabaseClient,
  userId: string,
  collection: K,
  rows: Workspace[K],
): Promise<Workspace[K]> {
  const { data, error } = await supabase
    .from(collection)
    .upsert(
      rows.map(row => ({ ...row, user_id: userId })),
      {
        onConflict: "id",
        ignoreDuplicates: collection === "reimbursement_receipts",
      },
    )
    .select();

  if (error) {
    throw writeIssue(error, "Couldn’t save this change. Try again in a moment.");
  }
  const stored = new Map(data.map(row => [row.id, row]));
  return rows.map(row => stored.get(row.id) ?? row) as Workspace[K];
}

async function editRow<K extends Collection>(
  supabase: SupabaseClient,
  userId: string,
  collection: K,
  row: Workspace[K][number],
  original: Workspace[K][number],
): Promise<Workspace[K]> {
  const { data, error } = await matchVersion(
    supabase
      .from(collection)
      .update({ ...row, user_id: userId })
      .eq("user_id", userId)
      .eq("id", row.id),
    original,
  ).select();

  if (error) {
    throw writeIssue(error, "Couldn’t save this change. Try again in a moment.");
  }
  if (!data.length) {
    throw new ConflictError(
      "This record was changed or deleted somewhere else, so your change wasn’t saved.",
    );
  }
  return data as Workspace[K];
}

/**
 * Adds new rows, and edits existing ones only if they are still the version in `current`.
 * Returns what the database stored, even when another row failed.
 */
export async function saveCloud<K extends Collection>(
  supabase: SupabaseClient,
  userId: string,
  collection: K,
  rows: Workspace[K],
  current: Workspace[K],
) {
  const originals = new Map<string, Workspace[K][number]>(current.map(row => [row.id, row]));
  const added = rows.filter(row => !originals.has(row.id)) as Workspace[K];

  const results = await Promise.allSettled([
    ...(added.length ? [addRows(supabase, userId, collection, added)] : []),
    ...rows.flatMap(row => {
      const original = originals.get(row.id);
      return original ? [editRow(supabase, userId, collection, row, original)] : [];
    }),
  ]);

  return {
    saved: results.flatMap<Workspace[K][number]>(result =>
      result.status === "fulfilled" ? result.value : [],
    ) as Workspace[K],
    error: results.find(result => result.status === "rejected")?.reason as Error | undefined,
  };
}

export async function deleteCloud(
  supabase: SupabaseClient,
  userId: string,
  collection: Collection,
  original: { id: string },
  paymentGroup?: string,
) {
  const query = supabase.from(collection).delete().eq("user_id", userId);

  // Payments can't be edited, so a combined payment only needs its group.
  const { data, error } = await (
    paymentGroup
      ? query.eq("payment_group_id", paymentGroup)
      : matchVersion(query.eq("id", original.id), original)
  ).select("id");

  if (error) {
    throw writeIssue(error, "Couldn’t delete this record. Try again in a moment.");
  }
  if (!data.length) {
    throw new ConflictError(
      "This record was changed or deleted somewhere else, so it wasn’t deleted here.",
    );
  }
}

export async function deleteCloudSheet(supabase: SupabaseClient, book: FinanceBook) {
  const { error } = await supabase.rpc("ledger_delete_sheet", {
    sheet_id: book.id,
    confirmed_name: book.name,
  });

  if (error) {
    throw writeIssue(error, "Couldn’t delete this sheet. Try again in a moment.");
  }
}

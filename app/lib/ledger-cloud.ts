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

function writeIssue(error: { code: string; message: string }, fallback: string) {
  if (error.code === "P0001") {
    return Error(error.message);
  }
  if (error.code === "23505") {
    return Error("An entry with these details already exists. Refresh and try again.");
  }
  if (error.code === "23503") {
    return Error("This change conflicts with a linked record.");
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

export async function upsertCloud<K extends Collection>(
  supabase: SupabaseClient,
  userId: string,
  collection: K,
  rows: Workspace[K],
) {
  const { error } = await supabase.from(collection).upsert(
    rows.map(row => ({ ...row, user_id: userId })),
    {
      onConflict: "id",
      ignoreDuplicates: collection === "reimbursement_receipts",
    },
  );

  if (error) {
    throw writeIssue(error, "Couldn’t save this change. Try again in a moment.");
  }
}

export async function deleteCloud(
  supabase: SupabaseClient,
  userId: string,
  collection: Collection,
  id: string,
  paymentGroup?: string,
) {
  const { error } = await supabase
    .from(collection)
    .delete()
    .eq("user_id", userId)
    .eq(paymentGroup ? "payment_group_id" : "id", paymentGroup ?? id);

  if (error) {
    throw writeIssue(error, "Couldn’t delete this entry. Try again in a moment.");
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

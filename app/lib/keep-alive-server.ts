import { createClient } from "@supabase/supabase-js";
import { configuredCloud, type CloudConfig } from "./ledger-cloud-config.ts";

// A fixed, non-visitor bucket in the demo usage counter. The database caps it at 20 writes a day.
const KEEP_ALIVE_BUCKET = "0".repeat(64);

const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });

/** Supabase pauses idle Free projects, so a daily cron writes to the existing demo usage counter. */
export async function handleKeepAlive(env: Parameters<typeof configuredCloud>[0] = {}) {
  let cloud: CloudConfig | null;
  try {
    cloud = configuredCloud(env);
  } catch {
    cloud = null;
  }
  if (!cloud) {
    console.error(
      "Supabase keep-alive skipped: the Supabase URL or publishable key is missing or invalid.",
    );
    return json({ ok: false }, 503);
  }

  const client = createClient(cloud.url, cloud.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  // A false result means the counter is at its limit. The query still ran, so it counts as activity.
  const { error } = await client
    .rpc("ledger_ai_demo_reserve", { p_visitor_hash: KEEP_ALIVE_BUCKET })
    .abortSignal(AbortSignal.timeout(30_000));

  if (error) {
    console.error("Supabase keep-alive failed:", error.message);
    return json({ ok: false }, 503);
  }
  return json({ ok: true });
}

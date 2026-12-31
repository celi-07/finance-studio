import { handleKeepAlive } from "@/lib/keep-alive-server";

export const runtime = "nodejs";
// Without this, Next.js would prerender the response once at build time and never reach Supabase.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return handleKeepAlive();
}

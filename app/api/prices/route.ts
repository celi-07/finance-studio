import { handlePrices } from "@/lib/price-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  return handlePrices(request);
}

export async function POST(request: Request) {
  return handlePrices(request);
}

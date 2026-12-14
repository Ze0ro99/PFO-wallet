import { NextRequest, NextResponse } from "next/server";
import { getPiHorizonBase, isPiPublicKey, normalizeWalletSummary } from "@/lib/pi-horizon.mjs";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;
export async function POST(request: NextRequest) {
  let input: unknown;
  try { input = await request.json(); } catch {
    return NextResponse.json({ status: "invalid", error: "A valid JSON request body is required." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }
  const body = input && typeof input === "object" ? input as Record<string, unknown> : {};
  const network = body.network === "mainnet" || body.network === "testnet" ? body.network : null;
  const address = typeof body.address === "string" ? body.address.trim() : "";
  if (!isPiPublicKey(address)) {
    return NextResponse.json({ status: "invalid", error: "Enter a valid Pi public account address (G…); private keys and passphrases are never accepted." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }
  if (network === null) {
    return NextResponse.json({ status: "invalid", error: "Select Mainnet or Testnet explicitly." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }
  const base = getPiHorizonBase(network, process.env);
  if (!base) {
    return NextResponse.json({ status: "invalid", error: "Select Mainnet or Testnet explicitly. The two Horizon networks never cross-fallback." }, { status: 400, headers: { "Cache-Control": "private, no-store" } });
  }
  const encodedAddress = encodeURIComponent(address);
  try {
    const [accountResponse, operationsResponse] = await Promise.all([
      fetch(base + "/accounts/" + encodedAddress, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(6500) }),
      fetch(base + "/accounts/" + encodedAddress + "/operations?order=desc&limit=10", { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(6500) })
    ]);
    if (accountResponse.status === 404) {
      return NextResponse.json({ status: "not_found", error: "This public account was not found on the selected Pi network.", network }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
    }
    if (!accountResponse.ok) throw new Error("Horizon account HTTP " + accountResponse.status);
    if (!operationsResponse.ok && operationsResponse.status !== 404) throw new Error("Horizon operations HTTP " + operationsResponse.status);
    const account = await accountResponse.json();
    const operations = operationsResponse.ok ? await operationsResponse.json() : { _embedded: { records: [] } };
    return NextResponse.json(normalizeWalletSummary(account, operations, address, network), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return NextResponse.json({ status: "unavailable", network, error: error instanceof Error ? error.message : "Selected Pi Horizon is unavailable." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}

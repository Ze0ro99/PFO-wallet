import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isPiPublicKey, getPiHorizonBase, normalizeWalletSummary } from "../lib/pi-horizon.mjs";
import { WALLET_POLICY } from "../lib/domain.mjs";
const address="G"+"A".repeat(55);
test("Pi public account address is validated without accepting secrets or arbitrary text",()=>{
 assert.equal(isPiPublicKey(address),true);assert.equal(isPiPublicKey("S"+"A".repeat(55)),false);
 assert.equal(isPiPublicKey("http://127.0.0.1"),false);assert.equal(isPiPublicKey(address.toLowerCase()),false);assert.equal(isPiPublicKey(address+"A"),false);
});
test("Mainnet and Testnet Horizon bases are fixed to their own approved hosts",()=>{
 assert.equal(getPiHorizonBase("mainnet"),"https://api.mainnet.minepi.com");
 assert.equal(getPiHorizonBase("testnet"),"https://api.testnet.minepi.com");
 assert.equal(getPiHorizonBase("testnet",{PI_TESTNET_HORIZON_URL:"https://api.mainnet.minepi.com"}),null);
 assert.equal(getPiHorizonBase("mainnet",{PI_MAINNET_HORIZON_URL:"https://evil.example"}),null);
 assert.equal(getPiHorizonBase("mainnet",{PI_MAINNET_HORIZON_URL:"https://user:pass@api.mainnet.minepi.com"}),null);
 assert.equal(getPiHorizonBase("mainnet",{PI_MAINNET_HORIZON_URL:"https://api.mainnet.minepi.com/path"}),null);
 assert.equal(getPiHorizonBase("unknown"),null);
});
test("wallet summary returns only native balance and minimized recent operation facts",()=>{
 const account={sequence:"123456",subentry_count:2,last_modified_ledger:900,balances:[{asset_type:"native",balance:"20.1250000"},{asset_type:"credit_alphanum4",balance:"999"}]};
 const ops={_embedded:{records:[
  {type:"payment",asset_type:"native",amount:"1.5",from:address,to:"G"+"B".repeat(55),created_at:"2026-12-14T18:00:00Z",transaction_successful:true,transaction_hash:"A".repeat(64)},
  {type:"change_trust",asset_type:"credit_alphanum4",amount:"999",created_at:"2026-12-14T17:00:00Z",transaction_successful:true}
 ]}};
 const summary=normalizeWalletSummary(account,ops,address,"mainnet");
 assert.equal(summary.nativeBalancePi,"20.1250000");assert.equal(summary.sequence,"123456");
 assert.equal(summary.recentOperations.length,2);assert.equal(summary.recentOperations[0].direction,"outgoing");
 assert.equal(summary.recentOperations[0].amountPi,"1.5");assert.equal(summary.recentOperations[1].amountPi,null);
 const serialized=JSON.stringify(summary);
 assert.equal(serialized.includes(address),false);assert.equal(serialized.includes("A".repeat(64)),false);
 assert.equal(serialized.includes("G"+"B".repeat(55)),false);
});
test("wallet summary fails closed on malformed account or network",()=>{
 assert.throws(()=>normalizeWalletSummary({},null,address,"mainnet"),/incomplete/);
 assert.throws(()=>normalizeWalletSummary({balances:[]},null,address,"other"),/explicit Pi network/);
 assert.throws(()=>normalizeWalletSummary({balances:[]},null,"not-an-address","mainnet"),/valid Pi public/);
});
test("isolated wallet portal never signs, sends or mutates entitlements",()=>{
 assert.equal(WALLET_POLICY.paymentExecution,false);assert.equal(WALLET_POLICY.walletSigning,false);
 assert.equal(WALLET_POLICY.outgoingTransfers,false);assert.equal(WALLET_POLICY.entitlementMutation,false);assert.equal(WALLET_POLICY.pfoSettlement,false);
});
test("read-only wallet endpoint accepts a POST body and disables all caching",()=>{
 const route=readFileSync(new URL("../app/api/wallet/summary/route.ts",import.meta.url),"utf8");
 assert.ok(route.includes("export async function POST"));
 assert.ok(route.includes("await request.json()"));
 assert.ok(route.includes('Cache-Control": "private, no-store"'));
 assert.ok(!route.includes("searchParams.get(\\"address\\")"));
});

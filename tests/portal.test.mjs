import test from "node:test";
import assert from "node:assert/strict";
import { WALLET_POLICY } from "../lib/domain.mjs";
import { getPiApiBase } from "../lib/portal-contract.mjs";

test("wallet never performs payments or key operations", () => {
  assert.equal(WALLET_POLICY.paymentExecution, false);
  assert.equal(WALLET_POLICY.walletSigning, false);
  assert.equal(WALLET_POLICY.outgoingTransfers, false);
  assert.equal(WALLET_POLICY.entitlementMutation, false);
  assert.equal(WALLET_POLICY.pfoSettlement, false);
});

test("Mainnet and Testnet endpoint selection never crosses networks", () => {
  const env = { PI_MAINNET_API_BASE_URL: "https://mainnet.example", PI_TESTNET_API_BASE_URL: "https://testnet.example" };
  assert.equal(getPiApiBase("mainnet", env), "https://mainnet.example");
  assert.equal(getPiApiBase("testnet", env), "https://testnet.example");
  assert.equal(getPiApiBase("testnet", { PI_MAINNET_API_BASE_URL: env.PI_MAINNET_API_BASE_URL }), null);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const env = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
const sdkContract = readFileSync(new URL("../docs/PI_SDK_INTEGRATION.md", import.meta.url), "utf8");

test("direct Pi Testnet is not configured as Pi Sandbox", () => {
  assert.match(env, /^NEXT_PUBLIC_PORTAL_NETWORK=testnet$/m);
  assert.match(env, /^NEXT_PUBLIC_PI_SDK_SANDBOX=false$/m);
  assert.match(readme, /Direct Pi Testnet app:[^\n]*NEXT_PUBLIC_PI_SDK_SANDBOX=false/);
  assert.match(sdkContract, /Direct Pi Testnet app:[^\n]*NEXT_PUBLIC_PI_SDK_SANDBOX=false/);
});

test("Mainnet and Testnet are documented as separate Pi app registrations", () => {
  assert.match(readme, /NEXT_PUBLIC_PORTAL_NETWORK=mainnet/);
  assert.match(readme, /NEXT_PUBLIC_PORTAL_NETWORK=testnet/);
  assert.match(sdkContract, /Pi app registration is bound to one network/);
});

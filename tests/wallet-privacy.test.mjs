import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatPrivateValue } from "../lib/privacy.mjs";

test("wallet numeric values are masked by default", () => {
  assert.equal(formatPrivateValue("12.3400"), "••••••");
  assert.equal(formatPrivateValue(987654), "••••••");
});

test("wallet values can be revealed only when the session control is enabled", () => {
  assert.equal(formatPrivateValue("12.3400", false), "12.3400");
  assert.equal(formatPrivateValue(987654, false), "987654");
});

test("missing values remain explicit when privacy mode is revealed", () => {
  assert.equal(formatPrivateValue(null, false), "—");
  assert.equal(formatPrivateValue(undefined, false), "—");
  assert.equal(formatPrivateValue("", false), "—");
});

test("wallet privacy control is session-scoped and never persisted", () => {
  const component = readFileSync(new URL("../components/WalletWorkspace.tsx", import.meta.url), "utf8");
  assert.match(component, /useState\(true\)/);
  assert.match(component, /aria-pressed=\{privacyHidden\}/);
  assert.match(component, /formatPrivateValue\(summary\.nativeBalancePi, privacyHidden\)/);
  assert.match(component, /formatPrivateValue\(item\.amountPi, privacyHidden\)/);
  assert.doesNotMatch(component, /localStorage|sessionStorage/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { evaluatePromptPolicies } from "../src/policy.js";

test("policy detector catches secrets and pii", () => {
  const violations = evaluatePromptPolicies(
    "Contact me at user@example.com and use key sk-1234567890abcdefghijklmnopq"
  );

  assert.ok(violations.some((item) => item.code === "PII_EMAIL"));
  assert.ok(violations.some((item) => item.code === "SECRET_OPENAI_KEY"));
});

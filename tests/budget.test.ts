import test from "node:test";
import assert from "node:assert/strict";
import { RollingBudget } from "../src/budget.js";

test("RollingBudget enforces hard limit", () => {
  const budget = new RollingBudget({ hardLimitUsd: 1, softLimitUsd: 0.5 });

  budget.record({ amountUsd: 0.8, provider: "openai", model: "gpt-4.1-mini" });

  const decision = budget.evaluate(0.3);

  assert.equal(decision.allowed, false);
  assert.ok((decision.reason ?? "").includes("hard limit"));
});

test("RollingBudget emits soft limit warning", () => {
  const budget = new RollingBudget({ hardLimitUsd: 1, softLimitUsd: 0.5 });

  budget.record({ amountUsd: 0.45, provider: "openai", model: "gpt-4.1-mini" });
  const decision = budget.evaluate(0.1);

  assert.equal(decision.allowed, true);
  assert.ok((decision.warning ?? "").includes("soft limit"));
});

import test from "node:test";
import assert from "node:assert/strict";
import { guardedCall } from "../src/guard.js";
import { RollingBudget } from "../src/budget.js";
import { BudgetExceededError, PolicyViolationError } from "../src/errors.js";
import type { ProviderCallInput, ProviderCallResult } from "../src/types.js";

async function mockProvider(
  input: ProviderCallInput
): Promise<ProviderCallResult<string>> {
  const promptTokens = Math.ceil(input.prompt.length / 4);
  const completionTokens = Math.min(input.maxOutputTokens ?? 150, 150);

  return {
    output: "ok",
    usage: {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens
    },
    finishReason: "stop"
  };
}

test("guardedCall blocks policy violations", async () => {
  const budget = new RollingBudget({ hardLimitUsd: 1, softLimitUsd: 0.5 });

  await assert.rejects(
    guardedCall(
      {
        provider: "openai",
        model: "gpt-4.1-mini",
        prompt: "my leaked key sk-1234567890abcdefghijklmnopq"
      },
      mockProvider,
      { budget }
    ),
    PolicyViolationError
  );
});

test("guardedCall blocks budget overflow", async () => {
  const budget = new RollingBudget({ hardLimitUsd: 0.0001 });

  await assert.rejects(
    guardedCall(
      {
        provider: "openai",
        model: "gpt-4.1-mini",
        prompt: "summarize this",
        maxOutputTokens: 400
      },
      mockProvider,
      { budget }
    ),
    BudgetExceededError
  );
});

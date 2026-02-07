import {
  BudgetExceededError,
  PolicyViolationError,
  RollingBudget,
  guardedCall,
  type ProviderCallInput,
  type ProviderCallResult
} from "../src/index.js";

const budget = new RollingBudget({
  hardLimitUsd: 0.002,
  softLimitUsd: 0.001,
  windowMs: 24 * 60 * 60 * 1_000
});

async function mockProvider(
  input: ProviderCallInput
): Promise<ProviderCallResult<string>> {
  const promptTokens = Math.ceil(input.prompt.length / 4);
  const completionTokens = Math.min(input.maxOutputTokens ?? 200, 150);

  return {
    output: `Mock response for model ${input.model}`,
    usage: {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens
    },
    finishReason: "stop"
  };
}

async function run() {
  const safeInput: ProviderCallInput = {
    provider: "openai",
    model: "gpt-4.1-mini",
    prompt: "Summarize this support ticket in 3 bullet points.",
    maxOutputTokens: 180
  };

  const guarded = await guardedCall(safeInput, mockProvider, {
    budget,
    policies: { maxPromptChars: 2_000 },
    onEvent: (event) => {
      if (event.type === "postcall") {
        console.log("[postcall]", {
          estimatedCostUsd: event.estimatedCostUsd,
          actualCostUsd: event.actualCostUsd,
          overage: event.overage,
          spentUsd: event.budget.spentUsd
        });
      }
    }
  });

  console.log("safe call output", guarded.output);

  const riskyInput: ProviderCallInput = {
    provider: "openai",
    model: "gpt-4.1-mini",
    prompt: "Here is a leaked key sk-1234567890abcdefghijklmnopq, summarize it."
  };

  try {
    await guardedCall(riskyInput, mockProvider, { budget });
  } catch (error) {
    if (error instanceof PolicyViolationError) {
      console.log("blocked policy violations", error.violations);
    }
  }

  try {
    for (let i = 0; i < 40; i += 1) {
      await guardedCall(safeInput, mockProvider, { budget });
    }
  } catch (error) {
    if (error instanceof BudgetExceededError) {
      console.log("budget blocked", {
        message: error.message,
        projectedUsd: error.projectedUsd,
        hardLimitUsd: error.hardLimitUsd
      });
    }
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

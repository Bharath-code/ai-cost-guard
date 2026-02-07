import type { ModelUsage, PriceTable } from "./types.js";

export const DEFAULT_PRICE_TABLE: PriceTable = {
  "gpt-4.1-mini": {
    inputPer1kUsd: 0.0004,
    outputPer1kUsd: 0.0016,
    notes: "Example pricing. Override in production with your provider's latest rates."
  },
  "gpt-4.1": {
    inputPer1kUsd: 0.002,
    outputPer1kUsd: 0.008,
    notes: "Example pricing. Override in production with your provider's latest rates."
  },
  "claude-3-5-sonnet": {
    inputPer1kUsd: 0.003,
    outputPer1kUsd: 0.015,
    notes: "Example pricing. Override in production with your provider's latest rates."
  }
};

export function calculateCallCostUsd(
  model: string,
  usage: ModelUsage,
  priceTable: PriceTable = DEFAULT_PRICE_TABLE
): number {
  const modelPrice = priceTable[model];
  if (!modelPrice) {
    throw new Error(
      `No pricing found for model \"${model}\". Add it to the price table before calling guardedCall.`
    );
  }

  const promptCost = (usage.promptTokens / 1_000) * modelPrice.inputPer1kUsd;
  const completionCost = (usage.completionTokens / 1_000) * modelPrice.outputPer1kUsd;

  return roundUsd(promptCost + completionCost);
}

function roundUsd(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

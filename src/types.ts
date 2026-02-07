export type ModelUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export type ProviderCallInput = {
  provider: string;
  model: string;
  prompt: string;
  maxOutputTokens?: number;
  metadata?: Record<string, string | number | boolean>;
};

export type ProviderCallResult<TOutput = string> = {
  output: TOutput;
  usage: ModelUsage;
  finishReason?: "stop" | "length" | "tool" | "content_filter";
};

export type ModelPricing = {
  inputPer1kUsd: number;
  outputPer1kUsd: number;
  notes?: string;
};

export type PriceTable = Record<string, ModelPricing>;

export type SpendDecision = {
  allowed: boolean;
  projectedUsd: number;
  reason?: string;
  warning?: string;
};

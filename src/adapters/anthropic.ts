import type { ProviderCallInput, ProviderCallResult } from "../types.js";
import {
  asRecord,
  extractNumberField,
  extractStringField,
  mapFinishReason
} from "./utils.js";

export type AnthropicMessagesRequest = {
  model: string;
  max_tokens: number;
  messages: Array<{
    role: "user";
    content: string;
  }>;
  system?: string;
  [key: string]: unknown;
};

export type AnthropicMessagesClient = {
  messages: {
    create: (request: AnthropicMessagesRequest) => Promise<unknown>;
  };
};

export type AnthropicMessagesAdapterOptions = {
  system?: string;
  defaultMaxTokens?: number;
  requestDefaults?: Record<string, unknown>;
  mapRequest?: (input: ProviderCallInput) => Record<string, unknown>;
};

export function createAnthropicMessagesAdapter(
  client: AnthropicMessagesClient,
  options: AnthropicMessagesAdapterOptions = {}
): (input: ProviderCallInput) => Promise<ProviderCallResult<string>> {
  return async (input) => {
    const request: AnthropicMessagesRequest = {
      ...(options.requestDefaults ?? {}),
      ...(options.mapRequest?.(input) ?? {}),
      model: input.model,
      max_tokens: input.maxOutputTokens ?? options.defaultMaxTokens ?? 512,
      messages: [
        {
          role: "user",
          content: input.prompt
        }
      ]
    };

    if (options.system) {
      request.system = options.system;
    }

    const response = await client.messages.create(request);

    const output = extractAnthropicOutput(response);
    const usage = extractAnthropicUsage(response);
    const finishReason = mapFinishReason(
      extractStringField(response, ["stop_reason", "stopReason"])
    );

    return {
      output,
      usage,
      finishReason
    };
  };
}

function extractAnthropicOutput(response: unknown): string {
  const record = asRecord(response);
  if (!record || !Array.isArray(record.content)) {
    return "";
  }

  const textParts: string[] = [];

  for (const contentItem of record.content) {
    const contentRecord = asRecord(contentItem);
    if (!contentRecord) {
      continue;
    }

    if (contentRecord.type === "text" && typeof contentRecord.text === "string") {
      textParts.push(contentRecord.text);
    }
  }

  return textParts.join("\n").trim();
}

function extractAnthropicUsage(response: unknown): {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
} {
  const usage = asRecord(asRecord(response)?.usage);

  const promptTokens =
    extractNumberField(usage, ["input_tokens", "inputTokens"]) ?? 0;
  const completionTokens =
    extractNumberField(usage, ["output_tokens", "outputTokens"]) ?? 0;

  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens
  };
}

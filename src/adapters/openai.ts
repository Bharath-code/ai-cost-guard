import type { ProviderCallInput, ProviderCallResult } from "../types.js";
import {
  asRecord,
  extractNumberField,
  extractStringField,
  mapFinishReason,
  toStringMetadata
} from "./utils.js";

export type OpenAIResponsesRequest = {
  model: string;
  input: string;
  max_output_tokens?: number;
  instructions?: string;
  metadata?: Record<string, string>;
  [key: string]: unknown;
};

export type OpenAIResponsesClient = {
  responses: {
    create: (request: OpenAIResponsesRequest) => Promise<unknown>;
  };
};

export type OpenAIResponsesAdapterOptions = {
  instructions?: string;
  requestDefaults?: Record<string, unknown>;
  mapRequest?: (input: ProviderCallInput) => Record<string, unknown>;
};

export function createOpenAIResponsesAdapter(
  client: OpenAIResponsesClient,
  options: OpenAIResponsesAdapterOptions = {}
): (input: ProviderCallInput) => Promise<ProviderCallResult<string>> {
  return async (input) => {
    const request: OpenAIResponsesRequest = {
      ...(options.requestDefaults ?? {}),
      ...(options.mapRequest?.(input) ?? {}),
      model: input.model,
      input: input.prompt
    };

    if (input.maxOutputTokens !== undefined) {
      request.max_output_tokens = input.maxOutputTokens;
    }

    if (options.instructions) {
      request.instructions = options.instructions;
    }

    const metadata = toStringMetadata(input.metadata);
    if (metadata) {
      request.metadata = metadata;
    }

    const response = await client.responses.create(request);

    const output = extractOpenAIOutput(response);
    const usage = extractOpenAIUsage(response);
    const finishReason = mapFinishReason(
      extractStringField(response, ["finish_reason", "status"])
    );

    return {
      output,
      usage,
      finishReason
    };
  };
}

function extractOpenAIOutput(response: unknown): string {
  const directOutput = extractStringField(response, ["output_text"]);
  if (directOutput) {
    return directOutput;
  }

  const record = asRecord(response);
  if (!record || !Array.isArray(record.output)) {
    return "";
  }

  const textParts: string[] = [];

  for (const outputItem of record.output) {
    const outputRecord = asRecord(outputItem);
    if (!outputRecord || !Array.isArray(outputRecord.content)) {
      continue;
    }

    for (const contentItem of outputRecord.content) {
      const contentRecord = asRecord(contentItem);
      if (!contentRecord) {
        continue;
      }

      const contentType = contentRecord.type;
      const text = contentRecord.text;
      if (
        typeof contentType === "string" &&
        (contentType === "output_text" || contentType === "text") &&
        typeof text === "string"
      ) {
        textParts.push(text);
      }
    }
  }

  return textParts.join("\n").trim();
}

function extractOpenAIUsage(response: unknown): {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
} {
  const usage = asRecord(asRecord(response)?.usage);

  const promptTokens =
    extractNumberField(usage, ["input_tokens", "prompt_tokens"]) ?? 0;
  const completionTokens =
    extractNumberField(usage, ["output_tokens", "completion_tokens"]) ?? 0;

  const totalTokens =
    extractNumberField(usage, ["total_tokens"]) ?? promptTokens + completionTokens;

  return {
    promptTokens,
    completionTokens,
    totalTokens
  };
}

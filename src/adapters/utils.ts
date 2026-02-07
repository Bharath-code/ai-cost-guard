import type { ProviderCallInput } from "../types.js";

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }

  return value as Record<string, unknown>;
}

export function extractStringField(
  value: unknown,
  fieldNames: readonly string[]
): string | undefined {
  const record = asRecord(value);
  if (!record) {
    return undefined;
  }

  for (const fieldName of fieldNames) {
    const fieldValue = record[fieldName];
    if (typeof fieldValue === "string") {
      return fieldValue;
    }
  }

  return undefined;
}

export function extractNumberField(
  value: unknown,
  fieldNames: readonly string[]
): number | undefined {
  const record = asRecord(value);
  if (!record) {
    return undefined;
  }

  for (const fieldName of fieldNames) {
    const fieldValue = record[fieldName];
    if (typeof fieldValue === "number" && Number.isFinite(fieldValue)) {
      return fieldValue;
    }
  }

  return undefined;
}

export function toStringMetadata(
  metadata?: ProviderCallInput["metadata"]
): Record<string, string> | undefined {
  if (!metadata) {
    return undefined;
  }

  const entries = Object.entries(metadata).map(([key, value]) => [key, String(value)]);
  return Object.fromEntries(entries);
}

export function mapFinishReason(
  raw: string | undefined
): "stop" | "length" | "tool" | "content_filter" | undefined {
  if (!raw) {
    return undefined;
  }

  const normalized = raw.toLowerCase();

  if (normalized === "stop" || normalized === "completed" || normalized === "end_turn") {
    return "stop";
  }

  if (
    normalized === "length" ||
    normalized === "max_tokens" ||
    normalized === "max_output_tokens" ||
    normalized === "incomplete"
  ) {
    return "length";
  }

  if (
    normalized === "tool" ||
    normalized === "tool_use" ||
    normalized === "tool_calls" ||
    normalized === "function_call"
  ) {
    return "tool";
  }

  if (
    normalized === "content_filter" ||
    normalized === "safety" ||
    normalized === "refusal"
  ) {
    return "content_filter";
  }

  return undefined;
}

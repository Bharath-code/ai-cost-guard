import {
  RollingBudget,
  createAnthropicMessagesAdapter,
  createOpenAIResponsesAdapter,
  guardedCall,
  type AnthropicMessagesClient,
  type OpenAIResponsesClient,
  type ProviderCallInput
} from "../src/index.js";

const budget = new RollingBudget({
  hardLimitUsd: 5,
  softLimitUsd: 4
});

const openAIClient: OpenAIResponsesClient = {
  responses: {
    async create(request) {
      return {
        output_text: `OpenAI response for: ${request.input}`,
        usage: {
          input_tokens: 90,
          output_tokens: 140,
          total_tokens: 230
        },
        status: "completed"
      };
    }
  }
};

const anthropicClient: AnthropicMessagesClient = {
  messages: {
    async create(request) {
      const prompt = Array.isArray(request.messages)
        ? request.messages.map((message) => message.content).join(" ")
        : "";

      return {
        content: [
          {
            type: "text",
            text: `Anthropic response for: ${prompt}`
          }
        ],
        usage: {
          input_tokens: 110,
          output_tokens: 120
        },
        stop_reason: "end_turn"
      };
    }
  }
};

async function main() {
  const sharedInput: Omit<ProviderCallInput, "provider" | "model"> = {
    prompt: "Summarize this incident and return three action items.",
    maxOutputTokens: 200,
    metadata: {
      tenant: "demo",
      requestId: 42
    }
  };

  const openAIResult = await guardedCall(
    {
      ...sharedInput,
      provider: "openai",
      model: "gpt-4.1-mini"
    },
    createOpenAIResponsesAdapter(openAIClient, {
      instructions: "Focus on concise incident summaries."
    }),
    { budget }
  );

  const anthropicResult = await guardedCall(
    {
      ...sharedInput,
      provider: "anthropic",
      model: "claude-3-5-sonnet"
    },
    createAnthropicMessagesAdapter(anthropicClient, {
      system: "You are an incident assistant."
    }),
    { budget }
  );

  console.log("OpenAI:", {
    output: openAIResult.output,
    spend: openAIResult.actualCostUsd,
    finishReason: openAIResult.finishReason
  });

  console.log("Anthropic:", {
    output: anthropicResult.output,
    spend: anthropicResult.actualCostUsd,
    finishReason: anthropicResult.finishReason
  });

  console.log("Budget snapshot:", anthropicResult.budget);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

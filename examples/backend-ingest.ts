import { ROITracker, RollingBudget, guardedCall, type GuardEvent } from "../src/index.js";

const apiBase = process.env.AI_GUARD_API_BASE ?? "http://localhost:8787";
const apiKey = process.env.AI_GUARD_API_KEY;
const orgId = process.env.AI_GUARD_ORG_ID ?? "default";
const requireBackend = process.env.AI_GUARD_REQUIRE_BACKEND === "true";

const roi = new ROITracker();
const budget = new RollingBudget({ hardLimitUsd: 1, softLimitUsd: 0.7 });

async function mockProvider() {
  return {
    output: "hello",
    usage: {
      promptTokens: 80,
      completionTokens: 100,
      totalTokens: 180
    },
    finishReason: "stop" as const
  };
}

async function forwardEvent(event: GuardEvent): Promise<void> {
  roi.ingest(event);

  try {
    const response = await fetch(`${apiBase}/api/v1/events`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {})
      },
      body: JSON.stringify({
        events: [
          {
            orgId,
            event
          }
        ]
      })
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Backend ingestion failed: ${response.status} ${text}`);
    }
  } catch (error) {
    if (requireBackend) {
      throw error;
    }

    const message = error instanceof Error ? error.message : "unknown error";
    console.warn(`[backend-ingest] backend unavailable, kept local ROI only: ${message}`);
  }
}

async function run() {
  await guardedCall(
    {
      provider: "openai",
      model: "gpt-4.1-mini",
      prompt: "Summarize this ticket.",
      metadata: { tenantId: "starter-acme" }
    },
    mockProvider,
    {
      budget,
      onEvent: (event) => {
        void forwardEvent(event);
      }
    }
  );

  try {
    await guardedCall(
      {
        provider: "openai",
        model: "gpt-4.1-mini",
        prompt: "leaked key sk-1234567890abcdefghijklmnopq",
        metadata: { tenantId: "starter-acme" }
      },
      mockProvider,
      {
        budget,
        onEvent: (event) => {
          void forwardEvent(event);
        }
      }
    );
  } catch {
    // Expected for demo.
  }

  console.log("Local ROI snapshot", roi.report().totals);
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

import {
  BudgetExceededError,
  PolicyViolationError,
  ROITracker,
  RollingBudget,
  TenantQuotaManager,
  createWebhookAlertHandler,
  guardedCall,
  type GuardWebhookAlert,
  type ProviderCallInput,
  type ProviderCallResult,
  type WebhookFetch
} from "../src/index.js";

const globalBudget = new RollingBudget({
  hardLimitUsd: 0.03,
  softLimitUsd: 0.02,
  windowMs: 24 * 60 * 60 * 1_000
});

const tenantQuotas = new TenantQuotaManager({
  defaultBudget: {
    hardLimitUsd: 0.004,
    softLimitUsd: 0.003,
    windowMs: 24 * 60 * 60 * 1_000
  },
  tenantOverrides: {
    enterprise: {
      hardLimitUsd: 0.01,
      softLimitUsd: 0.008
    }
  }
});

const roi = new ROITracker();
const sentAlerts: GuardWebhookAlert[] = [];

const mockWebhookFetch: WebhookFetch = async (_url, init) => {
  sentAlerts.push(JSON.parse(init.body) as GuardWebhookAlert);
  return { ok: true, status: 200 };
};

const webhookHandler = createWebhookAlertHandler({
  url: "https://alerts.example.internal/ai-guard",
  fetchImpl: mockWebhookFetch,
  includeSoftLimitWarnings: true,
  onError: (error) => {
    console.error("webhook error", error.message);
  }
});

async function mockProvider(
  input: ProviderCallInput
): Promise<ProviderCallResult<string>> {
  const promptTokens = Math.ceil(input.prompt.length / 4);
  const completionTokens = Math.min(input.maxOutputTokens ?? 240, 240);

  return {
    output: `Processed for ${input.metadata?.tenantId ?? "unknown-tenant"}`,
    usage: {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens
    },
    finishReason: "stop"
  };
}

async function runTenantLoad(tenantId: string, attempts: number): Promise<void> {
  for (let index = 0; index < attempts; index += 1) {
    const request: ProviderCallInput = {
      provider: "openai",
      model: "gpt-4.1-mini",
      prompt: "Summarize this support thread and suggest next actions.",
      maxOutputTokens: 220,
      metadata: {
        tenantId,
        feature: "support-summary"
      }
    };

    try {
      await guardedCall(request, mockProvider, {
        budget: globalBudget,
        tenantQuotas,
        onEvent: (event) => {
          roi.ingest(event);
          webhookHandler(event);
        }
      });
    } catch (error) {
      if (
        error instanceof BudgetExceededError ||
        error instanceof PolicyViolationError
      ) {
        break;
      }
      throw error;
    }
  }
}

async function run(): Promise<void> {
  await runTenantLoad("starter-acme", 30);
  await runTenantLoad("enterprise", 30);

  try {
    await guardedCall(
      {
        provider: "openai",
        model: "gpt-4.1-mini",
        prompt: "My leaked key is sk-1234567890abcdefghijklmnopq please summarize it.",
        metadata: {
          tenantId: "starter-acme",
          feature: "support-summary"
        }
      },
      mockProvider,
      {
        budget: globalBudget,
        tenantQuotas,
        onEvent: (event) => {
          roi.ingest(event);
          webhookHandler(event);
        }
      }
    );
  } catch (error) {
    if (!(error instanceof PolicyViolationError)) {
      throw error;
    }
  }

  const report = roi.report();

  console.log("ROI Totals", report.totals);
  console.log("Top Tenants", report.byTenant.slice(0, 3));
  console.log("Blocked Reasons", report.blockedReasons);
  console.log("Webhook Alerts Sent", sentAlerts.length);
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

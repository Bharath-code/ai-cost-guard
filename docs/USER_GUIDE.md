# ai-cost-guard User Guide

This document is designed for explaining `ai-cost-guard` to end users and implementation teams.

## Why this library is important

AI provider dashboards are useful, but they are usually account-level and after-the-fact.

`ai-cost-guard` is needed when you want runtime control inside your app:
- block risky prompts before they are sent
- enforce budget limits before calls are made
- apply per-tenant quotas in multi-tenant SaaS
- send your own alerts to Slack/PagerDuty/webhooks
- prove business impact with ROI (money saved) reports

## When to use it

Use `ai-cost-guard` if you have any of these:
- AI costs are growing and unpredictable
- multiple providers/models in one product
- enterprise customers asking for controls and auditability
- need per-tenant fairness and spend limits

## What “working” means

The library is working if you can show all of these outcomes:
1. A normal prompt succeeds and returns output + usage + cost.
2. A risky prompt is blocked before provider execution.
3. A budget breach is blocked before execution.
4. Alerts are emitted to your webhook handler.
5. ROI report shows prevented spend and savings percent.

## Step-by-step setup

## Step 1: Install

If published to npm:

```bash
npm install ai-cost-guard
```

If you are testing from local source:

```bash
npm install /absolute/path/to/oss_library
```

## Step 2: Create a global budget

```ts
import { RollingBudget } from "ai-cost-guard";

const globalBudget = new RollingBudget({
  hardLimitUsd: 200,
  softLimitUsd: 150,
  windowMs: 30 * 24 * 60 * 60 * 1000
});
```

## Step 3: (Optional but recommended) Add tenant-level quotas

```ts
import { TenantQuotaManager } from "ai-cost-guard";

const tenantQuotas = new TenantQuotaManager({
  defaultBudget: { hardLimitUsd: 20, softLimitUsd: 15 },
  tenantOverrides: {
    enterprise: { hardLimitUsd: 100, softLimitUsd: 80 }
  }
});
```

## Step 4: Wrap provider calls with `guardedCall`

```ts
import { guardedCall } from "ai-cost-guard";

const result = await guardedCall(
  {
    provider: "openai",
    model: "gpt-4.1-mini",
    prompt: "Summarize this customer ticket",
    maxOutputTokens: 300,
    metadata: { tenantId: "starter-acme", feature: "support-summary" }
  },
  async (input) => {
    // Replace with your real provider SDK call.
    return {
      output: "summary...",
      usage: { promptTokens: 120, completionTokens: 180, totalTokens: 300 },
      finishReason: "stop"
    };
  },
  {
    budget: globalBudget,
    tenantQuotas,
    policies: { maxPromptChars: 5000 }
  }
);

console.log(result.actualCostUsd, result.budget.spentUsd, result.tenantBudget?.spentUsd);
```

## Step 5: Add alerting and ROI tracking

```ts
import {
  ROITracker,
  createWebhookAlertHandler,
  type GuardEvent
} from "ai-cost-guard";

const roi = new ROITracker();
const webhookHandler = createWebhookAlertHandler({
  url: process.env.AI_GUARD_WEBHOOK_URL!,
  includeSoftLimitWarnings: true
});

const onEvent = (event: GuardEvent) => {
  roi.ingest(event);
  webhookHandler(event);
};

// Pass onEvent in guardedCall config:
// { budget: globalBudget, tenantQuotas, onEvent }
```

## Step 6: Validate in this repository

Run the examples in this repo:

```bash
npm install
npm run typecheck
npm run example
npm run example:adapters
npm run example:monetization
```

Expected validation signals:
- `example`: safe call success + policy blocked + budget blocked
- `example:adapters`: OpenAI + Anthropic adapter flows working
- `example:monetization`: tenant quota blocks + webhook alerts + ROI totals

## Step 7: Production rollout checklist

1. Provide an up-to-date `priceTable` for your active models.
2. Decide tenant ID source (`metadata.tenantId` by default).
3. Wire webhook alerts into your incident channel.
4. Persist events to your backend for long-term analytics.
5. Set policy rules and budget values per environment.

## How to explain this to customers in one minute

Use this script:

"`ai-cost-guard` protects your AI stack at runtime. It prevents bad prompts from being sent, stops spend overruns before they happen, enforces fair tenant quotas, and proves cost savings with ROI reporting. Provider dashboards show account totals; this adds product-level control and governance inside your application workflow."

## Common objections and answers

"Provider dashboards already have budgets. Why this?"
- Provider dashboards are usually account-level.
- `ai-cost-guard` adds in-app, per-tenant, provider-agnostic runtime control.

"How do I know it is working?"
- Check blocked policy events, blocked budget events, webhook alert delivery, and ROI prevented spend.

"Will this lock me to one model provider?"
- No. It is provider-agnostic and includes OpenAI/Anthropic adapters.

## Recommended first implementation scope

1. Start with global budget + policy checks only.
2. Add tenant quotas for your top 5 customers.
3. Enable webhook alerts.
4. Start sharing weekly ROI report with stakeholders.

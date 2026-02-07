# ai-cost-guard Sales One-Pager

## One-line positioning

`ai-cost-guard` is the runtime control layer for AI apps that prevents costly and risky LLM calls before they happen.

## The problem

Teams shipping AI features face four recurring risks:
- runaway model spend
- sensitive data leakage in prompts
- lack of tenant-level fairness controls
- no clear proof of AI cost savings to leadership

Provider dashboards mostly show account-level spend after usage. Product teams need controls inside their own runtime path.

## Why this is needed

`ai-cost-guard` adds controls where they matter most, inside the app request flow:
- blocks risky prompts before provider execution
- enforces global budgets before calls
- enforces per-tenant quotas for multi-tenant SaaS
- emits webhook alerts for real-time operations
- generates ROI reports showing prevented spend and savings %

## Who should buy

Ideal customers:
- B2B SaaS teams with AI features in production
- companies using multiple providers/models
- engineering/product leaders accountable for AI margin
- security/compliance teams requiring policy enforcement and auditability

Not ideal:
- hobby projects with tiny spend
- single-user prototypes with no tenant or governance requirements

## Value outcomes

Business outcomes you can promise:
- lower AI cost volatility
- fewer budget surprises
- reduced prompt leakage risk
- faster incident response with webhook alerts
- measurable savings via ROI reporting

## Product highlights

Core capabilities available now:
- policy checks (secrets/PII patterns)
- rolling budgets (hard and soft limits)
- tenant quota manager with overrides
- OpenAI and Anthropic adapters
- webhook alert handler
- ROI tracker with prevented spend metrics

## Differentiation vs provider dashboards

Why teams still need this even with OpenAI/Anthropic dashboards:
- provider-agnostic: one control layer across vendors
- in-app runtime gating: block before spend, not only alert after
- tenant-aware controls: budget fairness by customer/account
- integration-first: plug into your existing alerts and data stack

## ROI story (simple)

Use this formula in sales conversations:
- Baseline spend without guard = actual spend + prevented spend
- Savings % = prevented spend / baseline spend

This makes value visible in finance terms, not only technical terms.

## Packaging and pricing (starter recommendation)

Free OSS layer:
- runtime library (core guardrails)
- local policy and quota enforcement

Paid hosted layer (recommended next product):
- dashboard + analytics
- policy management UI
- org-level alert routing and history
- audit logs and compliance exports

Suggested starting tiers:
- Startup: $99/month
- Growth: $499/month
- Enterprise: $2,000+/month

## 60-second pitch script

"`ai-cost-guard` gives you runtime control for AI costs and risk. Instead of only seeing spend later in provider dashboards, it blocks bad prompts and budget overruns before calls happen, enforces tenant-level limits, sends real-time alerts, and proves savings with ROI reports. It is provider-agnostic, so your team has one control plane across all LLM vendors."

## Objection handling

"We already have provider budget alerts."
- Those are usually account-level and often after usage.
- We add product-level, tenant-level runtime enforcement.

"Will this slow down requests?"
- Prechecks are lightweight and run in-process.
- Cost and policy checks are designed for low overhead.

"Is this vendor lock-in?"
- No. The library is provider-agnostic and adapter-based.

## Call to action

Pilot plan for new customer:
1. Integrate one endpoint with `guardedCall`.
2. Enable tenant quotas for top 5 paying tenants.
3. Route alerts to Slack/PagerDuty webhook.
4. Review ROI report after 7 days.

Success criteria:
- blocked risky prompts observed
- at least one prevented budget overrun
- measurable prevented spend in ROI report

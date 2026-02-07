# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).

## [Unreleased]

- (Add new changes here before release.)

## [0.1.0] - Initial release

### Added

- **Core library**
  - `RollingBudget`: rolling spend window with hard/soft limits
  - `guardedCall`: policy + budget precheck around provider calls
  - `evaluatePromptPolicies`: standalone policy check (secrets, PII patterns)
  - `calculateCallCostUsd` and default price table
- **Tenant quotas**
  - `TenantQuotaManager`: per-tenant rolling quotas with overrides
- **Adapters**
  - `createOpenAIResponsesAdapter` for OpenAI Responses SDK
  - `createAnthropicMessagesAdapter` for Anthropic Messages SDK
- **Alerting & ROI**
  - `createWebhookAlertHandler`, `sendWebhookAlert`
  - `ROITracker`: prevented spend and savings % reports
- **Hosted stack**
  - Backend API: event ingest, summary, tenants, health
  - Dashboard UI for KPIs, top tenants/models, recent events
  - Docker and Kubernetes deployment templates
- **Docs**
  - User guide, install, deploy, hosted stack, sales one-pager
  - Market & GTM, contributing, changelog

[Unreleased]: https://github.com/your-org/oss_library/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/your-org/oss_library/releases/tag/v0.1.0

# Installation Guide

How to install `ai-cost-guard` and run the library and hosted stack locally.

## Requirements

- **Node.js** 18+ (20+ recommended)
- **npm** 9+

For provider adapters you also need the corresponding SDKs in your app (see below).

---

## Install the library

### From npm (when published)

```bash
npm install ai-cost-guard
```

### From local source (development or unreleased)

```bash
npm install /path/to/oss_library
```

Or from the repo root, in another project:

```bash
npm install ../oss_library
```

### Provider SDKs (optional)

The library is provider-agnostic. To use the built-in OpenAI or Anthropic adapters, install their SDKs in your application:

```bash
npm install openai              # for createOpenAIResponsesAdapter
npm install @anthropic-ai/sdk   # for createAnthropicMessagesAdapter
```

You pass the client instances into the adapters; `ai-cost-guard` does not bundle them.

---

## Verify installation

From the **library repo**:

```bash
cd /path/to/oss_library
npm install
npm run typecheck
npm run build
npm run test
```

All tests should pass. Then run the examples:

```bash
npm run example              # basic guard + budget
npm run example:adapters      # OpenAI + Anthropic adapters
npm run example:monetization  # tenant quotas, webhooks, ROI
npm run example:backend-ingest # send events to hosted backend
```

---

## Local development (library only)

If you only need the guard library in your app:

1. Install: `npm install ai-cost-guard` (or link from local path).
2. Use the [User Guide](./USER_GUIDE.md) to add `RollingBudget`, `guardedCall`, and optional tenant quotas + webhooks.
3. No backend or dashboard required for runtime guardrails.

---

## Local development (with backend + dashboard)

To run the hosted backend and dashboard for event ingestion and analytics:

1. **Install and build** (from repo root):

   ```bash
   npm install
   npm run build
   ```

2. **Start the backend** (terminal 1):

   ```bash
   AI_GUARD_API_KEY=dev-token npm run backend
   ```

   Backend listens at `http://localhost:8787`.

3. **Start the dashboard** (terminal 2):

   ```bash
   npm run dashboard
   ```

   Dashboard is at `http://localhost:3000`.

4. **Configure the dashboard** in the browser:
   - **API Base URL:** `http://localhost:8787`
   - **API key:** `dev-token`
   - **Org ID:** e.g. `default` or your org identifier

5. **Send events** from your app using the backend ingest example or by posting to `POST /api/v1/events` (see [HOSTED_STACK.md](./HOSTED_STACK.md)).

---

## Troubleshooting

| Issue | What to do |
|-------|------------|
| `Cannot find module 'ai-cost-guard'` | Run `npm install` in your app; if using local path, ensure the path is correct and the library is built (`npm run build` in repo). |
| Tests fail | Ensure Node 18+ and run `npm run build` then `npm run test`. |
| Backend won’t start | Set `AI_GUARD_API_KEY`; ensure port 8787 is free. |
| Dashboard “Failed to load” | Check API Base URL and API key; ensure backend is running and CORS allows your origin. |

For deployment (Docker, Kubernetes), see [DEPLOY.md](./DEPLOY.md).

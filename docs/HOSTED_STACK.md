# Hosted Stack Guide

This guide covers hosted backend, dashboard, CI hardening, and deployment infrastructure for `ai-cost-guard`.

## What is included

- Backend API: `/Users/bharath/Desktop/pet_tinker_projects/oss_library/apps/backend/server.ts`
- Dashboard UI: `/Users/bharath/Desktop/pet_tinker_projects/oss_library/apps/dashboard/index.html`
- Automated tests: `/Users/bharath/Desktop/pet_tinker_projects/oss_library/tests`
- CI workflow: `/Users/bharath/Desktop/pet_tinker_projects/oss_library/.github/workflows/ci.yml`
- Container and infra templates:
  - `/Users/bharath/Desktop/pet_tinker_projects/oss_library/apps/backend/Dockerfile`
  - `/Users/bharath/Desktop/pet_tinker_projects/oss_library/apps/dashboard/Dockerfile`
  - `/Users/bharath/Desktop/pet_tinker_projects/oss_library/infra/docker-compose.yml`
  - `/Users/bharath/Desktop/pet_tinker_projects/oss_library/infra/k8s`

## Backend API endpoints

- `GET /healthz`: health + uptime + org count
- `POST /api/v1/events`: ingest guard events
- `GET /api/v1/summary?orgId=<id>`: KPI summary + top tenants/models + recent events
- `GET /api/v1/tenants?orgId=<id>`: tenant-level breakdown

Authorization:
- set `AI_GUARD_API_KEY` on backend
- clients send `Authorization: Bearer <token>`

## Local run (without Docker)

1. Install dependencies:

```bash
npm install
```

2. Start backend:

```bash
AI_GUARD_API_KEY=dev-token npm run backend
```

3. Start dashboard (new terminal):

```bash
npm run dashboard
```

4. Open dashboard:
- [http://localhost:3000](http://localhost:3000)
- API Base URL: `http://localhost:8787`
- API key: `dev-token`

## Local run (Docker Compose)

```bash
cd /Users/bharath/Desktop/pet_tinker_projects/oss_library/infra
docker compose up --build
```

Services:
- Dashboard: [http://localhost:3000](http://localhost:3000)
- Backend API: [http://localhost:8787/healthz](http://localhost:8787/healthz)

## Event ingestion format

`POST /api/v1/events`

```json
{
  "events": [
    {
      "orgId": "acme",
      "event": {
        "type": "blocked_budget",
        "estimatedCostUsd": 0.12,
        "projectedUsd": 201.2,
        "hardLimitUsd": 200,
        "reason": "Projected spend exceeds hard limit",
        "scope": "tenant",
        "tenantId": "starter-acme",
        "input": {
          "provider": "openai",
          "model": "gpt-4.1-mini",
          "prompt": "..."
        }
      }
    }
  ]
}
```

## CI and test hardening

Current CI gates:
- `npm ci`
- `npm run typecheck`
- `npm run build`
- `npm run test`

Test coverage includes:
- budget logic
- policy checks
- guarded call blocking behavior
- ROI aggregation
- backend control-plane store behavior

## Production deployment baseline

Minimum reliable setup:
1. Deploy backend with at least 2 replicas behind load balancer.
2. Enable readiness/liveness probes (`/healthz`).
3. Use managed persistent storage for events and analytics (DB + queue).
4. Deploy dashboard behind CDN + TLS.
5. Add metrics + tracing + error monitoring.

Template manifests are included in:
- `/Users/bharath/Desktop/pet_tinker_projects/oss_library/infra/k8s/backend-deployment.yaml`
- `/Users/bharath/Desktop/pet_tinker_projects/oss_library/infra/k8s/dashboard-deployment.yaml`
- `/Users/bharath/Desktop/pet_tinker_projects/oss_library/infra/k8s/ingress.yaml`

## Reliability notes

This scaffold is production-oriented but intentionally lightweight. For full enterprise reliability, add:
- Redis/Postgres for distributed quota state
- durable queue for alert delivery retry/DLQ
- immutable audit log storage
- SSO + RBAC + tenant isolation controls

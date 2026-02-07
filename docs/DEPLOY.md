# Deployment Guide

How to deploy the `ai-cost-guard` backend and dashboard (Docker, Kubernetes, and env configuration).

## Overview

- **Backend**: Node.js API for event ingestion and summary/tenant endpoints. Port **8787** by default.
- **Dashboard**: Static HTML/JS/CSS; must be served with the backend URL and API key configured in the UI (or via defaults).
- **Library**: The `ai-cost-guard` npm package is used inside your application; it does not need to be “deployed” separately.

---

## Environment variables

### Backend

| Variable | Required | Description |
|----------|----------|-------------|
| `AI_GUARD_API_KEY` | Yes | Secret token; clients send `Authorization: Bearer <token>`. |
| `AI_GUARD_DATA_FILE` | No | Path to JSON file for event storage (default in-memory). e.g. `/data/events.json`. |
| `PORT` | No | HTTP port (default `8787`). |
| `ALLOW_ORIGIN` | No | CORS allowed origin for dashboard (e.g. `https://dashboard.example.com` or `*` for dev). |

### Dashboard

The dashboard is static. Users set in the UI (or you can pre-fill via build-time defaults):

- **API Base URL** – backend base URL (e.g. `https://api.example.com`).
- **API key** – same as `AI_GUARD_API_KEY` used by the backend.
- **Org ID** – organization filter for summary/tenants (e.g. `default`).

---

## Docker Compose (single host)

From the **repo root**:

```bash
cd infra
docker compose up --build -d
```

- **Backend:** `http://localhost:8787` (health: `http://localhost:8787/healthz`)
- **Dashboard:** `http://localhost:3000`

Default API key in Compose is `dev-token`; change it for production (e.g. via env file or `environment` in `docker-compose.yml`).

To use a persistent volume for backend data, the Compose file already mounts `backend_data` at `/data`; set `AI_GUARD_DATA_FILE=/data/events.json` (already set in the provided Compose).

---

## Docker (build images yourself)

### Backend

From repo root:

```bash
docker build -t ai-cost-guard-backend:latest -f apps/backend/Dockerfile .
docker run -p 8787:8787 -e AI_GUARD_API_KEY=your-secret ai-cost-guard-backend:latest
```

### Dashboard

```bash
docker build -t ai-cost-guard-dashboard:latest -f apps/dashboard/Dockerfile .
docker run -p 3000:80 ai-cost-guard-dashboard:latest
```

Users must set the API Base URL and API key in the dashboard UI to point to your backend.

---

## Kubernetes

Templates are in `infra/k8s/`. Adjust image names and secrets for your registry and cluster.

### 1. Create secret for API key

```bash
kubectl create secret generic ai-cost-guard-secrets --from-literal=apiKey=your-secure-token
```

### 2. Deploy backend

Edit `infra/k8s/backend-deployment.yaml` and set the image to your backend image (e.g. `ghcr.io/your-org/ai-cost-guard-backend:latest`). For persistent storage, replace `emptyDir` with a PVC and set `AI_GUARD_DATA_FILE` to a path on that volume.

```bash
kubectl apply -f infra/k8s/backend-deployment.yaml
```

### 3. Deploy dashboard

Edit `infra/k8s/dashboard-deployment.yaml` and set the image to your dashboard image.

```bash
kubectl apply -f infra/k8s/dashboard-deployment.yaml
```

### 4. Ingress (optional)

Edit `infra/k8s/ingress.yaml` with your hostnames and TLS, then:

```bash
kubectl apply -f infra/k8s/ingress.yaml
```

Configure the dashboard’s “API Base URL” to the backend’s public URL (e.g. `https://api.yourdomain.com`).

---

## Production checklist

1. **Backend**
   - Use a strong `AI_GUARD_API_KEY` and keep it secret.
   - Run at least 2 replicas behind a load balancer.
   - Use readiness/liveness probes on `/healthz` (see existing K8s manifests).
   - Prefer persistent storage for `AI_GUARD_DATA_FILE` if you need data across restarts.
   - Set `ALLOW_ORIGIN` to your dashboard origin (avoid `*` in production).

2. **Dashboard**
   - Serve over HTTPS (e.g. via ingress or CDN).
   - Ensure only your backend URL is used; do not expose the API key in the frontend beyond what’s needed for the UI.

3. **Library (in your app)**
   - Point `onEvent` / webhook or your ingest client to your deployed backend `POST /api/v1/events` so the dashboard shows real data.
   - Use an up-to-date `priceTable` for cost accuracy (see README and User Guide).

---

## CI/CD and pre-built images

The repo includes `.github/workflows/docker-images.yml` (if present) to build and push backend and dashboard images. Point the workflow at your container registry and use the same image names in your K8s manifests or Docker Compose overrides.

For more on the hosted stack (API shape, event format, reliability notes), see [HOSTED_STACK.md](./HOSTED_STACK.md).

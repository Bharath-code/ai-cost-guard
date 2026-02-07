import {
  createServer,
  type IncomingMessage,
  type ServerResponse
} from "node:http";
import { URL } from "node:url";
import { ControlPlaneStore } from "./store.js";
import type {
  APIErrorResponse,
  HealthResponse,
  IngestEventsRequest,
  OrgSummaryResponse,
  TenantBreakdownResponse
} from "./types.js";

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? "0.0.0.0";
const API_KEY = process.env.AI_GUARD_API_KEY;
const DATA_FILE = process.env.AI_GUARD_DATA_FILE;

const startedAtMs = Date.now();
const store = new ControlPlaneStore(DATA_FILE);

const server = createServer(async (request, response) => {
  setCORSHeaders(response);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  try {
    const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);

    if (url.pathname === "/healthz" && request.method === "GET") {
      return sendJSON<HealthResponse>(response, 200, {
        status: "ok",
        uptimeSec: Math.floor((Date.now() - startedAtMs) / 1_000),
        orgCount: store.orgCount(),
        startedAt: new Date(startedAtMs).toISOString()
      });
    }

    if (!isAuthorized(request.headers.authorization, API_KEY)) {
      return sendJSON<APIErrorResponse>(response, 401, {
        error: "Unauthorized"
      });
    }

    if (url.pathname === "/api/v1/events" && request.method === "POST") {
      const payload = (await readJSONBody(request)) as IngestEventsRequest;
      if (!payload || !Array.isArray(payload.events) || payload.events.length === 0) {
        return sendJSON<APIErrorResponse>(response, 400, {
          error: "Payload must include a non-empty events array."
        });
      }

      const accepted = store.ingest(payload.events);
      return sendJSON(response, 202, {
        status: "accepted",
        ...accepted
      });
    }

    if (url.pathname === "/api/v1/summary" && request.method === "GET") {
      const orgId = url.searchParams.get("orgId") ?? "default";
      return sendJSON<OrgSummaryResponse>(response, 200, store.summary(orgId));
    }

    if (url.pathname === "/api/v1/tenants" && request.method === "GET") {
      const orgId = url.searchParams.get("orgId") ?? "default";
      return sendJSON<TenantBreakdownResponse>(response, 200, store.tenantBreakdown(orgId));
    }

    return sendJSON<APIErrorResponse>(response, 404, {
      error: "Not found"
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return sendJSON<APIErrorResponse>(response, 500, {
      error: message
    });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`ai-cost-guard backend listening on http://${HOST}:${PORT}`);
});

async function readJSONBody(request: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) {
    return {};
  }

  return JSON.parse(raw);
}

function sendJSON<T>(
  response: ServerResponse,
  statusCode: number,
  data: T
): void {
  response.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8"
  });

  response.end(JSON.stringify(data));
}

function setCORSHeaders(response: ServerResponse): void {
  response.setHeader("access-control-allow-origin", process.env.ALLOW_ORIGIN ?? "*");
  response.setHeader("access-control-allow-methods", "GET,POST,OPTIONS");
  response.setHeader("access-control-allow-headers", "content-type,authorization");
}

function isAuthorized(authHeader: string | undefined, apiKey: string | undefined): boolean {
  if (!apiKey) {
    return true;
  }

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }

  const incoming = authHeader.slice("Bearer ".length);
  return incoming === apiKey;
}

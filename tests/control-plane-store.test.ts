import test from "node:test";
import assert from "node:assert/strict";
import { ControlPlaneStore } from "../apps/backend/store.js";
import type { GuardEventEnvelope } from "../apps/backend/types.js";

function sampleEnvelope(orgId: string): GuardEventEnvelope {
  return {
    orgId,
    event: {
      type: "blocked_budget",
      estimatedCostUsd: 0.4,
      projectedUsd: 1.2,
      hardLimitUsd: 1,
      reason: "limit",
      scope: "tenant",
      input: {
        provider: "openai",
        model: "gpt-4.1-mini",
        prompt: "hello"
      },
      tenantId: "tenant-1"
    }
  };
}

test("ControlPlaneStore returns summary and tenants", () => {
  const store = new ControlPlaneStore();
  store.ingest([sampleEnvelope("org-1")]);

  const summary = store.summary("org-1");
  const tenants = store.tenantBreakdown("org-1");

  assert.equal(summary.orgId, "org-1");
  assert.equal(summary.totals.preventedSpendUsd, 0.4);
  assert.equal(tenants.tenants[0]?.tenantId, "tenant-1");
});

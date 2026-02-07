import test from "node:test";
import assert from "node:assert/strict";
import { ROITracker } from "../src/roi.js";
import type { GuardEvent } from "../src/guard.js";

function asEvent(event: GuardEvent): GuardEvent {
  return event;
}

test("ROITracker aggregates actual and prevented spend", () => {
  const tracker = new ROITracker();

  tracker.ingest(
    asEvent({
      type: "postcall",
      actualCostUsd: 1,
      estimatedCostUsd: 1,
      budget: {
        spentUsd: 1,
        remainingUsd: 9,
        hardLimitUsd: 10,
        softLimitUsd: 8,
        windowMs: 1,
        entryCount: 1
      },
      overage: false,
      tenantOverage: false,
      input: {
        provider: "openai",
        model: "gpt-4.1-mini",
        prompt: "hello"
      },
      tenantId: "tenant-a"
    })
  );

  tracker.ingest(
    asEvent({
      type: "blocked_budget",
      estimatedCostUsd: 0.5,
      projectedUsd: 10.5,
      hardLimitUsd: 10,
      reason: "Projected spend exceeded hard limit",
      scope: "tenant",
      input: {
        provider: "openai",
        model: "gpt-4.1-mini",
        prompt: "hello"
      },
      tenantId: "tenant-a"
    })
  );

  const report = tracker.report();

  assert.equal(report.totals.actualSpendUsd, 1);
  assert.equal(report.totals.preventedSpendUsd, 0.5);
  assert.equal(report.totals.blockedCalls, 1);
  assert.equal(report.totals.allowedCalls, 1);
  assert.equal(report.byTenant[0]?.tenantId, "tenant-a");
});

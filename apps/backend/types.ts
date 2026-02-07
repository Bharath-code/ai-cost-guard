import type { GuardEvent } from "../../src/guard.js";

export type GuardEventEnvelope = {
  orgId: string;
  receivedAt?: string;
  event: GuardEvent;
};

export type IngestEventsRequest = {
  events: GuardEventEnvelope[];
};

export type APIErrorResponse = {
  error: string;
};

export type HealthResponse = {
  status: "ok";
  uptimeSec: number;
  orgCount: number;
  startedAt: string;
};

export type OrgSummaryResponse = {
  orgId: string;
  totals: {
    actualSpendUsd: number;
    preventedSpendUsd: number;
    preventedByPolicyUsd: number;
    preventedByBudgetUsd: number;
    blockedCalls: number;
    allowedCalls: number;
    baselineWithoutGuardUsd: number;
    savingsPercent: number;
  };
  topTenants: Array<{
    tenantId: string;
    preventedSpendUsd: number;
    actualSpendUsd: number;
    savingsPercent: number;
  }>;
  topModels: Array<{
    model: string;
    preventedSpendUsd: number;
    actualSpendUsd: number;
    savingsPercent: number;
  }>;
  blockedReasons: Array<{
    reason: string;
    count: number;
  }>;
  recentEvents: Array<{
    type: GuardEvent["type"];
    provider: string;
    model: string;
    tenantId?: string;
    at: string;
  }>;
  generatedAt: string;
};

export type TenantBreakdownResponse = {
  orgId: string;
  tenants: Array<{
    tenantId: string;
    actualSpendUsd: number;
    preventedSpendUsd: number;
    blockedCalls: number;
    allowedCalls: number;
    savingsPercent: number;
  }>;
  generatedAt: string;
};

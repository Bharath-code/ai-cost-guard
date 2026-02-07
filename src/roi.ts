import type { GuardEvent } from "./guard.js";

export type ROIBucket = {
  actualSpendUsd: number;
  preventedSpendUsd: number;
  preventedByPolicyUsd: number;
  preventedByBudgetUsd: number;
  blockedCalls: number;
  allowedCalls: number;
  baselineWithoutGuardUsd: number;
  savingsPercent: number;
};

export type TenantROI = ROIBucket & {
  tenantId: string;
};

export type ModelROI = ROIBucket & {
  model: string;
};

export type BlockedReasonCount = {
  reason: string;
  count: number;
};

export type ROIReport = {
  generatedAt: string;
  startedAt: string;
  totals: ROIBucket;
  byTenant: TenantROI[];
  byModel: ModelROI[];
  blockedReasons: BlockedReasonCount[];
};

type MutableBucket = Omit<ROIBucket, "baselineWithoutGuardUsd" | "savingsPercent">;

export class ROITracker {
  private readonly startedAt = Date.now();
  private totals: MutableBucket = emptyBucket();
  private readonly byTenant = new Map<string, MutableBucket>();
  private readonly byModel = new Map<string, MutableBucket>();
  private readonly blockedReasons = new Map<string, number>();

  ingest(event: GuardEvent): void {
    switch (event.type) {
      case "postcall":
        this.recordAllowed(event.actualCostUsd, event.input.model, event.tenantId);
        return;

      case "blocked_policy":
        this.recordBlocked(
          event.estimatedCostUsd,
          "policy",
          event.input.model,
          event.tenantId
        );
        for (const violation of event.violations) {
          this.bumpReason(`POLICY_${violation.code}`);
        }
        return;

      case "blocked_budget":
        this.recordBlocked(
          event.estimatedCostUsd,
          "budget",
          event.input.model,
          event.tenantId
        );
        this.bumpReason(`BUDGET_${event.scope.toUpperCase()}`);
        return;

      default:
        return;
    }
  }

  report(): ROIReport {
    return {
      generatedAt: new Date().toISOString(),
      startedAt: new Date(this.startedAt).toISOString(),
      totals: finalizeBucket(this.totals),
      byTenant: this.sortedTenantReport(),
      byModel: this.sortedModelReport(),
      blockedReasons: this.sortedReasons()
    };
  }

  reset(): void {
    this.totals = emptyBucket();
    this.byTenant.clear();
    this.byModel.clear();
    this.blockedReasons.clear();
  }

  private recordAllowed(actualCostUsd: number, model: string, tenantId?: string): void {
    this.totals.actualSpendUsd = roundUsd(this.totals.actualSpendUsd + actualCostUsd);
    this.totals.allowedCalls += 1;

    const modelBucket = this.getOrCreateBucket(this.byModel, model);
    modelBucket.actualSpendUsd = roundUsd(modelBucket.actualSpendUsd + actualCostUsd);
    modelBucket.allowedCalls += 1;

    if (tenantId) {
      const tenantBucket = this.getOrCreateBucket(this.byTenant, tenantId);
      tenantBucket.actualSpendUsd = roundUsd(tenantBucket.actualSpendUsd + actualCostUsd);
      tenantBucket.allowedCalls += 1;
    }
  }

  private recordBlocked(
    estimatedCostUsd: number,
    reason: "policy" | "budget",
    model: string,
    tenantId?: string
  ): void {
    this.totals.preventedSpendUsd = roundUsd(this.totals.preventedSpendUsd + estimatedCostUsd);
    this.totals.blockedCalls += 1;

    if (reason === "policy") {
      this.totals.preventedByPolicyUsd = roundUsd(
        this.totals.preventedByPolicyUsd + estimatedCostUsd
      );
    } else {
      this.totals.preventedByBudgetUsd = roundUsd(
        this.totals.preventedByBudgetUsd + estimatedCostUsd
      );
    }

    const modelBucket = this.getOrCreateBucket(this.byModel, model);
    modelBucket.preventedSpendUsd = roundUsd(modelBucket.preventedSpendUsd + estimatedCostUsd);
    modelBucket.blockedCalls += 1;
    if (reason === "policy") {
      modelBucket.preventedByPolicyUsd = roundUsd(
        modelBucket.preventedByPolicyUsd + estimatedCostUsd
      );
    } else {
      modelBucket.preventedByBudgetUsd = roundUsd(
        modelBucket.preventedByBudgetUsd + estimatedCostUsd
      );
    }

    if (tenantId) {
      const tenantBucket = this.getOrCreateBucket(this.byTenant, tenantId);
      tenantBucket.preventedSpendUsd = roundUsd(
        tenantBucket.preventedSpendUsd + estimatedCostUsd
      );
      tenantBucket.blockedCalls += 1;
      if (reason === "policy") {
        tenantBucket.preventedByPolicyUsd = roundUsd(
          tenantBucket.preventedByPolicyUsd + estimatedCostUsd
        );
      } else {
        tenantBucket.preventedByBudgetUsd = roundUsd(
          tenantBucket.preventedByBudgetUsd + estimatedCostUsd
        );
      }
    }
  }

  private getOrCreateBucket(
    map: Map<string, MutableBucket>,
    key: string
  ): MutableBucket {
    const existing = map.get(key);
    if (existing) {
      return existing;
    }

    const created = emptyBucket();
    map.set(key, created);
    return created;
  }

  private bumpReason(reason: string): void {
    const current = this.blockedReasons.get(reason) ?? 0;
    this.blockedReasons.set(reason, current + 1);
  }

  private sortedTenantReport(): TenantROI[] {
    return Array.from(this.byTenant.entries())
      .map(([tenantId, bucket]) => ({
        tenantId,
        ...finalizeBucket(bucket)
      }))
      .sort((a, b) => b.preventedSpendUsd - a.preventedSpendUsd);
  }

  private sortedModelReport(): ModelROI[] {
    return Array.from(this.byModel.entries())
      .map(([model, bucket]) => ({
        model,
        ...finalizeBucket(bucket)
      }))
      .sort((a, b) => b.preventedSpendUsd - a.preventedSpendUsd);
  }

  private sortedReasons(): BlockedReasonCount[] {
    return Array.from(this.blockedReasons.entries())
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);
  }
}

function emptyBucket(): MutableBucket {
  return {
    actualSpendUsd: 0,
    preventedSpendUsd: 0,
    preventedByPolicyUsd: 0,
    preventedByBudgetUsd: 0,
    blockedCalls: 0,
    allowedCalls: 0
  };
}

function finalizeBucket(bucket: MutableBucket): ROIBucket {
  const baselineWithoutGuardUsd = roundUsd(
    bucket.actualSpendUsd + bucket.preventedSpendUsd
  );

  const savingsPercent =
    baselineWithoutGuardUsd > 0
      ? roundPercent((bucket.preventedSpendUsd / baselineWithoutGuardUsd) * 100)
      : 0;

  return {
    actualSpendUsd: roundUsd(bucket.actualSpendUsd),
    preventedSpendUsd: roundUsd(bucket.preventedSpendUsd),
    preventedByPolicyUsd: roundUsd(bucket.preventedByPolicyUsd),
    preventedByBudgetUsd: roundUsd(bucket.preventedByBudgetUsd),
    blockedCalls: bucket.blockedCalls,
    allowedCalls: bucket.allowedCalls,
    baselineWithoutGuardUsd,
    savingsPercent
  };
}

function roundUsd(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

function roundPercent(value: number): number {
  return Math.round(value * 100) / 100;
}

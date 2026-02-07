import {
  RollingBudget,
  type BudgetConfig,
  type BudgetSnapshot,
  type SpendEntry
} from "./budget.js";
import type { SpendDecision } from "./types.js";

export type TenantQuotaOverrides = Record<string, Partial<BudgetConfig>>;

export type TenantQuotaManagerConfig = {
  defaultBudget: BudgetConfig;
  tenantOverrides?: TenantQuotaOverrides;
};

export type TenantBudgetSnapshot = {
  tenantId: string;
  budget: BudgetSnapshot;
};

export class TenantQuotaManager {
  private readonly defaultBudget: BudgetConfig;
  private readonly tenantOverrides: TenantQuotaOverrides;
  private readonly budgets = new Map<string, RollingBudget>();

  constructor(config: TenantQuotaManagerConfig) {
    this.defaultBudget = { ...config.defaultBudget };
    this.tenantOverrides = config.tenantOverrides ?? {};
  }

  evaluate(tenantId: string, additionalUsd: number): SpendDecision {
    return this.getOrCreateBudget(tenantId).evaluate(additionalUsd);
  }

  record(
    tenantId: string,
    entry: Omit<SpendEntry, "at"> & { at?: number }
  ): BudgetSnapshot {
    return this.getOrCreateBudget(tenantId).record(entry);
  }

  getSpentUsd(tenantId: string): number {
    return this.getOrCreateBudget(tenantId).getSpentUsd();
  }

  snapshot(tenantId: string): BudgetSnapshot {
    return this.getOrCreateBudget(tenantId).snapshot();
  }

  snapshotAll(): TenantBudgetSnapshot[] {
    return Array.from(this.budgets.entries()).map(([tenantId, budget]) => ({
      tenantId,
      budget: budget.snapshot()
    }));
  }

  private getOrCreateBudget(tenantId: string): RollingBudget {
    if (!tenantId || tenantId.trim().length === 0) {
      throw new Error("tenantId is required to evaluate tenant quotas.");
    }

    const existing = this.budgets.get(tenantId);
    if (existing) {
      return existing;
    }

    const resolvedConfig = this.resolveBudgetConfig(tenantId);
    const budget = new RollingBudget(resolvedConfig);
    this.budgets.set(tenantId, budget);
    return budget;
  }

  private resolveBudgetConfig(tenantId: string): BudgetConfig {
    const override = this.tenantOverrides[tenantId] ?? {};

    return {
      hardLimitUsd: override.hardLimitUsd ?? this.defaultBudget.hardLimitUsd,
      softLimitUsd: override.softLimitUsd ?? this.defaultBudget.softLimitUsd,
      windowMs: override.windowMs ?? this.defaultBudget.windowMs,
      now: override.now ?? this.defaultBudget.now
    };
  }
}

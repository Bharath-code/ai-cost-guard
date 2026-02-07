import type { SpendDecision } from "./types.js";

export type SpendEntry = {
  amountUsd: number;
  at: number;
  provider: string;
  model: string;
};

export type BudgetConfig = {
  hardLimitUsd: number;
  softLimitUsd?: number;
  windowMs?: number;
  now?: () => number;
};

export type BudgetSnapshot = {
  spentUsd: number;
  remainingUsd: number;
  hardLimitUsd: number;
  softLimitUsd?: number;
  windowMs: number;
  entryCount: number;
};

export class RollingBudget {
  private readonly hardLimitUsd: number;
  private readonly softLimitUsd?: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  private readonly entries: SpendEntry[] = [];

  constructor(config: BudgetConfig) {
    if (config.hardLimitUsd <= 0) {
      throw new Error("hardLimitUsd must be greater than zero.");
    }

    if (config.softLimitUsd && config.softLimitUsd > config.hardLimitUsd) {
      throw new Error("softLimitUsd cannot be greater than hardLimitUsd.");
    }

    this.hardLimitUsd = config.hardLimitUsd;
    this.softLimitUsd = config.softLimitUsd;
    this.windowMs = config.windowMs ?? 30 * 24 * 60 * 60 * 1_000;
    this.now = config.now ?? (() => Date.now());
  }

  evaluate(additionalUsd: number): SpendDecision {
    const spentUsd = this.getSpentUsd();
    const projectedUsd = roundUsd(spentUsd + additionalUsd);

    if (projectedUsd > this.hardLimitUsd) {
      return {
        allowed: false,
        projectedUsd,
        reason: `Projected spend $${projectedUsd} exceeds hard limit $${this.hardLimitUsd}.`
      };
    }

    if (this.softLimitUsd && projectedUsd > this.softLimitUsd) {
      return {
        allowed: true,
        projectedUsd,
        warning: `Projected spend $${projectedUsd} exceeds soft limit $${this.softLimitUsd}.`
      };
    }

    return { allowed: true, projectedUsd };
  }

  record(entry: Omit<SpendEntry, "at"> & { at?: number }): BudgetSnapshot {
    this.pruneExpired();
    this.entries.push({
      amountUsd: entry.amountUsd,
      provider: entry.provider,
      model: entry.model,
      at: entry.at ?? this.now()
    });

    return this.snapshot();
  }

  getSpentUsd(): number {
    this.pruneExpired();
    const total = this.entries.reduce((sum, entry) => sum + entry.amountUsd, 0);
    return roundUsd(total);
  }

  snapshot(): BudgetSnapshot {
    const spentUsd = this.getSpentUsd();
    return {
      spentUsd,
      remainingUsd: roundUsd(Math.max(this.hardLimitUsd - spentUsd, 0)),
      hardLimitUsd: this.hardLimitUsd,
      softLimitUsd: this.softLimitUsd,
      windowMs: this.windowMs,
      entryCount: this.entries.length
    };
  }

  private pruneExpired(): void {
    const threshold = this.now() - this.windowMs;
    while (this.entries.length > 0 && this.entries[0].at < threshold) {
      this.entries.shift();
    }
  }
}

function roundUsd(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

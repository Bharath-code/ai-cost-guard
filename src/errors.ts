import type { PolicyViolation } from "./policy.js";

export class BudgetExceededError extends Error {
  readonly projectedUsd: number;
  readonly hardLimitUsd: number;

  constructor(message: string, projectedUsd: number, hardLimitUsd: number) {
    super(message);
    this.name = "BudgetExceededError";
    this.projectedUsd = projectedUsd;
    this.hardLimitUsd = hardLimitUsd;
  }
}

export class PolicyViolationError extends Error {
  readonly violations: PolicyViolation[];

  constructor(message: string, violations: PolicyViolation[]) {
    super(message);
    this.name = "PolicyViolationError";
    this.violations = violations;
  }
}

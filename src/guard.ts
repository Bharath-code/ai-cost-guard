import { BudgetExceededError, PolicyViolationError } from "./errors.js";
import { RollingBudget, type BudgetSnapshot } from "./budget.js";
import { TenantQuotaManager } from "./tenant-quotas.js";
import {
  evaluatePromptPolicies,
  type PolicyConfig,
  type PolicyViolation
} from "./policy.js";
import { calculateCallCostUsd, DEFAULT_PRICE_TABLE } from "./pricing.js";
import type {
  ModelUsage,
  PriceTable,
  ProviderCallInput,
  ProviderCallResult
} from "./types.js";

export type GuardEvent =
  | {
      type: "precheck";
      estimatedCostUsd: number;
      input: ProviderCallInput;
      violations: PolicyViolation[];
      tenantId?: string;
    }
  | {
      type: "blocked_policy";
      estimatedCostUsd: number;
      input: ProviderCallInput;
      violations: PolicyViolation[];
      tenantId?: string;
    }
  | {
      type: "blocked_budget";
      estimatedCostUsd: number;
      projectedUsd: number;
      hardLimitUsd: number;
      reason: string;
      scope: "global" | "tenant";
      input: ProviderCallInput;
      tenantId?: string;
    }
  | {
      type: "postcall";
      actualCostUsd: number;
      estimatedCostUsd: number;
      budget: BudgetSnapshot;
      tenantBudget?: BudgetSnapshot;
      overage: boolean;
      tenantOverage: boolean;
      globalWarning?: string;
      tenantWarning?: string;
      input: ProviderCallInput;
      tenantId?: string;
    };

export type GuardConfig = {
  budget: RollingBudget;
  policies?: PolicyConfig;
  tenantQuotas?: TenantQuotaManager;
  resolveTenantId?: (input: ProviderCallInput) => string | undefined;
  priceTable?: PriceTable;
  estimateUsage?: (input: ProviderCallInput) => ModelUsage;
  onEvent?: (event: GuardEvent) => void;
};

export type GuardedCallResult<TOutput = string> = ProviderCallResult<TOutput> & {
  estimatedCostUsd: number;
  actualCostUsd: number;
  budget: BudgetSnapshot;
  tenantId?: string;
  tenantBudget?: BudgetSnapshot;
  tenantOverage: boolean;
  policyViolations: PolicyViolation[];
  overage: boolean;
};

export async function guardedCall<TOutput = string>(
  input: ProviderCallInput,
  execute: (input: ProviderCallInput) => Promise<ProviderCallResult<TOutput>>,
  config: GuardConfig
): Promise<GuardedCallResult<TOutput>> {
  const priceTable = config.priceTable ?? DEFAULT_PRICE_TABLE;
  const tenantId = (config.resolveTenantId ?? defaultResolveTenantId)(input);
  const estimatedUsage = (config.estimateUsage ?? defaultEstimateUsage)(input);
  const estimatedCostUsd = calculateCallCostUsd(input.model, estimatedUsage, priceTable);

  const policyViolations = evaluatePromptPolicies(input.prompt, config.policies);
  const hasBlockingViolation = policyViolations.some((violation) => violation.severity === "block");
  const treatWarningsAsErrors = config.policies?.treatWarningsAsErrors ?? false;
  const hasWarningViolation = policyViolations.some((violation) => violation.severity === "warn");

  config.onEvent?.({
    type: "precheck",
    estimatedCostUsd,
    input,
    violations: policyViolations,
    tenantId
  });

  if (hasBlockingViolation || (treatWarningsAsErrors && hasWarningViolation)) {
    config.onEvent?.({
      type: "blocked_policy",
      estimatedCostUsd,
      input,
      violations: policyViolations,
      tenantId
    });
    throw new PolicyViolationError("Prompt failed guard policy checks.", policyViolations);
  }

  const globalPreDecision = config.budget.evaluate(estimatedCostUsd);
  if (!globalPreDecision.allowed) {
    const hardLimitUsd = config.budget.snapshot().hardLimitUsd;
    config.onEvent?.({
      type: "blocked_budget",
      estimatedCostUsd,
      projectedUsd: globalPreDecision.projectedUsd,
      hardLimitUsd,
      reason: globalPreDecision.reason ?? "Budget precheck failed.",
      scope: "global",
      input,
      tenantId
    });
    throw new BudgetExceededError(
      globalPreDecision.reason ?? "Budget precheck failed.",
      globalPreDecision.projectedUsd,
      hardLimitUsd
    );
  }

  if (config.tenantQuotas && tenantId) {
    const tenantPreDecision = config.tenantQuotas.evaluate(tenantId, estimatedCostUsd);
    if (!tenantPreDecision.allowed) {
      const hardLimitUsd = config.tenantQuotas.snapshot(tenantId).hardLimitUsd;
      const reason =
        tenantPreDecision.reason ??
        `Projected tenant spend exceeds hard limit for tenant ${tenantId}.`;
      config.onEvent?.({
        type: "blocked_budget",
        estimatedCostUsd,
        projectedUsd: tenantPreDecision.projectedUsd,
        hardLimitUsd,
        reason,
        scope: "tenant",
        input,
        tenantId
      });
      throw new BudgetExceededError(reason, tenantPreDecision.projectedUsd, hardLimitUsd);
    }
  }

  const result = await execute(input);
  const actualCostUsd = calculateCallCostUsd(input.model, result.usage, priceTable);
  const globalPostDecision = config.budget.evaluate(actualCostUsd);
  const tenantPostDecision =
    config.tenantQuotas && tenantId
      ? config.tenantQuotas.evaluate(tenantId, actualCostUsd)
      : { allowed: true, projectedUsd: actualCostUsd };
  const budget = config.budget.record({
    amountUsd: actualCostUsd,
    provider: input.provider,
    model: input.model
  });
  const tenantBudget =
    config.tenantQuotas && tenantId
      ? config.tenantQuotas.record(tenantId, {
          amountUsd: actualCostUsd,
          provider: input.provider,
          model: input.model
        })
      : undefined;

  const tenantOverage = !tenantPostDecision.allowed;
  const overage = !globalPostDecision.allowed || tenantOverage;
  config.onEvent?.({
    type: "postcall",
    actualCostUsd,
    estimatedCostUsd,
    budget,
    tenantBudget,
    overage,
    tenantOverage,
    globalWarning: globalPostDecision.warning,
    tenantWarning: tenantPostDecision.warning,
    input,
    tenantId
  });

  return {
    ...result,
    estimatedCostUsd,
    actualCostUsd,
    budget,
    tenantId,
    tenantBudget,
    tenantOverage,
    policyViolations,
    overage
  };
}

function defaultEstimateUsage(input: ProviderCallInput): ModelUsage {
  const promptTokens = estimateTokens(input.prompt);
  const completionTokens =
    input.maxOutputTokens ?? Math.max(128, Math.round(promptTokens * 0.5));

  return {
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens
  };
}

function estimateTokens(text: string): number {
  // Rough token estimator commonly used for prechecks.
  return Math.max(1, Math.ceil(text.length / 4));
}

function defaultResolveTenantId(input: ProviderCallInput): string | undefined {
  const metadata = input.metadata;
  if (!metadata) {
    return undefined;
  }

  const rawTenant = metadata.tenantId ?? metadata.tenant ?? metadata.orgId;
  if (typeof rawTenant === "string" && rawTenant.length > 0) {
    return rawTenant;
  }

  if (typeof rawTenant === "number" || typeof rawTenant === "boolean") {
    return String(rawTenant);
  }

  return undefined;
}

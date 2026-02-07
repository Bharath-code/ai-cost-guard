import type { GuardEvent } from "./guard.js";

export type AlertSeverity = "warning" | "critical";

export type GuardAlertType =
  | "policy_blocked"
  | "budget_blocked"
  | "budget_overage"
  | "soft_limit_warning";

export type GuardWebhookAlert = {
  source: "ai-cost-guard";
  type: GuardAlertType;
  severity: AlertSeverity;
  timestamp: string;
  tenantId?: string;
  provider: string;
  model: string;
  message: string;
  metrics: Record<string, number | string | boolean>;
};

export type WebhookFetchResponse = {
  ok: boolean;
  status: number;
  text?: () => Promise<string>;
};

export type WebhookFetch = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal?: AbortSignal;
  }
) => Promise<WebhookFetchResponse>;

export type WebhookAlertConfig = {
  url: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  fetchImpl?: WebhookFetch;
  onError?: (error: Error, alert: GuardWebhookAlert) => void;
};

export type GuardWebhookHandlerConfig = WebhookAlertConfig & {
  includeSoftLimitWarnings?: boolean;
};

export async function sendWebhookAlert(
  config: WebhookAlertConfig,
  alert: GuardWebhookAlert
): Promise<void> {
  const fetchImpl = config.fetchImpl ?? defaultFetch;
  const timeoutMs = config.timeoutMs ?? 5_000;
  const controller = typeof AbortController !== "undefined" ? new AbortController() : undefined;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : undefined;

  try {
    const response = await fetchImpl(config.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(config.headers ?? {})
      },
      body: JSON.stringify(alert),
      signal: controller?.signal
    });

    if (!response.ok) {
      const body = response.text ? await response.text() : "";
      throw new Error(
        `Webhook request failed with status ${response.status}${
          body ? `: ${body.slice(0, 200)}` : ""
        }`
      );
    }
  } catch (error) {
    if (config.onError) {
      const asError = error instanceof Error ? error : new Error("Webhook request failed.");
      config.onError(asError, alert);
      return;
    }

    throw error;
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export function createWebhookAlertHandler(
  config: GuardWebhookHandlerConfig
): (event: GuardEvent) => void {
  return (event) => {
    const alerts = buildAlertsFromEvent(event, config.includeSoftLimitWarnings ?? false);
    for (const alert of alerts) {
      void sendWebhookAlert(config, alert).catch((error) => {
        if (config.onError) {
          const asError = error instanceof Error ? error : new Error("Webhook request failed.");
          config.onError(asError, alert);
          return;
        }

        // Avoid unhandled promise rejection in fire-and-forget usage.
        console.error(error);
      });
    }
  };
}

function buildAlertsFromEvent(
  event: GuardEvent,
  includeSoftLimitWarnings: boolean
): GuardWebhookAlert[] {
  switch (event.type) {
    case "blocked_policy": {
      const codes = event.violations.map((violation) => violation.code);
      return [
        {
          source: "ai-cost-guard",
          type: "policy_blocked",
          severity: "critical",
          timestamp: new Date().toISOString(),
          tenantId: event.tenantId,
          provider: event.input.provider,
          model: event.input.model,
          message: `Prompt blocked by policy: ${codes.join(", ") || "unknown violation"}.`,
          metrics: {
            estimatedCostUsd: event.estimatedCostUsd,
            violationCount: event.violations.length,
            codes: codes.join(",")
          }
        }
      ];
    }

    case "blocked_budget":
      return [
        {
          source: "ai-cost-guard",
          type: "budget_blocked",
          severity: "critical",
          timestamp: new Date().toISOString(),
          tenantId: event.tenantId,
          provider: event.input.provider,
          model: event.input.model,
          message: event.reason,
          metrics: {
            estimatedCostUsd: event.estimatedCostUsd,
            projectedUsd: event.projectedUsd,
            hardLimitUsd: event.hardLimitUsd,
            scope: event.scope
          }
        }
      ];

    case "postcall": {
      const alerts: GuardWebhookAlert[] = [];

      if (event.overage) {
        alerts.push({
          source: "ai-cost-guard",
          type: "budget_overage",
          severity: "warning",
          timestamp: new Date().toISOString(),
          tenantId: event.tenantId,
          provider: event.input.provider,
          model: event.input.model,
          message: "Actual call cost exceeded one or more budget limits after execution.",
          metrics: {
            actualCostUsd: event.actualCostUsd,
            estimatedCostUsd: event.estimatedCostUsd,
            tenantOverage: event.tenantOverage,
            globalSpentUsd: event.budget.spentUsd
          }
        });
      }

      if (includeSoftLimitWarnings && (event.globalWarning || event.tenantWarning)) {
        alerts.push({
          source: "ai-cost-guard",
          type: "soft_limit_warning",
          severity: "warning",
          timestamp: new Date().toISOString(),
          tenantId: event.tenantId,
          provider: event.input.provider,
          model: event.input.model,
          message: event.tenantWarning ?? event.globalWarning ?? "Soft budget limit warning.",
          metrics: {
            actualCostUsd: event.actualCostUsd,
            globalSpentUsd: event.budget.spentUsd,
            tenantSpentUsd: event.tenantBudget?.spentUsd ?? 0
          }
        });
      }

      return alerts;
    }

    default:
      return [];
  }
}

const defaultFetch: WebhookFetch = async (url, init) => {
  if (typeof fetch !== "function") {
    throw new Error("Global fetch is unavailable. Pass fetchImpl in webhook config.");
  }

  return fetch(url, init);
};

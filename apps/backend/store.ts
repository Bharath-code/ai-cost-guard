import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { ROITracker } from "../../src/roi.js";
import type { GuardEvent } from "../../src/guard.js";
import type {
  GuardEventEnvelope,
  OrgSummaryResponse,
  TenantBreakdownResponse
} from "./types.js";

type StoredEvent = {
  event: GuardEvent;
  orgId: string;
  at: string;
};

type OrgState = {
  tracker: ROITracker;
  recentEvents: StoredEvent[];
};

const MAX_RECENT_EVENTS = 200;

export class ControlPlaneStore {
  private readonly states = new Map<string, OrgState>();
  private readonly persistenceFile?: string;

  constructor(persistenceFile?: string) {
    this.persistenceFile = persistenceFile;
    if (this.persistenceFile) {
      this.loadPersisted();
    }
  }

  ingest(envelopes: GuardEventEnvelope[]): { accepted: number } {
    for (const envelope of envelopes) {
      const orgState = this.getOrCreateState(envelope.orgId);
      orgState.tracker.ingest(envelope.event);

      const storedEvent: StoredEvent = {
        event: envelope.event,
        orgId: envelope.orgId,
        at: envelope.receivedAt ?? new Date().toISOString()
      };

      orgState.recentEvents.unshift(storedEvent);
      if (orgState.recentEvents.length > MAX_RECENT_EVENTS) {
        orgState.recentEvents.length = MAX_RECENT_EVENTS;
      }

      this.persist(storedEvent);
    }

    return { accepted: envelopes.length };
  }

  orgCount(): number {
    return this.states.size;
  }

  summary(orgId: string): OrgSummaryResponse {
    const state = this.getOrCreateState(orgId);
    const report = state.tracker.report();

    return {
      orgId,
      totals: report.totals,
      topTenants: report.byTenant.slice(0, 10).map((tenant) => ({
        tenantId: tenant.tenantId,
        preventedSpendUsd: tenant.preventedSpendUsd,
        actualSpendUsd: tenant.actualSpendUsd,
        savingsPercent: tenant.savingsPercent
      })),
      topModels: report.byModel.slice(0, 10).map((model) => ({
        model: model.model,
        preventedSpendUsd: model.preventedSpendUsd,
        actualSpendUsd: model.actualSpendUsd,
        savingsPercent: model.savingsPercent
      })),
      blockedReasons: report.blockedReasons,
      recentEvents: state.recentEvents.slice(0, 25).map((item) => ({
        type: item.event.type,
        provider: item.event.input.provider,
        model: item.event.input.model,
        tenantId: item.event.tenantId,
        at: item.at
      })),
      generatedAt: new Date().toISOString()
    };
  }

  tenantBreakdown(orgId: string): TenantBreakdownResponse {
    const state = this.getOrCreateState(orgId);
    const report = state.tracker.report();

    return {
      orgId,
      tenants: report.byTenant.map((tenant) => ({
        tenantId: tenant.tenantId,
        actualSpendUsd: tenant.actualSpendUsd,
        preventedSpendUsd: tenant.preventedSpendUsd,
        blockedCalls: tenant.blockedCalls,
        allowedCalls: tenant.allowedCalls,
        savingsPercent: tenant.savingsPercent
      })),
      generatedAt: new Date().toISOString()
    };
  }

  private getOrCreateState(orgId: string): OrgState {
    const cleanedOrgId = orgId.trim();
    if (!cleanedOrgId) {
      throw new Error("orgId is required.");
    }

    const existing = this.states.get(cleanedOrgId);
    if (existing) {
      return existing;
    }

    const created: OrgState = {
      tracker: new ROITracker(),
      recentEvents: []
    };

    this.states.set(cleanedOrgId, created);
    return created;
  }

  private persist(entry: StoredEvent): void {
    if (!this.persistenceFile) {
      return;
    }

    const directory = dirname(this.persistenceFile);
    if (!existsSync(directory)) {
      mkdirSync(directory, { recursive: true });
    }

    let current: StoredEvent[] = [];
    if (existsSync(this.persistenceFile)) {
      try {
        const raw = readFileSync(this.persistenceFile, "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          current = parsed as StoredEvent[];
        }
      } catch {
        current = [];
      }
    }

    current.push(entry);

    if (current.length > 10_000) {
      current = current.slice(current.length - 10_000);
    }

    writeFileSync(this.persistenceFile, JSON.stringify(current), "utf8");
  }

  private loadPersisted(): void {
    if (!this.persistenceFile || !existsSync(this.persistenceFile)) {
      return;
    }

    try {
      const raw = readFileSync(this.persistenceFile, "utf8");
      const parsed = JSON.parse(raw);

      if (!Array.isArray(parsed)) {
        return;
      }

      for (const item of parsed) {
        if (!isStoredEvent(item)) {
          continue;
        }

        const state = this.getOrCreateState(item.orgId);
        state.tracker.ingest(item.event);
        state.recentEvents.unshift(item);
      }

      for (const [, state] of this.states) {
        if (state.recentEvents.length > MAX_RECENT_EVENTS) {
          state.recentEvents.length = MAX_RECENT_EVENTS;
        }
      }
    } catch {
      // Best effort load. Corrupt files are ignored to keep startup resilient.
    }
  }
}

function isStoredEvent(value: unknown): value is StoredEvent {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const record = value as Record<string, unknown>;
  if (typeof record.orgId !== "string") {
    return false;
  }

  if (typeof record.at !== "string") {
    return false;
  }

  if (typeof record.event !== "object" || record.event === null) {
    return false;
  }

  return true;
}

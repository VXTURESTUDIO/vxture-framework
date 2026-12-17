import type { OperationsSource } from "./operations-overview.js";
export interface RuntimeDependency {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly state: "healthy" | "degraded" | "unavailable" | "unknown";
  readonly observedAt: string | null;
}
export interface ProductRuntimeSnapshot {
  readonly scopeKey: string;
  readonly generation: number;
  readonly dependencies: readonly RuntimeDependency[];
  readonly activity: OperationsSource<{
    readonly pending: number;
    readonly unknown: number;
    readonly outbox: number;
  }>;
  readonly events: OperationsSource<{
    readonly items: readonly {
      readonly id: string;
      readonly label: string;
      readonly occurredAt: string;
      readonly requestId: string | null;
    }[];
  }>;
}
export function parseProductRuntimeSnapshot(
  raw: unknown,
): ProductRuntimeSnapshot {
  const r = raw as ProductRuntimeSnapshot;
  if (
    !r ||
    typeof r.scopeKey !== "string" ||
    !r.scopeKey ||
    r.scopeKey.length > 256 ||
    !Number.isSafeInteger(r.generation) ||
    r.generation < 0 ||
    !Array.isArray(r.dependencies) ||
    r.dependencies.length > 50 ||
    new Set(r.dependencies.map((d) => d.id)).size !== r.dependencies.length
  )
    throw Error("Invalid runtime scope");
  const dependencies = r.dependencies.map((d) => {
    if (
      !d ||
      typeof d.id !== "string" ||
      !d.id ||
      typeof d.label !== "string" ||
      d.label.length > 256 ||
      typeof d.detail !== "string" ||
      d.detail.length > 1000 ||
      !["healthy", "degraded", "unavailable", "unknown"].includes(d.state) ||
      (d.observedAt !== null &&
        (typeof d.observedAt !== "string" ||
          !Number.isFinite(Date.parse(d.observedAt)))) ||
      (d.state !== "unknown" && d.observedAt === null)
    )
      throw Error("Invalid dependency observation");
    return Object.freeze({
      id: d.id,
      label: d.label,
      detail: d.detail,
      state: d.state,
      observedAt: d.observedAt,
    });
  });
  const source = <T>(
    value: OperationsSource<T>,
    parse: (data: T) => T,
  ): OperationsSource<T> => {
    if (
      !value ||
      !["ready", "not_configured", "denied", "unavailable"].includes(
        value.state,
      )
    )
      throw Error("Invalid runtime source");
    if (value.state !== "ready") {
      if (value.data !== null || value.observedAt !== null)
        throw Error("Invalid missing runtime source");
      return Object.freeze({
        state: value.state,
        data: null,
        observedAt: null,
      });
    }
    if (
      typeof value.observedAt !== "string" ||
      !Number.isFinite(Date.parse(value.observedAt))
    )
      throw Error("Invalid runtime timestamp");
    return Object.freeze({
      state: "ready",
      observedAt: value.observedAt,
      data: parse(value.data),
    });
  };
  const activity = source(r.activity, (d) => {
    if (
      !d ||
      ![d.pending, d.unknown, d.outbox].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      )
    )
      throw Error("Invalid execution counters");
    return Object.freeze({
      pending: d.pending,
      unknown: d.unknown,
      outbox: d.outbox,
    });
  });
  const events = source(r.events, (d) => {
    if (
      !d ||
      !Array.isArray(d.items) ||
      d.items.length > 100 ||
      new Set(d.items.map((e) => e.id)).size !== d.items.length
    )
      throw Error("Invalid runtime events");
    return Object.freeze({
      items: Object.freeze(
        d.items.map((e) => {
          if (
            !e.id ||
            typeof e.label !== "string" ||
            e.label.length > 512 ||
            !Number.isFinite(Date.parse(e.occurredAt)) ||
            (e.requestId !== null &&
              (typeof e.requestId !== "string" || e.requestId.length > 256))
          )
            throw Error("Invalid runtime event");
          return Object.freeze({
            id: e.id,
            label: e.label,
            occurredAt: e.occurredAt,
            requestId: e.requestId,
          });
        }),
      ),
    });
  });
  return Object.freeze({
    scopeKey: r.scopeKey,
    generation: r.generation,
    dependencies: Object.freeze(dependencies),
    activity,
    events,
  });
}

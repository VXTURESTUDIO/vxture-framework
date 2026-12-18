/** Read-only, scope-bound product operations facts. Hosts authorize each source independently. */
export type OperationsSourceState =
  "ready" | "not_configured" | "denied" | "unavailable";
export type OperationsSource<T> =
  | { readonly state: "ready"; readonly observedAt: string; readonly data: T }
  | {
      readonly state: Exclude<OperationsSourceState, "ready">;
      readonly observedAt: null;
      readonly data: null;
    };
export type OperationsDestination =
  | "capabilities"
  | "content"
  | "config-general"
  | "config-versions"
  | "runtime"
  | "permissions"
  | "audit"
  | "integration";
export interface OperationsChange {
  readonly id: string;
  readonly label: string;
  readonly occurredAt: string;
  readonly requestId: string;
  readonly destination: OperationsDestination;
}
export interface OperationsOverviewSnapshot {
  readonly schemaVersion: 1;
  readonly scopeKey: string;
  readonly generation: number;
  readonly capabilities: OperationsSource<{
    readonly total: number;
    readonly enabled: number;
  }>;
  readonly content: OperationsSource<{
    readonly published: number;
    readonly drafts: number;
  }>;
  readonly configuration: OperationsSource<{ readonly revision: number }>;
  readonly runtime: OperationsSource<{
    readonly issues: number;
    readonly pending: number;
    readonly unknown: number;
  }>;
  readonly audit: OperationsSource<{
    readonly items: readonly OperationsChange[];
  }>;
}
export interface OperationsOverviewAdapter {
  read(signal: AbortSignal): Promise<OperationsOverviewSnapshot>;
}
export const OPERATIONS_DESTINATIONS: readonly OperationsDestination[] = [
  "capabilities",
  "content",
  "config-general",
  "config-versions",
  "runtime",
  "permissions",
  "audit",
  "integration",
];
const text = (v: unknown): v is string =>
  typeof v === "string" &&
  v.length > 0 &&
  v.length <= 256 &&
  !/[\u0000-\u001f\u007f]/.test(v);
const count = (v: unknown): v is number =>
  Number.isSafeInteger(v) && Number(v) >= 0;
const date = (v: unknown): v is string =>
  typeof v === "string" && v.length <= 64 && Number.isFinite(Date.parse(v));
function object(v: unknown): Record<string, unknown> {
  if (
    !v ||
    typeof v !== "object" ||
    Array.isArray(v) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(v))
  )
    throw Error("Invalid operations overview");
  return v as Record<string, unknown>;
}
function keys(v: Record<string, unknown>, expected: readonly string[]) {
  if (
    Object.keys(v).length !== expected.length ||
    expected.some((k) => !Object.hasOwn(v, k))
  )
    throw Error("Invalid operations overview fields");
}
function source<T>(
  raw: unknown,
  parse: (v: Record<string, unknown>) => T,
): OperationsSource<T> {
  const v = object(raw);
  keys(v, ["state", "observedAt", "data"]);
  if (v.state === "ready") {
    if (!date(v.observedAt)) throw Error("Invalid observation time");
    return Object.freeze({
      state: "ready",
      observedAt: v.observedAt,
      data: parse(object(v.data)),
    });
  }
  if (
    !["not_configured", "denied", "unavailable"].includes(String(v.state)) ||
    v.observedAt !== null ||
    v.data !== null
  )
    throw Error("Invalid source state");
  return Object.freeze({
    state: v.state as "not_configured" | "denied" | "unavailable",
    observedAt: null,
    data: null,
  });
}
/** Reject unexpected fields instead of forwarding upstream bodies, identity or credentials. */
export function parseOperationsOverview(
  raw: unknown,
): OperationsOverviewSnapshot {
  const v = object(raw);
  keys(v, [
    "schemaVersion",
    "scopeKey",
    "generation",
    "capabilities",
    "content",
    "configuration",
    "runtime",
    "audit",
  ]);
  if (v.schemaVersion !== 1 || !text(v.scopeKey) || !count(v.generation))
    throw Error("Invalid overview scope");
  const capabilities = source(v.capabilities, (d) => {
    keys(d, ["total", "enabled"]);
    if (!count(d.total) || !count(d.enabled) || d.enabled > d.total)
      throw Error("Invalid capability counts");
    return Object.freeze({ total: d.total, enabled: d.enabled });
  });
  const content = source(v.content, (d) => {
    keys(d, ["published", "drafts"]);
    if (!count(d.published) || !count(d.drafts))
      throw Error("Invalid content counts");
    return Object.freeze({ published: d.published, drafts: d.drafts });
  });
  const configuration = source(v.configuration, (d) => {
    keys(d, ["revision"]);
    if (!count(d.revision)) throw Error("Invalid configuration revision");
    return Object.freeze({ revision: d.revision });
  });
  const runtime = source(v.runtime, (d) => {
    keys(d, ["issues", "pending", "unknown"]);
    if (!count(d.issues) || !count(d.pending) || !count(d.unknown))
      throw Error("Invalid runtime counts");
    return Object.freeze({
      issues: d.issues,
      pending: d.pending,
      unknown: d.unknown,
    });
  });
  const audit = source(v.audit, (d) => {
    keys(d, ["items"]);
    if (!Array.isArray(d.items) || d.items.length > 20)
      throw Error("Invalid changes");
    const items = d.items.map((rawItem) => {
      const item = object(rawItem);
      keys(item, ["id", "label", "occurredAt", "requestId", "destination"]);
      if (
        !text(item.id) ||
        !text(item.label) ||
        !text(item.requestId) ||
        !date(item.occurredAt) ||
        !OPERATIONS_DESTINATIONS.includes(
          item.destination as OperationsDestination,
        )
      )
        throw Error("Invalid change");
      return Object.freeze({
        id: item.id,
        label: item.label,
        occurredAt: item.occurredAt,
        requestId: item.requestId,
        destination: item.destination as OperationsDestination,
      });
    });
    if (new Set(items.map((i) => i.id)).size !== items.length)
      throw Error("Duplicate changes");
    return Object.freeze({
      items: Object.freeze(
        items.sort(
          (a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt),
        ),
      ),
    });
  });
  return Object.freeze({
    schemaVersion: 1,
    scopeKey: v.scopeKey,
    generation: v.generation,
    capabilities,
    content,
    configuration,
    runtime,
    audit,
  });
}
export function operationsSourceStale(
  source: OperationsSource<unknown>,
  now: number,
  maxAgeMs = 300000,
): boolean {
  return (
    source.state === "ready" &&
    (Date.parse(source.observedAt) > now + 30000 ||
      now - Date.parse(source.observedAt) > maxAgeMs)
  );
}

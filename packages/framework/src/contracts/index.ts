/** Presentation contracts only. None of these values grant API authority. */
export * from "./access.js";
export * from "./planes.js";
export * from "./session-navigation.js";
export * from "./outcome.js";
export * from "./configuration.js";
export const CONTRACT_VERSION = 1 as const;
export type Plane = "customer" | "workforce";
export type DeploymentChannel = "stable" | "beta";
export type SessionStatus = "loading" | "anonymous" | "authenticated" | "unavailable";
export interface DisplayPerson { readonly displayName: string }
export interface WorkspaceDisplay {
  readonly organizationName: string | null;
  readonly organizationShortName: string | null;
  readonly workspaceName: string | null;
}
interface SnapshotBase {
  readonly schemaVersion: typeof CONTRACT_VERSION;
  readonly status: SessionStatus;
  readonly scopeKey: string | null;
  readonly person: DisplayPerson | null;
}
export type SessionSnapshot = SnapshotBase & (
  | { readonly plane: "customer"; readonly workspace: WorkspaceDisplay | null }
  | { readonly plane: "workforce" }
);
export type ResourceSnapshot =
  | { readonly status: "loading" | "unavailable" | "unsupported"; readonly value: null }
  | { readonly status: "ready"; readonly value: string; readonly unit: string;
      readonly observedAt: string; readonly source: string };

export class ContractError extends Error {
  readonly code = "INVALID_SESSION_SNAPSHOT";
  constructor() { super("Invalid framework presentation snapshot"); this.name = "ContractError"; }
}
function fail(): never { throw new ContractError(); }
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return fail();
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return fail();
  return value as Record<string, unknown>;
}
function exact(value: Record<string, unknown>, keys: readonly string[]): void {
  if (Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) fail();
}
function text(value: unknown): string {
  if (typeof value !== "string" || !value.trim() || value.length > 256 || /[\u0000-\u001f]/.test(value)) return fail();
  return value;
}
function nullableText(value: unknown): string | null { return value === null ? null : text(value); }

/** Strict DTO allowlist: credentials and unexpected identity fields are rejected. */
export function parseSessionSnapshot(input: unknown): SessionSnapshot {
  const value = record(input);
  if (value.schemaVersion !== CONTRACT_VERSION || typeof value.plane !== "string" ||
      !["customer", "workforce"].includes(value.plane) || typeof value.status !== "string" ||
      !["loading", "anonymous", "authenticated", "unavailable"].includes(value.status)) fail();
  const keys = ["schemaVersion", "plane", "status", "scopeKey", "person"];
  exact(value, value.plane === "customer" ? [...keys, "workspace"] : keys);
  const scopeKey = nullableText(value.scopeKey);
  let person: DisplayPerson | null = null;
  if (value.person !== null) {
    const raw = record(value.person);
    exact(raw, ["displayName"]);
    person = Object.freeze({ displayName: text(raw.displayName) });
  }
  if (value.status === "authenticated" ? person === null || scopeKey === null : person !== null) fail();
  const base = { schemaVersion: CONTRACT_VERSION, status: value.status as SessionStatus, scopeKey, person };
  if (value.plane === "workforce") return Object.freeze({ ...base, plane: "workforce" });
  let workspace: WorkspaceDisplay | null = null;
  if (value.workspace !== null) {
    const raw = record(value.workspace);
    exact(raw, ["organizationName", "organizationShortName", "workspaceName"]);
    workspace = Object.freeze({ organizationName: nullableText(raw.organizationName),
      organizationShortName: nullableText(raw.organizationShortName), workspaceName: nullableText(raw.workspaceName) });
  }
  return Object.freeze({ ...base, plane: "customer", workspace });
}

export * from "./diagnostics.js";

export * from "./capabilities.js";

export * from "./diagnostic-parsers.js";
export * from "./workspace-home.js";
export * from "./operations-overview.js";
export * from "./content.js";
export * from "./runtime-observation.js";

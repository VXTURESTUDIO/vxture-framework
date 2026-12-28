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
export interface WorkforceDisplayPerson extends DisplayPerson {
  readonly avatarSrc?: string;
  readonly phoneNumber?: string;
}
export interface WorkspaceDisplay {
  readonly organizationName: string | null;
  readonly organizationShortName: string | null;
  readonly workspaceName: string | null;
}
interface SnapshotBase {
  readonly schemaVersion: typeof CONTRACT_VERSION;
  readonly status: SessionStatus;
  readonly scopeKey: string | null;
}
export type SessionSnapshot = SnapshotBase & (
  | { readonly plane: "customer"; readonly person: DisplayPerson | null; readonly workspace: WorkspaceDisplay | null }
  | { readonly plane: "workforce"; readonly person: WorkforceDisplayPerson | null }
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

/** Workforce UserInfo display fields shared by the server projection and client parser. */
export function workforceProfileAvatar(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 2048 || /[\s\\\u0000-\u001f\u007f]/.test(value)) return undefined;
  const url = URL.canParse(value) ? new URL(value) : null;
  return url?.protocol === "https:" && !url.username && !url.password ? url.href : undefined;
}

export function workforceProfilePhone(value: unknown): string | undefined {
  return typeof value === "string" && /^\+?[0-9]{7,15}$/.test(value) ? value : undefined;
}

/** Strict DTO allowlist: credentials and unexpected identity fields are rejected. */
export function parseSessionSnapshot(input: unknown): SessionSnapshot {
  const value = record(input);
  if (value.schemaVersion !== CONTRACT_VERSION || typeof value.plane !== "string" ||
      !["customer", "workforce"].includes(value.plane) || typeof value.status !== "string" ||
      !["loading", "anonymous", "authenticated", "unavailable"].includes(value.status)) fail();
  const keys = ["schemaVersion", "plane", "status", "scopeKey", "person"];
  exact(value, value.plane === "customer" ? [...keys, "workspace"] : keys);
  const scopeKey = nullableText(value.scopeKey);
  if (value.status === "authenticated" ? value.person === null || scopeKey === null : value.person !== null) fail();
  const base = { schemaVersion: CONTRACT_VERSION, status: value.status as SessionStatus, scopeKey };
  if (value.plane === "workforce") {
    let person: WorkforceDisplayPerson | null = null;
    if (value.person !== null) {
      const raw = record(value.person);
      exact(raw, ["displayName", ...["avatarSrc", "phoneNumber"].filter(key => Object.hasOwn(raw, key))]);
      const avatarSrc = workforceProfileAvatar(raw.avatarSrc);
      const phoneNumber = workforceProfilePhone(raw.phoneNumber);
      if (Object.hasOwn(raw, "avatarSrc") && !avatarSrc || Object.hasOwn(raw, "phoneNumber") && !phoneNumber) fail();
      person = Object.freeze({ displayName: text(raw.displayName), ...(avatarSrc ? { avatarSrc } : {}), ...(phoneNumber ? { phoneNumber } : {}) });
    }
    return Object.freeze({ ...base, plane: "workforce", person });
  }
  let person: DisplayPerson | null = null;
  if (value.person !== null) {
    const raw = record(value.person);
    exact(raw, ["displayName"]);
    person = Object.freeze({ displayName: text(raw.displayName) });
  }
  let workspace: WorkspaceDisplay | null = null;
  if (value.workspace !== null) {
    const raw = record(value.workspace);
    exact(raw, ["organizationName", "organizationShortName", "workspaceName"]);
    workspace = Object.freeze({ organizationName: nullableText(raw.organizationName),
      organizationShortName: nullableText(raw.organizationShortName), workspaceName: nullableText(raw.workspaceName) });
  }
  return Object.freeze({ ...base, plane: "customer", person, workspace });
}

export * from "./diagnostics.js";

export * from "./capabilities.js";

export * from "./diagnostic-parsers.js";
export * from "./workspace-home.js";
export * from "./operations-overview.js";
export * from "./content.js";
export * from "./runtime-observation.js";

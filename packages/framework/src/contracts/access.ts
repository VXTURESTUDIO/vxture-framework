import type { Plane } from "./index.js";

/** Normalized server facts. Constructing this value does not authenticate a request. */
export type IdentityFact =
  | { readonly state: "anonymous" | "unavailable" | "reauthentication-required" }
  | { readonly state: "authenticated"; readonly plane: Plane; readonly scopeKey: string; readonly generation: number };

export type ProductEligibility =
  | { readonly state: "unavailable" }
  | { readonly state: "denied"; readonly reason: "unassigned" | "revoked" | "disabled" }
  | { readonly state: "allowed"; readonly revision: string };

export type AccessCondition = "allowed" | "denied" | "unavailable";
export type AccessFacts = {
  readonly identity: IdentityFact;
  readonly permission: AccessCondition;
  readonly resource: AccessCondition;
  readonly constraint: AccessCondition;
} & (
  | { readonly plane: "customer"; readonly workspace?: AccessCondition; readonly productAccess: AccessCondition; readonly entitlement: AccessCondition }
  | { readonly plane: "workforce"; readonly eligibility: ProductEligibility }
);

export type AccessReason =
  | "sign-in" | "reauthentication-required" | "identity-unavailable" | "plane-mismatch"
  | "product-access" | "entitlement" | "unassigned" | "revoked" | "disabled"
  | "eligibility-unavailable" | "permission" | "resource" | "constraint" | "invalid-context" | "workspace";

/** Browser-safe projection; never a capability, session or API authorization proof. */
export type AccessDecision =
  | { readonly state: "allowed"; readonly plane: Plane; readonly scopeKey: string; readonly generation: number; readonly authorityRevision: string | null }
  | { readonly state: "login" | "reauthentication-required" | "denied" | "unavailable"; readonly plane: Plane; readonly reason: AccessReason };

const revision = (value: unknown): value is string => typeof value === "string" && /^(0|[1-9][0-9]{0,18})$/.test(value) && BigInt(value) <= 9223372036854775807n;
const scope = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,256}$/.test(value);
const condition = (value: unknown): value is AccessCondition => value === "allowed" || value === "denied" || value === "unavailable";

/** Combines already verified facts. Both page and API adapters must resolve fresh server facts. */
export function evaluateAccess(facts: AccessFacts): AccessDecision {
  if (!facts || (facts.plane !== "customer" && facts.plane !== "workforce")) throw new Error("Invalid access plane");
  const stop = (state: "login" | "reauthentication-required" | "denied" | "unavailable", reason: AccessReason): AccessDecision =>
    Object.freeze({ state, plane: facts.plane, reason });
  const identity = facts.identity;
  if (!identity || identity.state === "unavailable") return stop("unavailable", "identity-unavailable");
  if (identity.state === "anonymous") return stop("login", "sign-in");
  if (identity.state === "reauthentication-required") return stop("reauthentication-required", "reauthentication-required");
  if (identity.state !== "authenticated" || !scope(identity.scopeKey) || !Number.isSafeInteger(identity.generation) || identity.generation < 1)
    return stop("unavailable", "invalid-context");
  if (identity.plane !== facts.plane) return stop("denied", "plane-mismatch");
  let authorityRevision: string | null = null;
  if (facts.plane === "workforce") {
    const eligibility = facts.eligibility;
    if (!eligibility || eligibility.state === "unavailable") return stop("unavailable", "eligibility-unavailable");
    if (eligibility.state === "denied") {
      if (!["unassigned", "revoked", "disabled"].includes(eligibility.reason)) return stop("unavailable", "invalid-context");
      return stop("denied", eligibility.reason);
    }
    if (eligibility.state !== "allowed" || !revision(eligibility.revision)) return stop("unavailable", "invalid-context");
    authorityRevision = eligibility.revision;
  }
  const checks: readonly (readonly [AccessCondition, AccessReason])[] = [
    ...(facts.plane === "customer" && facts.workspace !== undefined ? [[facts.workspace, "workspace"]] as const : []),
    ...(facts.plane === "customer" ? [[facts.productAccess, "product-access"], [facts.entitlement, "entitlement"]] as const : []),
    [facts.permission, "permission"], [facts.resource, "resource"], [facts.constraint, "constraint"],
  ];
  for (const [value, reason] of checks) {
    if (!condition(value)) return stop("unavailable", "invalid-context");
    if (value !== "allowed") return stop(value, reason);
  }
  return Object.freeze({ state: "allowed", plane: facts.plane, scopeKey: identity.scopeKey, generation: identity.generation, authorityRevision });
}

/** Reject malformed or cross-plane display responses before a client boundary opens. Not API authority. */
export function parseAccessDecision(raw: unknown): AccessDecision {
  const fail = (): never => { throw new Error("Invalid access decision"); };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail();
  const v = raw as Record<string, unknown>;
  if (v.plane !== "customer" && v.plane !== "workforce") return fail();
  if (v.state === "allowed") {
    if (Object.keys(v).sort().join() !== "authorityRevision,generation,plane,scopeKey,state" || !scope(v.scopeKey) || !Number.isSafeInteger(v.generation) || Number(v.generation) < 1 || (v.plane === "workforce" ? !revision(v.authorityRevision) : v.authorityRevision !== null)) return fail();
    return Object.freeze({ state: "allowed", plane: v.plane, scopeKey: v.scopeKey, generation: Number(v.generation), authorityRevision: v.authorityRevision as string | null });
  }
  const reasons: readonly AccessReason[] = ["sign-in", "reauthentication-required", "identity-unavailable", "plane-mismatch", "product-access", "entitlement", "unassigned", "revoked", "disabled", "eligibility-unavailable", "permission", "resource", "constraint", "invalid-context", "workspace"];
  if (Object.keys(v).sort().join() !== "plane,reason,state" || !["login", "reauthentication-required", "denied", "unavailable"].includes(String(v.state)) || !reasons.includes(v.reason as AccessReason)) return fail();
  if (v.state === "login" && v.reason !== "sign-in" || v.state === "reauthentication-required" && v.reason !== "reauthentication-required") return fail();
  return Object.freeze({ state: v.state as "login" | "reauthentication-required" | "denied" | "unavailable", plane: v.plane, reason: v.reason as AccessReason });
}

/** Fail closed on stale UI results; this comparison itself grants no server authority. */
export function isCurrentAccess(decision: AccessDecision, context: { readonly plane: Plane; readonly scopeKey: string; readonly generation: number }): boolean {
  return decision.state === "allowed" && decision.plane === context.plane && decision.scopeKey === context.scopeKey && decision.generation === context.generation;
}

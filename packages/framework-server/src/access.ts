import { evaluateAccess, type AccessFacts, type AccessDecision, type Plane } from "@vxturestudio/app-framework/contracts";

export interface AccessResolutionPort {
  /** Resolve authenticated context and current platform/business facts server-side. Never accept browser snapshots here. */
  read(): Promise<AccessFacts>;
}

/** Fixed-plane orchestration. Host bindings own identities, credentials and protocol clients. */
export function createAccessResolver(plane: Plane, port: AccessResolutionPort) {
  if ((plane !== "customer" && plane !== "workforce") || !port || typeof port.read !== "function") throw new Error("Invalid access binding");
  // Capture the binding so later mutation of the supplied object cannot replace it.
  const read = port.read.bind(port);
  const denied = (): AccessDecision => Object.freeze({ state: "denied", plane, reason: "plane-mismatch" });
  const unavailable = (): AccessDecision => Object.freeze({ state: "unavailable", plane, reason: "identity-unavailable" });
  async function resolve(): Promise<AccessDecision> {
    try {
      const facts = await read();
      if (!facts || facts.plane !== plane) return denied();
      return evaluateAccess(facts);
    } catch {
      // Upstream messages and causes may contain sensitive details; do not forward them.
      return unavailable();
    }
  }
  return Object.freeze({
    plane,
    resolve,
    /** Read-result fence only. Writes need a transactional authority check in their command adapter. */
    async read<T>(query: () => Promise<T>): Promise<
      | { readonly decision: Extract<AccessDecision, { state: "allowed" }>; readonly value: T }
      | { readonly decision: Exclude<AccessDecision, { state: "allowed" }> }
    > {
      if (typeof query !== "function") throw new Error("Invalid protected query");
      const before = await resolve();
      if (before.state !== "allowed") return Object.freeze({ decision: before });
      const value = await query();
      const after = await resolve();
      if (after.state !== "allowed") return Object.freeze({ decision: after });
      if (after.scopeKey !== before.scopeKey || after.generation !== before.generation || after.authorityRevision !== before.authorityRevision)
        return Object.freeze({ decision: Object.freeze({ state: "unavailable" as const, plane, reason: "invalid-context" as const }) });
      return Object.freeze({ decision: after, value });
    },
  });
}

export interface ScopeLease { readonly scopeKey: string; readonly generation: number }
export { createEntryAccessClient } from "./entry.js";
export { navigateProductSession } from "./session-navigation.js";
export { createCustomerSessionClient, createWorkforceSessionClient, SessionClientError } from "./customer.js";
export type { CustomerSessionClientOptions, AccessPresentation } from "./customer.js";
/** Coordinates display requests only; never validates identity or grants permissions. */
export function createScopeCoordinator() {
  let current: ScopeLease | null = null;
  let generation = 0;
  let disposed = false;
  const pending = new Set<AbortController>();
  function cancel(): void { for (const controller of pending) controller.abort(); pending.clear(); }
  function ensureLive(): void { if (disposed) throw new Error("Scope coordinator is disposed"); }
  return Object.freeze({
    enter(scopeKey: string): ScopeLease {
      ensureLive();
      if (!scopeKey || scopeKey.length > 256) throw new Error("Invalid display scope");
      cancel();
      current = Object.freeze({ scopeKey, generation: ++generation });
      return current;
    },
    isCurrent(lease: ScopeLease): boolean { return !disposed && current === lease; },
    track(controller: AbortController): () => void {
      ensureLive();
      if (!current) throw new Error("Enter a display scope before tracking requests");
      pending.add(controller);
      return () => pending.delete(controller);
    },
    clear(): void { ensureLive(); cancel(); current = null; generation++; },
    dispose(): void { cancel(); current = null; disposed = true; },
  });
}

export { createResourceClient, ResourceClientError } from "./resources.js";

export { createStaffMutationClient, MutationClientError } from "./mutations.js";

export { createOperationsDiagnosticsClient, DiagnosticsClientError } from "./diagnostics.js";

export { createDiagnosticRecoveryJournal } from "./diagnostic-recovery.js";
export type { DiagnosticRecoveryJournal, DiagnosticRecoveryRecord } from "./diagnostic-recovery.js";

export { createAcceptanceBrowserRuntime } from "./acceptance-runtime.js";
export type { AcceptanceBrowserRuntimeOptions } from "./acceptance-runtime.js";

export * from "./headline-rotation.js";

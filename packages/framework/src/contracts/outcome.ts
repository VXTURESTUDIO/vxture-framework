/** Recovery actions describe a protocol, not permission to repeat an operation. */
export type RecoveryAction = "none" | "sign-in" | "reauthenticate" | "refresh-context" | "retry-query" | "reconcile" | "contact-operator";
export type OperationState = "succeeded" | "denied" | "conflict" | "unavailable" | "unknown" | "cancelled";
export interface OutcomeReference {
  readonly correlationId: string;
  readonly observedAt: string;
  readonly contractVersion: string;
}
export type OperationOutcome<T> = OutcomeReference & (
  | { readonly state: "succeeded"; readonly value: T; readonly recovery: "none" }
  | { readonly state: Exclude<OperationState, "succeeded">; readonly code: string; readonly recovery: RecoveryAction }
);

export type ProbeState = "not-started" | "running" | "succeeded" | "failed" | "unknown" | "receipt-pending";
export interface ProbeReceipt extends OutcomeReference {
  readonly state: ProbeState;
  readonly scopeKey: string;
  readonly generation: number;
  readonly attemptId: string;
  readonly taskId?: string;
  readonly requestId?: string;
  readonly callId?: string;
  readonly recovery: RecoveryAction;
}

/** Safe default only; callers must still enforce authority and protocol-specific idempotency. */
export function recoveryFor(state: Exclude<OperationState, "succeeded">, operation: "query" | "command"): RecoveryAction {
  if (operation !== "query" && operation !== "command") throw new Error("Invalid operation kind");
  switch (state) {
    case "unknown": return "reconcile";
    case "conflict": return "refresh-context";
    case "unavailable": return operation === "query" ? "retry-query" : "reconcile";
    case "denied": return "contact-operator";
    case "cancelled": return "none";
    default: throw new Error("Invalid operation state");
  }
}

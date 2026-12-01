/**
 * Immutable run projection with explicit recovery barriers and no effects or retries.
 * @package @vxturestudio/ai-framework
 * @layer Shared
 * @category state-machine
 * @author AI-Generated
 * @date 2026-12-01
 */
import { parseRunSnapshot, sameScope, terminal, type RunStatus, type RunSnapshot, type AiScope, type Message, type Artifact } from "./model.js";
import { parseEvent, type AiEvent } from "./events.js";
import { object, choice, list, id, integer, invalid } from "./validation.js";

export interface RunProjection {
  readonly snapshot: RunSnapshot;
  readonly sync: "current" | "disconnected" | "recovery-required";
  readonly recent: readonly AiEvent[];
  readonly cancelIntentId: string | null;
  readonly cancelRequest: "none" | "requested" | "outcome-unknown";
  readonly confirmationRequest: "none" | "submitting" | "outcome-unknown";
}
export type ApplyResult = { readonly disposition: "applied" | "duplicate" | "scope-mismatch" | "recovery-required"; readonly projection: RunProjection };
const transitions: Readonly<Record<RunStatus, readonly RunStatus[]>> = {
  queued: ["running", "cancelling", "failed", "cancelled", "outcome-unknown"],
  running: ["awaiting-confirmation", "cancelling", "succeeded", "partial", "failed", "cancelled", "outcome-unknown"],
  "awaiting-confirmation": ["running", "cancelling", "failed", "cancelled", "outcome-unknown"],
  cancelling: ["cancelled", "succeeded", "partial", "failed", "outcome-unknown"],
  succeeded: [], partial: [], failed: [], cancelled: [], "outcome-unknown": [],
};
export function canTransition(from: RunStatus, to: RunStatus): boolean {
  return Object.prototype.hasOwnProperty.call(transitions, from) && transitions[from].includes(to);
}
function projection(snapshot: RunSnapshot, sync: RunProjection["sync"], recent: readonly AiEvent[], cancelIntentId: string | null, cancelRequest: RunProjection["cancelRequest"] = "none", confirmationRequest: RunProjection["confirmationRequest"] = "none"): RunProjection {
  return Object.freeze({ snapshot, sync, recent: Object.freeze([...recent]), cancelIntentId, cancelRequest, confirmationRequest });
}
function needsRecovery(snapshot: RunSnapshot): boolean { return snapshot.status === "outcome-unknown" || snapshot.cancellation === "outcome-unknown"; }
export function createRunProjection(raw: unknown): RunProjection {
  const snapshot = parseRunSnapshot(raw);
  return projection(snapshot, needsRecovery(snapshot) ? "recovery-required" : "current", [], null);
}
export function parseRunProjection(raw: unknown): RunProjection {
  const v = object(raw, ["snapshot", "sync", "recent", "cancelIntentId", "cancelRequest", "confirmationRequest"]), snapshot = parseRunSnapshot(v.snapshot);
  const sync = choice(v.sync, ["current", "disconnected", "recovery-required"]), recent = list(v.recent, 16, parseEvent);
  const cancelIntentId = v.cancelIntentId === null ? null : id(v.cancelIntentId);
  const cancelRequest = choice(v.cancelRequest, ["none", "requested", "outcome-unknown"]);
  const confirmationRequest = choice(v.confirmationRequest, ["none", "submitting", "outcome-unknown"]);
  if ((cancelRequest === "none") !== (cancelIntentId === null) || cancelRequest === "outcome-unknown" && sync !== "recovery-required") invalid();
  if (confirmationRequest !== "none" && (snapshot.confirmation?.state !== "pending" || confirmationRequest === "outcome-unknown" && sync !== "recovery-required")) invalid();
  if (needsRecovery(snapshot) && sync !== "recovery-required") invalid();
  const eventIds = new Set<string>(); let last = 0;
  for (const event of recent) {
    if (!sameScope(snapshot.scope, event.scope) || event.runId !== snapshot.runId || event.conversationId !== snapshot.conversationId || event.seq <= last || event.seq > snapshot.lastSeq || eventIds.has(event.eventId)) invalid();
    eventIds.add(event.eventId); last = event.seq;
  }
  if (recent.length && (recent.at(-1)?.seq !== snapshot.lastSeq || recent.at(-1)?.cursor !== snapshot.cursor || recent.at(-1)?.revision !== snapshot.revision)) invalid();
  return projection(snapshot, sync, recent, cancelIntentId, cancelRequest, confirmationRequest);
}
function recovery(p: RunProjection): ApplyResult { return Object.freeze({ disposition: "recovery-required", projection: projection(p.snapshot, "recovery-required", p.recent, p.cancelIntentId, p.cancelRequest, p.confirmationRequest) }); }
function upsert<T extends Message | Artifact>(items: readonly T[], next: T, max: number): readonly T[] | null {
  const old = items.find(i => i.id === next.id);
  if (old && next.revision <= old.revision || !old && items.length >= max) return null;
  if (old && 'role' in old && 'role' in next && old.role !== next.role) return null;
  if (old && 'text' in old && old.state !== 'streaming') return null;
  if (old && 'reference' in old && !canTransitionArtifact(old.state, next.state)) return null;
  return Object.freeze(old ? items.map(item => item.id === next.id ? next : item) : [...items, next]);
}
function canTransitionArtifact(from: string, to: string): boolean {
  const allowed: Readonly<Record<string, readonly string[]>> = { draft: ["draft", "processing", "ready", "partial", "unavailable"], processing: ["processing", "ready", "partial", "unavailable"], ready: ["ready", "unavailable"], partial: ["partial", "processing", "ready", "unavailable"], unavailable: ["unavailable", "processing"] };
  return allowed[from]?.includes(to) ?? false;
}
export function applyEvent(rawProjection: unknown, rawEvent: unknown): ApplyResult {
  const p = parseRunProjection(rawProjection), event = parseEvent(rawEvent), s = p.snapshot;
  if (!sameScope(s.scope, event.scope) || s.runId !== event.runId || s.conversationId !== event.conversationId) return Object.freeze({ disposition: "scope-mismatch", projection: p });
  const previous = p.recent.find(e => e.seq === event.seq || e.eventId === event.eventId);
  if (previous) return JSON.stringify(previous) === JSON.stringify(event) ? Object.freeze({ disposition: "duplicate", projection: p }) : recovery(p);
  if (p.sync !== "current" || event.seq !== s.lastSeq + 1 || event.revision <= s.revision || event.cursor === s.cursor || terminal(s.status)) return recovery(p);
  let next: RunSnapshot = { ...s, lastSeq: event.seq, revision: event.revision, cursor: event.cursor };
  switch (event.type) {
    case "run.status":
      if (!canTransition(s.status, event.payload.status) || event.payload.status === "awaiting-confirmation") return recovery(p);
      if (event.payload.status === "cancelling" && s.cancellation === "none") return recovery(p);
      next = { ...next, status: event.payload.status, confirmation: null };
      break;
    case "model.completed":
      if (s.status !== "running" || s.modelCompleted) return recovery(p);
      next = { ...next, modelCompleted: true }; break;
    case "message.upsert": {
      if (!["queued", "running", "awaiting-confirmation"].includes(s.status)) return recovery(p);
      const messages = upsert(s.messages, event.payload, 128);
      if (!messages || messages.reduce((sum, m) => sum + m.text.length, 0) > 262144) return recovery(p);
      next = { ...next, messages }; break;
    }
    case "artifact.upsert": {
      if (s.status !== "running") return recovery(p);
      const artifacts = upsert(s.artifacts, event.payload, 64); if (!artifacts) return recovery(p);
      next = { ...next, artifacts }; break;
    }
    case "confirmation.required":
      if (!["running", "awaiting-confirmation"].includes(s.status) || s.confirmation?.state === "pending" && (s.confirmation.id !== event.payload.id || event.payload.version <= s.confirmation.version) || s.confirmation?.id === event.payload.id && (event.payload.version <= s.confirmation.version || event.payload.operationId !== s.confirmation.operationId || event.payload.intentId === s.confirmation.intentId)) return recovery(p);
      next = { ...next, status: "awaiting-confirmation", confirmation: event.payload }; break;
    case "confirmation.resolved":
      if (s.status !== "awaiting-confirmation" || !s.confirmation || s.confirmation.id !== event.payload.id || s.confirmation.version !== event.payload.version || s.confirmation.intentId !== event.payload.intentId || (event.payload.state === "approved" && event.occurredAt >= s.confirmation.expiresAt)) return recovery(p);
      next = { ...next, status: "running", confirmation: Object.freeze({ ...s.confirmation, state: event.payload.state }) }; break;
    case "cancel.accepted":
      if (!p.cancelIntentId || p.cancelIntentId !== event.payload.intentId || p.cancelRequest !== "requested") return recovery(p);
      next = { ...next, cancellation: "accepted", status: "cancelling", confirmation: null }; break;
  }
  const snapshot = parseRunSnapshot(next);
  const clearCancel = terminal(snapshot.status) || event.type === "cancel.accepted";
  const clearConfirmation = snapshot.confirmation?.state !== "pending" || event.type === "confirmation.required";
  return Object.freeze({ disposition: "applied", projection: projection(snapshot, needsRecovery(snapshot) ? "recovery-required" : "current", [...p.recent, event].slice(-16), clearCancel ? null : p.cancelIntentId, clearCancel ? "none" : p.cancelRequest, clearConfirmation ? "none" : p.confirmationRequest) });
}
/** Losing a transport never changes run status or requests cancellation. */
export function disconnectRun(raw: unknown): RunProjection {
  const p = parseRunProjection(raw); return projection(p.snapshot, p.sync === "recovery-required" ? p.sync : "disconnected", p.recent, p.cancelIntentId, p.cancelRequest, p.confirmationRequest);
}
/** Product supplies a status snapshot only after independently authorized reconciliation. */
export function recoverRun(raw: unknown, snapshotRaw: unknown, cancellationReceipt: unknown = null, confirmationReceipt: unknown = null): RunProjection {
  const p = parseRunProjection(raw), s = parseRunSnapshot(snapshotRaw), old = p.snapshot;
  if (!sameScope(old.scope, s.scope) || old.runId !== s.runId || old.conversationId !== s.conversationId || s.lastSeq < old.lastSeq || s.revision < old.revision) invalid();
  if (s.lastSeq === old.lastSeq || s.revision === old.revision) {
    if (JSON.stringify(s) !== JSON.stringify(old)) invalid();
  } else if (terminal(old.status) && s.status !== old.status) invalid();
  if (p.cancelIntentId) {
    const receipt = object(cancellationReceipt, ["intentId", "outcome"]);
    if (id(receipt.intentId) !== p.cancelIntentId) invalid();
    const outcome = choice(receipt.outcome, ["accepted", "not-accepted", "unknown"]);
    if (outcome === "unknown") return projection(old, "recovery-required", p.recent, p.cancelIntentId, "outcome-unknown", p.confirmationRequest);
    if (outcome === "accepted" && s.cancellation !== "accepted" && !terminal(s.status) || outcome === "not-accepted" && s.cancellation !== "none") invalid();
  } else if (cancellationReceipt !== null) invalid();
  if (p.confirmationRequest !== "none") {
    const receipt = object(confirmationReceipt, ["intentId", "outcome"]), pending = old.confirmation;
    if (!pending || id(receipt.intentId) !== pending.intentId) invalid();
    const outcome = choice(receipt.outcome, ["resolved", "not-committed", "unknown"]);
    if (outcome === "unknown") return projection(old, "recovery-required", p.recent, p.cancelIntentId, p.cancelRequest, "outcome-unknown");
    if (outcome === "not-committed" && (!s.confirmation || s.confirmation.id !== pending.id || s.confirmation.version !== pending.version || s.confirmation.intentId !== pending.intentId || s.confirmation.state !== "pending")) invalid();
    if (outcome === "resolved" && s.confirmation?.state === "pending") invalid();
  } else if (confirmationReceipt !== null) invalid();
  return projection(s, needsRecovery(s) ? "recovery-required" : "current", [], null);
}
export interface CancelCommand { readonly schemaVersion: 1; readonly scope: AiScope; readonly conversationId: string; readonly runId: string; readonly expectedRevision: number; readonly intentId: string }
export function requestCancellation(raw: unknown, rawIntentId: unknown): { readonly projection: RunProjection; readonly command: CancelCommand } {
  const p = parseRunProjection(raw), s = p.snapshot, intentId = id(rawIntentId);
  if (p.sync !== "current" || terminal(s.status) || s.status === "outcome-unknown" || s.cancellation !== "none" || p.cancelRequest !== "none") invalid();
  const command: CancelCommand = Object.freeze({ schemaVersion: 1, scope: s.scope, conversationId: s.conversationId, runId: s.runId, expectedRevision: s.revision, intentId });
  return Object.freeze({ command, projection: projection(s, p.sync, p.recent, intentId, "requested", p.confirmationRequest) });
}
export function cancellationOutcomeUnknown(raw: unknown): RunProjection {
  const p = parseRunProjection(raw);
  if (p.cancelRequest !== "requested") invalid();
  return projection(p.snapshot, "recovery-required", p.recent, p.cancelIntentId, "outcome-unknown", p.confirmationRequest);
}
export interface ConfirmationCommand extends CancelCommand { readonly confirmationId: string; readonly operationId: string; readonly confirmationVersion: number; readonly decision: "approve" | "reject" }
export function createConfirmationCommand(raw: unknown, rawDecision: unknown, now: number): ConfirmationCommand {
  const p = parseRunProjection(raw), s = p.snapshot, c = s.confirmation;
  integer(now, 1);
  if (p.sync !== "current" || p.confirmationRequest !== "none" || p.cancelRequest !== "none" || s.cancellation !== "none" || s.status !== "awaiting-confirmation" || !c || c.state !== "pending" || now >= c.expiresAt) invalid();
  return Object.freeze({ schemaVersion: 1, scope: s.scope, conversationId: s.conversationId, runId: s.runId, expectedRevision: s.revision, intentId: c.intentId, confirmationId: c.id, operationId: c.operationId, confirmationVersion: c.version, decision: choice(rawDecision, ["approve", "reject"]) });
}
/** Preview command creation is pure; use this transition when actually submitting it. */
export function prepareConfirmation(raw: unknown, decision: unknown, now: number): { readonly projection: RunProjection; readonly command: ConfirmationCommand } {
  const p = parseRunProjection(raw), command = createConfirmationCommand(p, decision, now);
  return Object.freeze({ command, projection: projection(p.snapshot, p.sync, p.recent, p.cancelIntentId, p.cancelRequest, "submitting") });
}
export function confirmationOutcomeUnknown(raw: unknown): RunProjection {
  const p = parseRunProjection(raw); if (p.confirmationRequest !== "submitting") invalid();
  return projection(p.snapshot, "recovery-required", p.recent, p.cancelIntentId, p.cancelRequest, "outcome-unknown");
}

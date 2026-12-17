/**
 * Ordered, wire-neutral AI events. Products adapt their verified transport to this contract.
 * @package @vxturestudio/ai-framework
 * @layer Shared
 * @category contracts
 * @author AI-Generated
 * @date 2026-12-01
 */
import { object, id, integer, choice, timestamp, invalid } from "./validation.js";
import { parseScope, schema, parseMessage, parseArtifact, parseConfirmation, RUN_STATUSES, type AiScope, type Message, type Artifact, type Confirmation, type RunStatus } from "./model.js";
interface Envelope { readonly schemaVersion: 1; readonly scope: AiScope; readonly conversationId: string; readonly runId: string; readonly eventId: string; readonly seq: number; readonly revision: number; readonly cursor: string; readonly occurredAt: number }
export type AiEvent = Envelope & (
  { readonly type: "run.status"; readonly payload: { readonly status: RunStatus } } |
  { readonly type: "model.completed"; readonly payload: Readonly<Record<string, never>> } |
  { readonly type: "message.upsert"; readonly payload: Message } |
  { readonly type: "artifact.upsert"; readonly payload: Artifact } |
  { readonly type: "confirmation.required"; readonly payload: Confirmation } |
  { readonly type: "confirmation.resolved"; readonly payload: { readonly id: string; readonly version: number; readonly intentId: string; readonly state: "approved" | "rejected" | "expired" } } |
  { readonly type: "cancel.accepted"; readonly payload: { readonly intentId: string } }
);
export function parseEvent(raw: unknown): AiEvent {
  const v = object(raw, ["schemaVersion", "scope", "conversationId", "runId", "eventId", "seq", "revision", "cursor", "occurredAt", "type", "payload"]); schema(v.schemaVersion);
  const envelope: Envelope = { schemaVersion: 1, scope: parseScope(v.scope), conversationId: id(v.conversationId), runId: id(v.runId), eventId: id(v.eventId), seq: integer(v.seq, 1), revision: integer(v.revision, 1), cursor: id(v.cursor), occurredAt: timestamp(v.occurredAt) };
  switch (v.type) {
    case "run.status": { const p = object(v.payload, ["status"]); return Object.freeze({ ...envelope, type: v.type, payload: Object.freeze({ status: choice(p.status, RUN_STATUSES) }) }); }
    case "model.completed": object(v.payload, []); return Object.freeze({ ...envelope, type: v.type, payload: Object.freeze({}) });
    case "message.upsert": return Object.freeze({ ...envelope, type: v.type, payload: parseMessage(v.payload) });
    case "artifact.upsert": return Object.freeze({ ...envelope, type: v.type, payload: parseArtifact(v.payload) });
    case "confirmation.required": {
      const payload = parseConfirmation(v.payload);
      if (payload.state !== "pending" || payload.expiresAt <= envelope.occurredAt) invalid();
      return Object.freeze({ ...envelope, type: v.type, payload });
    }
    case "confirmation.resolved": {
      const p = object(v.payload, ["id", "version", "intentId", "state"]);
      return Object.freeze({ ...envelope, type: v.type, payload: Object.freeze({ id: id(p.id), version: integer(p.version, 1), intentId: id(p.intentId), state: choice(p.state, ["approved", "rejected", "expired"]) }) });
    }
    case "cancel.accepted": { const p = object(v.payload, ["intentId"]); return Object.freeze({ ...envelope, type: v.type, payload: Object.freeze({ intentId: id(p.intentId) }) }); }
    default: return invalid();
  }
}

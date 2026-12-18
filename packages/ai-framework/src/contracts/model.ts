import {parseAiAttachments,type AiAttachment} from './attachments.js';
/**
 * Wire-neutral display scope and bounded AI entities.
 * @package @vxturestudio/ai-framework
 * @layer Shared
 * @category contracts
 * @author AI-Generated
 * @date 2026-12-01
 */
import { object, text, id, integer, choice, boolean, nullableId, timestamp, list, unique, invalid } from "./validation.js";
export const AI_SCHEMA_VERSION = 1 as const;
export const RUN_STATUSES = ["queued", "running", "awaiting-confirmation", "cancelling", "succeeded", "partial", "failed", "cancelled", "outcome-unknown"] as const;
export type RunStatus = typeof RUN_STATUSES[number];
export type Plane = "customer" | "workforce";
export interface AiScope { readonly productId: string; readonly deploymentId: string; readonly plane: Plane; readonly key: string; readonly generation: number }
export function parseScope(raw: unknown): AiScope {
  const v = object(raw, ["productId", "deploymentId", "plane", "key", "generation"]);
  return Object.freeze({ productId: id(v.productId), deploymentId: id(v.deploymentId), plane: choice(v.plane, ["customer", "workforce"]), key: id(v.key), generation: integer(v.generation, 1) });
}
export function sameScope(a: AiScope, b: AiScope): boolean {
  return a.productId === b.productId && a.deploymentId === b.deploymentId && a.plane === b.plane && a.key === b.key && a.generation === b.generation;
}
export interface Conversation { readonly schemaVersion: 1; readonly scope: AiScope; readonly id: string; readonly revision: number; readonly title: string; readonly updatedAt: number }
export function parseConversation(raw: unknown): Conversation {
  const v = object(raw, ["schemaVersion", "scope", "id", "revision", "title", "updatedAt"]); schema(v.schemaVersion);
  return Object.freeze({ schemaVersion: 1, scope: parseScope(v.scope), id: id(v.id), revision: integer(v.revision, 1), title: text(v.title, 256, true), updatedAt: timestamp(v.updatedAt) });
}
export interface Message { readonly id: string; readonly revision: number; readonly role: "user" | "assistant" | "tool" | "system"; readonly state: "streaming" | "complete" | "failed"; readonly text: string;readonly attachments?:readonly AiAttachment[] }
export function parseMessage(raw: unknown): Message {
  const attached=!!raw&&typeof raw==='object'&&Object.hasOwn(raw,'attachments');
  const v = object(raw, ["id", "revision", "role", "state", "text",...(attached?['attachments']:[])]);
  return Object.freeze({ id: id(v.id), revision: integer(v.revision, 1), role: choice(v.role, ["user", "assistant", "tool", "system"]), state: choice(v.state, ["streaming", "complete", "failed"]), text: text(v.text, 32768, true),...(attached?{attachments:parseAiAttachments(v.attachments)}:{}) });
}
export interface Artifact { readonly id: string; readonly revision: number; readonly state: "draft" | "processing" | "ready" | "partial" | "unavailable"; readonly title: string; readonly reference: string | null }
export function parseArtifact(raw: unknown): Artifact {
  const v = object(raw, ["id", "revision", "state", "title", "reference"]);
  const state = choice(v.state, ["draft", "processing", "ready", "partial", "unavailable"]), reference = nullableId(v.reference);
  if ((state === "ready" || state === "partial") && reference === null) invalid();
  return Object.freeze({ id: id(v.id), revision: integer(v.revision, 1), state, title: text(v.title, 256), reference });
}
export interface Confirmation {
  readonly id: string; readonly operationId: string; readonly version: number; readonly intentId: string; readonly expiresAt: number;
  readonly summary: string; readonly state: "pending" | "approved" | "rejected" | "expired";
}
export function parseConfirmation(raw: unknown): Confirmation {
  const v = object(raw, ["id", "operationId", "version", "intentId", "expiresAt", "summary", "state"]);
  return Object.freeze({ id: id(v.id), operationId: id(v.operationId), version: integer(v.version, 1), intentId: id(v.intentId), expiresAt: timestamp(v.expiresAt), summary: text(v.summary, 2048), state: choice(v.state, ["pending", "approved", "rejected", "expired"]) });
}
export interface RunSnapshot {
  readonly schemaVersion: 1; readonly scope: AiScope; readonly conversationId: string; readonly runId: string; readonly revision: number;
  readonly status: RunStatus; readonly lastSeq: number; readonly cursor: string | null; readonly modelCompleted: boolean;
  readonly cancellation: "none" | "requested" | "accepted" | "outcome-unknown"; readonly confirmation: Confirmation | null;
  readonly messages: readonly Message[]; readonly artifacts: readonly Artifact[];
}
export function schema(raw: unknown): void { if (raw !== AI_SCHEMA_VERSION) invalid(); }
export function terminal(status: RunStatus): boolean { return ["succeeded", "partial", "failed", "cancelled"].includes(status); }
export function parseRunSnapshot(raw: unknown): RunSnapshot {
  const v = object(raw, ["schemaVersion", "scope", "conversationId", "runId", "revision", "status", "lastSeq", "cursor", "modelCompleted", "cancellation", "confirmation", "messages", "artifacts"]); schema(v.schemaVersion);
  const lastSeq = integer(v.lastSeq), cursor = nullableId(v.cursor), status = choice(v.status, RUN_STATUSES);
  const confirmation = v.confirmation === null ? null : parseConfirmation(v.confirmation);
  const cancellation = choice(v.cancellation, ["none", "requested", "accepted", "outcome-unknown"]);
  const messages = list(v.messages, 128, parseMessage), artifacts = list(v.artifacts, 64, parseArtifact);
  unique(messages, m => m.id); unique(artifacts, a => a.id);
  if ((lastSeq === 0) !== (cursor === null) || (status === "awaiting-confirmation") !== (confirmation?.state === "pending")) invalid();
  if (status === "cancelling" && !["requested", "accepted", "outcome-unknown"].includes(cancellation)) invalid();
  if (cancellation === "accepted" && status !== "cancelling" && status !== "outcome-unknown" && !terminal(status)) invalid();
  if (messages.reduce((sum, m) => sum + m.text.length, 0) > 262144) invalid();
  return Object.freeze({ schemaVersion: 1, scope: parseScope(v.scope), conversationId: id(v.conversationId), runId: id(v.runId), revision: integer(v.revision, 1), status, lastSeq, cursor, modelCompleted: boolean(v.modelCompleted), cancellation, confirmation, messages, artifacts });
}

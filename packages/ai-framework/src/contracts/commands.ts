/**
 * Strict command DTOs. Parsing does not authorize the actor, scope or operation.
 * @package @vxturestudio/ai-framework
 * @layer Shared
 * @category contracts
 * @author AI-Generated
 * @date 2026-12-01
 */
import { parseScope, schema } from "./model.js";
import { object, id, integer, nullableId, text, choice, invalid } from "./validation.js";
import type { CancelCommand, ConfirmationCommand } from "./run.js";
import type { SubmitCommand } from "./draft.js";
export function parseCancelCommand(raw: unknown): CancelCommand {
  const v = object(raw, ["schemaVersion", "scope", "conversationId", "runId", "expectedRevision", "intentId"]); schema(v.schemaVersion);
  return Object.freeze({ schemaVersion: 1, scope: parseScope(v.scope), conversationId: id(v.conversationId), runId: id(v.runId), expectedRevision: integer(v.expectedRevision, 1), intentId: id(v.intentId) });
}
export function parseConfirmationCommand(raw: unknown): ConfirmationCommand {
  const v = object(raw, ["schemaVersion", "scope", "conversationId", "runId", "expectedRevision", "intentId", "confirmationId", "operationId", "confirmationVersion", "decision"]); schema(v.schemaVersion);
  return Object.freeze({ schemaVersion: 1, scope: parseScope(v.scope), conversationId: id(v.conversationId), runId: id(v.runId), expectedRevision: integer(v.expectedRevision, 1), intentId: id(v.intentId), confirmationId: id(v.confirmationId), operationId: id(v.operationId), confirmationVersion: integer(v.confirmationVersion, 1), decision: choice(v.decision, ["approve", "reject"]) });
}
export function parseSubmitCommand(raw: unknown): SubmitCommand {
  const v = object(raw, ["schemaVersion", "scope", "conversationId", "expectedDraftVersion", "intentId", "text"]); schema(v.schemaVersion);
  const content = text(v.text, 32768); if (!content.trim()) invalid();
  return Object.freeze({ schemaVersion: 1, scope: parseScope(v.scope), conversationId: nullableId(v.conversationId), expectedDraftVersion: integer(v.expectedDraftVersion, 1), intentId: id(v.intentId), text: content });
}

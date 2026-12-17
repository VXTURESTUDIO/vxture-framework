/**
 * Same-scope drafts and explicit submission outcomes; no hidden send or automatic retry.
 * @package @vxturestudio/ai-framework
 * @layer Shared
 * @category state-machine
 * @author AI-Generated
 * @date 2026-12-01
 */
import { parseScope, sameScope, schema, type AiScope } from "./model.js";
import { object, id, integer, text, choice, nullableId, invalid } from "./validation.js";
import {parseAiExecutionOptions,type AiExecutionOptions} from './execution-options.js';
import {parseAiAttachments,type AiAttachment} from './attachments.js';
export interface Draft {
  readonly schemaVersion: 1; readonly scope: AiScope; readonly conversationId: string | null; readonly version: number;
  readonly text: string; readonly context: "current" | "stale";
  readonly status: "empty" | "draft" | "submitting" | "failed" | "outcome-unknown";
  readonly intentId: string | null;
  readonly attachments?:readonly AiAttachment[];
}
export function parseDraft(raw: unknown): Draft {
  const attached=!!raw&&typeof raw==='object'&&Object.hasOwn(raw,'attachments');
  const v = object(raw, ["schemaVersion", "scope", "conversationId", "version", "text", "context", "status", "intentId",...(attached?['attachments']:[])]); schema(v.schemaVersion);
  const attachments=attached?parseAiAttachments(v.attachments):undefined;
  const content = text(v.text, 32768, true), status = choice(v.status, ["empty", "draft", "submitting", "failed", "outcome-unknown"]), intentId = nullableId(v.intentId);
  if (status === "empty" && (content !== ""||attachments?.length) || status !== "empty" && !content.trim()&&!attachments?.length || (["submitting", "outcome-unknown"].includes(status) ? intentId === null : intentId !== null)) invalid();
  return Object.freeze({ schemaVersion: 1, scope: parseScope(v.scope), conversationId: nullableId(v.conversationId), version: integer(v.version, 1), text: content, context: choice(v.context, ["current", "stale"]), status, intentId,...(attachments?{attachments}:{}) });
}
export function createDraft(rawScope: unknown, conversationId: unknown = null): Draft {
  return parseDraft({ schemaVersion: 1, scope: parseScope(rawScope), conversationId: nullableId(conversationId), version: 1, text: "", context: "current", status: "empty", intentId: null });
}
export function editDraft(raw: unknown, content: unknown): Draft {
  const draft = parseDraft(raw);
  if (["submitting", "outcome-unknown"].includes(draft.status)) invalid();
  const next = text(content, 32768, true);
  return parseDraft({ ...draft, version: draft.version + 1, text: next.trim() ? next : "", status: next.trim()||draft.attachments?.length ? "draft" : "empty", intentId: null });
}
export function attachDraft(raw:unknown,rawFiles:unknown):Draft{const draft=parseDraft(raw);if(['submitting','outcome-unknown'].includes(draft.status))invalid();const attachments=parseAiAttachments(rawFiles);return parseDraft({...draft,version:draft.version+1,attachments,status:draft.text.trim()||attachments.length?'draft':'empty',intentId:null});}
/** A new scope gets no previous content; persistent per-scope storage remains product-owned. */
export function enterDraftScope(raw: unknown, rawScope: unknown): Draft {
  const draft = parseDraft(raw), scope = parseScope(rawScope);
  return sameScope(draft.scope, scope) ? draft : createDraft(scope);
}
export function staleDraft(raw: unknown): Draft { return parseDraft({ ...parseDraft(raw), context: "stale" }); }
export interface SubmitCommand { readonly schemaVersion: 1; readonly scope: AiScope; readonly conversationId: string | null; readonly expectedDraftVersion: number; readonly intentId: string; readonly text: string;readonly options?:AiExecutionOptions;readonly attachments?:readonly AiAttachment[] }
export function prepareSubmission(raw: unknown, rawIntentId: unknown,rawOptions?:AiExecutionOptions): { readonly draft: Draft; readonly command: SubmitCommand } {
  const draft = parseDraft(raw), intentId = id(rawIntentId);
  const options=rawOptions===undefined?undefined:parseAiExecutionOptions(rawOptions);
  if (draft.context !== "current" || !["draft", "failed"].includes(draft.status)) invalid();
  return Object.freeze({ draft: parseDraft({ ...draft, status: "submitting", intentId }), command: Object.freeze({ schemaVersion: 1, scope: draft.scope, conversationId: draft.conversationId, expectedDraftVersion: draft.version, intentId, text: draft.text,...(options?{options}:{}),...(draft.attachments?.length?{attachments:parseAiAttachments(draft.attachments)}:{}) }) });
}
export interface SubmissionReceipt { readonly schemaVersion: 1; readonly scope: AiScope; readonly intentId: string; readonly draftVersion: number; readonly outcome: "committed" | "not-committed" | "unknown" }
export function parseSubmissionReceipt(raw: unknown): SubmissionReceipt {
  const v = object(raw, ["schemaVersion", "scope", "intentId", "draftVersion", "outcome"]); schema(v.schemaVersion);
  return Object.freeze({ schemaVersion: 1, scope: parseScope(v.scope), intentId: id(v.intentId), draftVersion: integer(v.draftVersion, 1), outcome: choice(v.outcome, ["committed", "not-committed", "unknown"]) });
}
/** Unknown writes can be settled only through an explicit product-authorized reconciliation receipt. */
export function settleSubmission(raw: unknown, rawReceipt: unknown): Draft {
  const draft = parseDraft(raw), receipt = parseSubmissionReceipt(rawReceipt);
  if (!["submitting", "outcome-unknown"].includes(draft.status) || !sameScope(draft.scope, receipt.scope) || draft.intentId !== receipt.intentId || draft.version !== receipt.draftVersion) invalid();
  if (receipt.outcome === "unknown") return parseDraft({ ...draft, status: "outcome-unknown" });
  if (receipt.outcome === "not-committed") return parseDraft({ ...draft, status: "failed", intentId: null });
  const {attachments,...cleared}=draft;
  return parseDraft({ ...cleared, version: draft.version + 1, text: "", status: "empty", intentId: null });
}

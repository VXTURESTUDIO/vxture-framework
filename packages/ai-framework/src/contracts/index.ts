/**
 * Public pure AI contract entry; no React, DS, App, transport or Node dependencies.
 * @package @vxturestudio/ai-framework
 * @layer Shared
 * @category contracts
 * @author AI-Generated
 * @date 2026-12-01
 */
export { AiContractError } from "./validation.js";
export { AI_SCHEMA_VERSION, RUN_STATUSES, parseScope, sameScope, parseConversation, parseMessage, parseArtifact, parseConfirmation, parseRunSnapshot, terminal } from "./model.js";
export type { AiScope, Plane, RunStatus, Conversation, Message, Artifact, Confirmation, RunSnapshot } from "./model.js";
export { parseEvent } from "./events.js";
export type { AiEvent } from "./events.js";
export { canTransition, createRunProjection, parseRunProjection, applyEvent, disconnectRun, recoverRun, requestCancellation, cancellationOutcomeUnknown, createConfirmationCommand, prepareConfirmation, confirmationOutcomeUnknown } from "./run.js";
export type { RunProjection, ApplyResult, CancelCommand, ConfirmationCommand } from "./run.js";
export { parseDraft, createDraft, editDraft, attachDraft, enterDraftScope, staleDraft, prepareSubmission, parseSubmissionReceipt, settleSubmission } from "./draft.js";
export type { Draft, SubmitCommand, SubmissionReceipt } from "./draft.js";
export { parseCancelCommand, parseConfirmationCommand, parseSubmitCommand } from "./commands.js";
export * from './presentation.js';
export * from './execution-options.js';

export * from './attachments.js';

import { object, choice, list, id, unique } from './validation.js';

export const AI_CONFIRMATION_MODES = ['ask_always', 'ask_high_risk', 'autonomous'] as const;
export type AiConfirmationMode = typeof AI_CONFIRMATION_MODES[number];
/** A requested policy and explicit skills; neither grants execution authority. */
export interface AiExecutionOptions {readonly confirmationMode:AiConfirmationMode;readonly skillIds:readonly string[]}
export function parseAiExecutionOptions(raw:unknown):AiExecutionOptions {
 const value=object(raw,['confirmationMode','skillIds']),skillIds=list(value.skillIds,8,id);unique(skillIds,item=>item);
 return Object.freeze({confirmationMode:choice(value.confirmationMode,AI_CONFIRMATION_MODES),skillIds});
}
/**
 * Evaluate confirmation for a concrete AI business operation before execution.
 * Message submission, inference and conversation-only drafts do not use this policy.
 * The trusted product executor supplies risk and mandatory confirmation.
 */
export function needsAiConfirmation(mode:AiConfirmationMode,risk:'low'|'high',mandatory=false):boolean {
 choice(mode,AI_CONFIRMATION_MODES);choice(risk,['low','high']);
 return mandatory||mode==='ask_always'||mode==='ask_high_risk'&&risk==='high';
}

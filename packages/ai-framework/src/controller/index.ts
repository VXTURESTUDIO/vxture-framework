/** Controlled in-memory AI view session. No network, storage or authority. */
import { createDraft, editDraft, attachDraft, parseDraft, prepareSubmission, settleSubmission, parseScope, sameScope,
  parseConversation, parseRunProjection, createRunProjection, applyEvent, disconnectRun, recoverRun,
  requestCancellation, prepareConfirmation, cancellationOutcomeUnknown, confirmationOutcomeUnknown,
  terminal, type AiScope, type Draft, type Conversation, type RunProjection, type RunSnapshot,
  type SubmitCommand, type CancelCommand, type ConfirmationCommand,type AiExecutionOptions,type AiAttachment } from '../contracts/index.js';

export interface AiViewState {
  readonly scope: AiScope; readonly conversationId: string | null; readonly draft: Draft;
  readonly run: RunProjection | null; readonly history: readonly Conversation[];
  readonly historyStatus: 'idle' | 'loading' | 'ready' | 'unavailable';
  readonly access: 'ready' | 'revalidating' | 'denied';
}
export interface AiCommandLease<T> { readonly token: number; readonly command: T }
export function createAiController(scopeInput: unknown) {
  let sequence = 0, historySequence = 0, disposed = false;
  const scope = parseScope(scopeInput), listeners = new Set<() => void>();
  let state: AiViewState = Object.freeze({ scope, conversationId: null, draft: createDraft(scope), run: null,
    history: Object.freeze([]), historyStatus: 'idle', access: 'ready' });
  const notify = (patch: Partial<AiViewState>) => {
    if (disposed) throw Error('AI controller disposed');
    state = Object.freeze({ ...state, ...patch }); for (const callback of listeners) callback();
  };
  const requireReady = () => { if (disposed || state.access !== 'ready') throw Error('AI context unavailable'); };
  const accepts = (token: number) => !disposed && token === sequence && state.access === 'ready';
  const writable = () => { requireReady(); if (state.run && (!terminal(state.run.snapshot.status) || state.run.sync !== 'current')) throw Error('AI run unresolved'); };
  const controller = {
    getSnapshot: () => state,
    subscribe: (callback: () => void) => { if (disposed) throw Error('AI controller disposed'); listeners.add(callback); return () => { listeners.delete(callback); }; },
    enterScope(raw: unknown) {
      const next = parseScope(raw); if (sameScope(state.scope, next)) return;
      sequence++; notify({ scope: next, conversationId: null, draft: createDraft(next), run: null, history: Object.freeze([]), historyStatus: 'idle', access: 'revalidating' });
    },
    /** Product must revalidate authorization; restoring a view never grants it. */
    setAccess(access: AiViewState['access']) {
      if (!['ready','revalidating','denied'].includes(access)) throw Error('Invalid access');
      if (access !== 'ready') { sequence++; notify({ access, run: null, history: Object.freeze([]), historyStatus: 'idle', conversationId: null, draft: createDraft(state.scope) }); }
      else notify({ access });
    },
    edit(text: string) { requireReady(); notify({ draft: editDraft(state.draft, text) }); },
    setAttachments(files:readonly AiAttachment[]){writable();notify({draft:attachDraft(state.draft,files)});},
    selectConversation(id: string | null) {
      writable(); if (state.draft.text || state.draft.attachments?.length || ['submitting','outcome-unknown'].includes(state.draft.status)) throw Error('AI draft must be preserved before switching');
      const draft = createDraft(state.scope, id); sequence++;
      notify({ conversationId: draft.conversationId, draft, run: null });
    },
    restoreDraft(raw: unknown) {
      requireReady(); const draft = parseDraft(raw);
      if (!sameScope(draft.scope,state.scope) || draft.conversationId !== state.conversationId || state.draft.text || state.draft.attachments?.length || state.draft.status !== 'empty') throw Error('AI draft mismatch');
      notify({ draft });
    },
    /** Only a freshly authorized host snapshot may restore a run after navigation/reload. */
    restoreRun(raw: unknown) {
      requireReady(); const run = createRunProjection(raw), snapshot = run.snapshot;
      if (state.run || !sameScope(snapshot.scope,state.scope) || state.conversationId !== snapshot.conversationId || ['submitting','outcome-unknown'].includes(state.draft.status)) throw Error('AI restoration mismatch');
      sequence++; notify({run});
    },
    /** Journal projection is provisional until the host reconciles a freshly authorized snapshot. */
    restoreProjection(raw: unknown) {
      requireReady(); const run=parseRunProjection(raw);
      if (state.run || !sameScope(run.snapshot.scope,state.scope) || state.conversationId !== run.snapshot.conversationId) throw Error('AI projection mismatch');
      sequence++; notify({run});
    },
    beginSubmission(intentId: string,options?:AiExecutionOptions): AiCommandLease<SubmitCommand> {
      writable(); const next = prepareSubmission(state.draft, intentId,options);
      // A later attempt in the same scope must reject the earlier dispatch failure.
      sequence++; notify({ draft: next.draft });
      return Object.freeze({ token: sequence, command: next.command });
    },
    settleSubmission(token: number, receipt: unknown): boolean {
      if (!accepts(token)) return false; notify({ draft: settleSubmission(state.draft, receipt) }); return true;
    },
    installRun(token: number, raw: unknown): boolean {
      if (!accepts(token)) return false;
      const run = createRunProjection(raw), snapshot = run.snapshot;
      if (!sameScope(snapshot.scope,state.scope) || state.conversationId && snapshot.conversationId !== state.conversationId || state.run && (!terminal(state.run.snapshot.status) || state.run.sync !== 'current' || state.run.snapshot.runId === snapshot.runId)) throw Error('AI run mismatch');
      if (state.draft.text || state.draft.attachments?.length || state.draft.status === 'submitting' || state.draft.status === 'outcome-unknown') throw Error('AI submission must reconcile first');
      sequence++; notify({ conversationId: snapshot.conversationId, draft: createDraft(state.scope,snapshot.conversationId), run }); return true;
    },
    currentToken: () => sequence,
    receive(token: number, raw: unknown): boolean {
      if (!accepts(token) || !state.run) return false;
      const result = applyEvent(state.run,raw); if (result.disposition === 'scope-mismatch') return false;
      notify({ run: result.projection }); return true;
    },
    disconnect() { if (state.run) notify({ run: disconnectRun(state.run) }); },
    recover(token: number, snapshot: RunSnapshot, cancelReceipt: unknown = null, confirmationReceipt: unknown = null): boolean {
      if (!accepts(token) || !state.run) return false;
      notify({ run: recoverRun(state.run,snapshot,cancelReceipt,confirmationReceipt) }); return true;
    },
    beginCancel(intentId: string): AiCommandLease<CancelCommand> {
      requireReady(); const next = requestCancellation(state.run,intentId); notify({ run: next.projection }); return Object.freeze({ token: sequence, command: next.command });
    },
    beginConfirmation(decision: 'approve' | 'reject', now: number): AiCommandLease<ConfirmationCommand> {
      requireReady(); const next = prepareConfirmation(state.run,decision,now); notify({ run: next.projection }); return Object.freeze({ token: sequence, command: next.command });
    },
    unknown(token: number, kind: 'submit' | 'cancel' | 'confirmation'): boolean {
      if (!accepts(token)) return false;
      if (kind === 'submit') {
        const draft=state.draft; notify({ draft: settleSubmission(draft,{ schemaVersion:1,scope:state.scope,intentId:draft.intentId,draftVersion:draft.version,outcome:'unknown' }) });
      } else notify({ run: kind === 'cancel' ? cancellationOutcomeUnknown(state.run) : confirmationOutcomeUnknown(state.run) });
      return true;
    },
    beginHistory() { requireReady(); const token=++historySequence; notify({ historyStatus:'loading' }); return Object.freeze({token,scopeToken:sequence}); },
    settleHistory(lease: {readonly token:number;readonly scopeToken:number}, raw: readonly unknown[] | null): boolean {
      if (!accepts(lease.scopeToken) || lease.token!==historySequence) return false;
      if (raw === null) { notify({ historyStatus:'unavailable' }); return true; }
      if (raw.length>100) throw Error('AI history page too large');
      const history=raw.map(parseConversation);
      if (history.some(row=>!sameScope(row.scope,state.scope)) || new Set(history.map(row=>row.id)).size!==history.length) throw Error('AI history scope mismatch');
      notify({ history:Object.freeze(history),historyStatus:'ready' }); return true;
    },
    dispose() { sequence++; state=Object.freeze({...state,draft:createDraft(state.scope),run:null,history:Object.freeze([]),access:'denied'}); disposed=true; for(const cb of listeners)cb(); listeners.clear(); },
  };
  return Object.freeze(controller);
}
export type AiController = ReturnType<typeof createAiController>;
export {createAiSession,type AiSession,type AiSessionAdapter,type AiSessionJournal,type AiSessionState,type AiDiscussion,type AiHistoryEntry} from './session.js';

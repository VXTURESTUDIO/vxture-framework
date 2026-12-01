import assert from 'node:assert/strict';
import test from 'node:test';
const ai = await import(process.env.AI_CONTRACT_ENTRY ?? '../packages/ai-framework/dist/contracts/index.js');
const scope = { productId: 'product-a', deploymentId: 'beta-a', plane: 'customer', key: 'opaque-a', generation: 1 };
const snapshot = (extra = {}) => ({ schemaVersion: 1, scope, conversationId: 'conversation-a', runId: 'run-a', revision: 1, status: 'queued', lastSeq: 0, cursor: null, modelCompleted: false, cancellation: 'none', confirmation: null, messages: [], artifacts: [], ...extra });
const event = (seq, type, payload, extra = {}) => ({ schemaVersion: 1, scope, conversationId: 'conversation-a', runId: 'run-a', eventId: 'event-' + seq, seq, revision: seq + 1, cursor: 'cursor-' + seq, occurredAt: 1000 + seq, type, payload, ...extra });
const running = () => ai.applyEvent(ai.createRunProjection(snapshot()), event(1, 'run.status', { status: 'running' })).projection;
const confirmation = (extra = {}) => ({ id: 'confirm-a', operationId: 'tool-operation-a', version: 1, intentId: 'confirm-intent-a', expiresAt: 2000, summary: 'Publish the reviewed artifact', state: 'pending', ...extra });
const awaiting = () => ai.applyEvent(running(), event(2, 'confirmation.required', confirmation())).projection;

test('scope is immutable, opaque and distinct for customer/workforce without workspace', () => {
  const source = { ...scope }; const parsed = ai.parseScope(source); source.key = 'mutated';
  assert.equal(parsed.key, scope.key); assert.ok(Object.isFrozen(parsed));
  assert.equal(ai.parseScope({ ...scope, plane: 'workforce' }).plane, 'workforce');
  for (const field of ['productId', 'deploymentId', 'plane', 'key', 'generation']) {
    const next = { ...scope, [field]: field === 'generation' ? 2 : field === 'plane' ? 'workforce' : 'different' };
    assert.equal(ai.sameScope(parsed, ai.parseScope(next)), false);
  }
  for (const extra of [{ workspaceId: 'x' }, { token: 'secret' }, { permission: 'all' }, { actorId: 'someone' }]) assert.throws(() => ai.parseScope({ ...scope, ...extra }), ai.AiContractError);
});
test('parsers reject coercion, unknown schema, unknown keys, getters and unsafe numbers', () => {
  for (const generation of [0, -1, NaN, Infinity, 1.5, '1', Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => ai.parseScope({ ...scope, generation }));
  assert.throws(() => ai.parseScope(Object.assign(Object.create({ hidden: true }), scope)));
  let invoked = false; const raw = { ...scope }; Object.defineProperty(raw, 'key', { get() { invoked = true; return 'secret'; }, enumerable: true });
  assert.throws(() => ai.parseScope(raw)); assert.equal(invoked, false);
  assert.throws(() => ai.parseRunSnapshot(snapshot({ schemaVersion: 2 })));
  assert.throws(() => ai.parseRunSnapshot(snapshot({ secret: 'value' })));
  assert.throws(() => ai.parseScope({ ...scope, key: 'https://untrusted.example/x' }));
});
test('conversation/message/artifact entities are bounded and cannot carry arbitrary executable data', () => {
  const conversation = ai.parseConversation({ schemaVersion: 1, scope, id: 'c', revision: 1, title: 'Draft', updatedAt: 1000 });
  assert.ok(Object.isFrozen(conversation));
  const message = { id: 'm', revision: 1, role: 'assistant', state: 'streaming', text: '<script>untrusted text</script>' };
  assert.equal(ai.parseMessage(message).text, message.text);
  assert.throws(() => ai.parseMessage({ ...message, html: '<script/>' }));
  assert.throws(() => ai.parseMessage({ ...message, text: 'x'.repeat(32769) }));
  assert.throws(() => ai.parseArtifact({ id: 'a', revision: 1, state: 'ready', title: 'Result', reference: null }));
  assert.throws(() => ai.parseArtifact({ id: 'a', revision: 1, state: 'ready', title: 'Result', reference: 'https://example.test' }));
  assert.equal(ai.parseArtifact({ id: 'a', revision: 1, state: 'partial', title: 'Result', reference: 'opaque-artifact-ref' }).state, 'partial');
});
test('model completion does not complete a run; explicit authority terminal event is required', () => {
  const p = running(); const completed = ai.applyEvent(p, event(2, 'model.completed', {}));
  assert.equal(completed.disposition, 'applied'); assert.equal(completed.projection.snapshot.status, 'running');
  assert.equal(completed.projection.snapshot.modelCompleted, true);
  const success = ai.applyEvent(completed.projection, event(3, 'run.status', { status: 'succeeded' }));
  assert.equal(success.projection.snapshot.status, 'succeeded');
  assert.equal(ai.applyEvent(success.projection, event(4, 'run.status', { status: 'running' })).disposition, 'recovery-required');
  assert.equal(p.snapshot.modelCompleted, false);
});
test('ordered events reject gaps and freeze progress until explicit reconciliation', () => {
  const p = running(), gap = ai.applyEvent(p, event(3, 'model.completed', {}));
  assert.equal(gap.disposition, 'recovery-required'); assert.equal(gap.projection.snapshot.lastSeq, 1);
  assert.equal(ai.applyEvent(gap.projection, event(2, 'model.completed', {})).disposition, 'recovery-required');
  const restored = ai.recoverRun(gap.projection, snapshot({ revision: 5, lastSeq: 4, cursor: 'cursor-4', status: 'running' }));
  assert.equal(restored.sync, 'current'); assert.equal(ai.applyEvent(restored, event(5, 'model.completed', {})).disposition, 'applied');
});
test('exact recent duplicates are idempotent; event-ID, sequence or payload conflicts require recovery', () => {
  const p = running(); const e = event(2, 'model.completed', {}), done = ai.applyEvent(p, e).projection;
  assert.equal(ai.applyEvent(done, e).disposition, 'duplicate');
  for (const changed of [event(2, 'run.status', { status: 'succeeded' }), { ...e, eventId: 'different-event' }, event(3, 'model.completed', {}, { eventId: e.eventId })]) assert.equal(ai.applyEvent(done, changed).disposition, 'recovery-required');
});
test('cross-product, deployment, plane, scope, generation, conversation and run events are discarded', () => {
  const p = running();
  for (const extra of [{ scope: { ...scope, productId: 'b' } }, { scope: { ...scope, deploymentId: 'prod' } }, { scope: { ...scope, plane: 'workforce' } }, { scope: { ...scope, key: 'b' } }, { scope: { ...scope, generation: 2 } }, { runId: 'b' }, { conversationId: 'b' }]) {
    const result = ai.applyEvent(p, event(2, 'model.completed', {}, extra)); assert.equal(result.disposition, 'scope-mismatch'); assert.deepEqual(result.projection, p);
  }
});
test('old revision, repeated cursor and unknown event schemas/types never advance projection', () => {
  const p = running();
  for (const extra of [{ revision: 2 }, { cursor: 'cursor-1' }]) assert.equal(ai.applyEvent(p, event(2, 'model.completed', {}, extra)).disposition, 'recovery-required');
  for (const extra of [{ schemaVersion: 2 }, { type: 'tool.execute' }, { token: 'secret' }, { seq: '2' }]) assert.throws(() => ai.applyEvent(p, event(2, 'model.completed', {}, extra)));
});
test('message revisions, immutable roles, closed messages and aggregate budgets are enforced', () => {
  let p = running(); const message = { id: 'm', revision: 1, role: 'assistant', state: 'streaming', text: 'hello' };
  p = ai.applyEvent(p, event(2, 'message.upsert', message)).projection;
  for (const payload of [{ ...message }, { ...message, revision: 2, role: 'system' }]) assert.equal(ai.applyEvent(p, event(3, 'message.upsert', payload)).disposition, 'recovery-required');
  p = ai.applyEvent(p, event(3, 'message.upsert', { ...message, revision: 2, state: 'complete' })).projection;
  assert.equal(ai.applyEvent(p, event(4, 'message.upsert', { ...message, revision: 3 })).disposition, 'recovery-required');
  const big = Array.from({ length: 9 }, (_, i) => ({ ...message, id: 'm-' + i, text: 'x'.repeat(32768) }));
  assert.throws(() => ai.parseRunSnapshot(snapshot({ messages: big })));
  assert.throws(() => ai.parseRunSnapshot(snapshot({ messages: [message, message] })));
});
test('artifact events preserve unknown data and monotonic revision with bounded references', () => {
  const p = running(), a = { id: 'artifact', revision: 1, state: 'processing', title: 'Plan', reference: null };
  const next = ai.applyEvent(p, event(2, 'artifact.upsert', a)).projection;
  assert.equal(next.snapshot.artifacts[0].reference, null);
  assert.equal(ai.applyEvent(next, event(3, 'artifact.upsert', a)).disposition, 'recovery-required');
  assert.equal(ai.applyEvent(next, event(3, 'artifact.upsert', { ...a, revision: 2, state: 'ready', reference: 'ref-a' })).projection.snapshot.artifacts[0].state, 'ready');
});
test('confirmation commands bind run revision, operation, version and intent; no UI approval mutates run', () => {
  const p = awaiting(); const command = ai.createConfirmationCommand(p, 'approve', 1500);
  assert.equal(command.expectedRevision, 3); assert.equal(command.confirmationVersion, 1); assert.equal(command.operationId, 'tool-operation-a');
  assert.equal(command.intentId, 'confirm-intent-a'); assert.equal(p.snapshot.status, 'awaiting-confirmation');
  assert.throws(() => ai.createConfirmationCommand(p, 'approve', 2000)); assert.throws(() => ai.createConfirmationCommand(p, 'execute', 1500));
  const resolved = ai.applyEvent(p, event(3, 'confirmation.resolved', { id: 'confirm-a', version: 1, intentId: 'confirm-intent-a', state: 'approved' })).projection;
  assert.equal(resolved.snapshot.status, 'running'); assert.equal(resolved.snapshot.confirmation.state, 'approved');
  assert.equal(ai.applyEvent(resolved, event(4, 'confirmation.required', confirmation({ id: 'confirm-b', intentId: 'confirm-intent-b' }))).disposition, 'applied');
});
test('stale/expired/incorrect confirmation outcomes cannot unblock or approve tools', () => {
  const p = awaiting(); const payload = { id: 'confirm-a', version: 1, intentId: 'confirm-intent-a', state: 'approved' };
  for (const changed of [{ ...payload, id: 'b' }, { ...payload, version: 2 }, { ...payload, intentId: 'b' }]) assert.equal(ai.applyEvent(p, event(3, 'confirmation.resolved', changed)).disposition, 'recovery-required');
  assert.equal(ai.applyEvent(p, event(3, 'confirmation.resolved', payload, { occurredAt: 2000 })).disposition, 'recovery-required');
  assert.throws(() => ai.parseEvent(event(2, 'confirmation.required', confirmation({ expiresAt: 1000 }))));
  assert.throws(() => ai.parseRunSnapshot(snapshot({ status: 'awaiting-confirmation' })));
  assert.equal(ai.applyEvent(p, event(3, 'confirmation.required', confirmation())).disposition, 'recovery-required');
});
test('cancellation request, authority acceptance and final cancellation are independent', () => {
  const p = running(), requested = ai.requestCancellation(p, 'cancel-a');
  assert.equal(requested.projection.snapshot.status, 'running'); assert.equal(requested.projection.cancelRequest, 'requested'); assert.equal(requested.projection.snapshot.cancellation, 'none');
  assert.throws(() => ai.requestCancellation(requested.projection, 'cancel-b'));
  const accepted = ai.applyEvent(requested.projection, event(2, 'cancel.accepted', { intentId: 'cancel-a' })).projection;
  assert.equal(accepted.snapshot.status, 'cancelling');
  const raced = ai.applyEvent(accepted, event(3, 'run.status', { status: 'succeeded' })); assert.equal(raced.projection.snapshot.status, 'succeeded');
  assert.equal(ai.applyEvent(p, event(2, 'cancel.accepted', { intentId: 'cancel-a' })).disposition, 'recovery-required');
});
test('disconnect does not cancel and unknown cancellation cannot be automatically retried', () => {
  const p = running(), disconnected = ai.disconnectRun(p);
  assert.equal(disconnected.snapshot.status, 'running'); assert.equal(disconnected.snapshot.cancellation, 'none');
  assert.throws(() => ai.requestCancellation(disconnected, 'cancel-a'));
  const requested = ai.requestCancellation(p, 'cancel-a').projection, unknown = ai.cancellationOutcomeUnknown(requested);
  assert.equal(unknown.sync, 'recovery-required'); assert.throws(() => ai.requestCancellation(unknown, 'cancel-b'));
  assert.throws(() => ai.recoverRun(unknown, p.snapshot));
  assert.throws(() => ai.recoverRun(unknown, p.snapshot, { intentId: 'other', outcome: 'not-accepted' }));
  assert.equal(ai.recoverRun(unknown, p.snapshot, { intentId: 'cancel-a', outcome: 'unknown' }).sync, 'recovery-required');
  assert.equal(ai.recoverRun(unknown, p.snapshot, { intentId: 'cancel-a', outcome: 'not-accepted' }).cancelRequest, 'none');
  assert.equal(ai.recoverRun(disconnected, p.snapshot).sync, 'current');
  assert.equal(ai.createRunProjection(snapshot({ status: 'running', cancellation: 'outcome-unknown' })).sync, 'recovery-required');
  assert.equal(ai.applyEvent(p, event(2, 'run.status', { status: 'cancelling' })).disposition, 'recovery-required');
});
test('unknown run outcome is reconciled only by snapshot, never by a fresh stream event', () => {
  const p = ai.applyEvent(running(), event(2, 'run.status', { status: 'outcome-unknown' })).projection;
  assert.equal(p.sync, 'recovery-required');
  assert.equal(ai.applyEvent(p, event(3, 'run.status', { status: 'succeeded' })).disposition, 'recovery-required');
  const recovered = ai.recoverRun(p, snapshot({ status: 'succeeded', revision: 4, lastSeq: 3, cursor: 'cursor-3' }));
  assert.equal(recovered.snapshot.status, 'succeeded');
});
test('recovery rejects scope mismatch, sequence rollback, equal-version mutation and terminal resurrection', () => {
  const p = running();
  for (const next of [snapshot(), snapshot({ scope: { ...scope, generation: 2 }, revision: 4, lastSeq: 3, cursor: 'c3', status: 'running' }), snapshot({ revision: 2, lastSeq: 1, cursor: 'cursor-1', status: 'failed' })]) assert.throws(() => ai.recoverRun(p, next));
  const terminal = ai.applyEvent(p, event(2, 'run.status', { status: 'succeeded' })).projection;
  assert.throws(() => ai.recoverRun(terminal, snapshot({ status: 'running', revision: 5, lastSeq: 4, cursor: 'c4' })));
});
test('same-scope draft restores while product/deployment/plane/generation changes clear content', () => {
  const p = ai.editDraft(ai.createDraft(scope), 'private draft');
  assert.equal(ai.enterDraftScope(p, scope).text, p.text);
  for (const next of [{ ...scope, productId: 'b' }, { ...scope, deploymentId: 'prod' }, { ...scope, plane: 'workforce' }, { ...scope, generation: 2 }, { ...scope, key: 'b' }]) assert.equal(ai.enterDraftScope(p, next).text, '');
  assert.throws(() => ai.prepareSubmission(ai.staleDraft(p), 'send-a'));
});
test('explicit submission cannot resend or edit while pending/unknown; receipts bind scope/version/intent', () => {
  const p = ai.editDraft(ai.createDraft(scope, 'conversation-a'), 'question'); const submitted = ai.prepareSubmission(p, 'send-a');
  assert.equal(submitted.command.text, 'question'); assert.equal(p.status, 'draft');
  const receipt = { schemaVersion: 1, scope, intentId: 'send-a', draftVersion: 2, outcome: 'unknown' };
  const unknown = ai.settleSubmission(submitted.draft, receipt); assert.equal(unknown.text, 'question');
  for (const draft of [submitted.draft, unknown]) { assert.throws(() => ai.prepareSubmission(draft, 'send-b')); assert.throws(() => ai.editDraft(draft, 'retry')); }
  for (const changed of [{ ...receipt, intentId: 'b' }, { ...receipt, draftVersion: 3 }, { ...receipt, scope: { ...scope, generation: 2 } }]) assert.throws(() => ai.settleSubmission(unknown, changed));
  const committed = ai.settleSubmission(unknown, { ...receipt, outcome: 'committed' }); assert.equal(committed.text, '');
  const failed = ai.settleSubmission(unknown, { ...receipt, outcome: 'not-committed' }); assert.equal(failed.status, 'failed'); assert.equal(ai.prepareSubmission(failed, 'send-b').command.intentId, 'send-b');
});
test('every run transition has an explicit allowlist; terminal and unknown states do not self-resolve', () => {
  const expected = { queued: ['running', 'cancelling', 'failed', 'cancelled', 'outcome-unknown'], running: ['awaiting-confirmation', 'cancelling', 'succeeded', 'partial', 'failed', 'cancelled', 'outcome-unknown'], 'awaiting-confirmation': ['running', 'cancelling', 'failed', 'cancelled', 'outcome-unknown'], cancelling: ['cancelled', 'succeeded', 'partial', 'failed', 'outcome-unknown'], succeeded: [], partial: [], failed: [], cancelled: [], 'outcome-unknown': [] };
  for (const from of ai.RUN_STATUSES) for (const to of ai.RUN_STATUSES) assert.equal(ai.canTransition(from, to), expected[from].includes(to), from + ' -> ' + to);
  assert.equal(ai.canTransition('toString', 'running'), false);
});
test('submission/cancel/confirmation command parsers reject credential and authority selectors', () => {
  const pending = awaiting(), cancel = ai.requestCancellation(running(), 'cancel-a').command;
  const confirm = ai.createConfirmationCommand(pending, 'approve', 1500);
  const submit = ai.prepareSubmission(ai.editDraft(ai.createDraft(scope), 'question'), 'send-a').command;
  for (const [parse, command] of [[ai.parseCancelCommand, cancel], [ai.parseConfirmationCommand, confirm], [ai.parseSubmitCommand, submit]]) {
    assert.deepEqual(parse(command), command);
    for (const extra of [{ token: 'secret' }, { authorization: 'all' }, { actorId: 'other' }, { workspaceId: 'other' }]) assert.throws(() => parse({ ...command, ...extra }));
    assert.throws(() => parse({ ...command, intentId: '' }));
  }
});
test('confirmation refresh needs a new intent and cannot change operation behind a stable ID', () => {
  const p = awaiting();
  for (const c of [confirmation({ version: 2 }), confirmation({ version: 2, intentId: 'new-intent', operationId: 'other-tool' })]) assert.equal(ai.applyEvent(p, event(3, 'confirmation.required', c)).disposition, 'recovery-required');
  const updated = ai.applyEvent(p, event(3, 'confirmation.required', confirmation({ version: 2, intentId: 'new-intent' })));
  assert.equal(updated.disposition, 'applied'); assert.equal(ai.createConfirmationCommand(updated.projection, 'approve', 1500).intentId, 'new-intent');
});
test('artifact readiness cannot regress to draft on the live event stream', () => {
  const a = { id: 'a', revision: 1, state: 'ready', title: 'Result', reference: 'ref' };
  const p = ai.applyEvent(running(), event(2, 'artifact.upsert', a)).projection;
  assert.equal(ai.applyEvent(p, event(3, 'artifact.upsert', { ...a, revision: 2, state: 'draft' })).disposition, 'recovery-required');
});
test('bounded duplicate window requires reconciliation for older unverifiable replay', () => {
  let p = running(); const first = event(1, 'run.status', { status: 'running' });
  for (let seq = 2; seq < 22; seq++) p = ai.applyEvent(p, event(seq, 'artifact.upsert', { id: 'artifact', revision: seq, state: 'processing', title: 'Building', reference: null })).projection;
  assert.equal(p.recent.length, 16); assert.equal(ai.applyEvent(p, first).disposition, 'recovery-required');
});
test('projection history cannot inject another scope or rewrite its latest cursor', () => {
  const p = running();
  assert.throws(() => ai.parseRunProjection({ ...p, recent: [{ ...p.recent[0], scope: { ...scope, key: 'b' } }] }));
  assert.throws(() => ai.parseRunProjection({ ...p, snapshot: { ...p.snapshot, cursor: 'different' } }));
});
test('confirmation submitting/unknown cannot resend and reconciliation must bind the original intent', () => {
  const p = awaiting(), submitting = ai.prepareConfirmation(p, 'approve', 1500).projection;
  assert.equal(submitting.confirmationRequest, 'submitting'); assert.throws(() => ai.prepareConfirmation(submitting, 'approve', 1500));
  const unknown = ai.confirmationOutcomeUnknown(submitting);
  assert.throws(() => ai.prepareConfirmation(unknown, 'approve', 1500)); assert.throws(() => ai.recoverRun(unknown, p.snapshot));
  assert.throws(() => ai.recoverRun(unknown, p.snapshot, null, { intentId: 'different', outcome: 'not-committed' }));
  assert.equal(ai.recoverRun(unknown, p.snapshot, null, { intentId: 'confirm-intent-a', outcome: 'unknown' }).sync, 'recovery-required');
  const recovered = ai.recoverRun(unknown, p.snapshot, null, { intentId: 'confirm-intent-a', outcome: 'not-committed' });
  assert.equal(recovered.confirmationRequest, 'none');
  const resolved = ai.applyEvent(submitting, event(3, 'confirmation.resolved', { id: 'confirm-a', version: 1, intentId: 'confirm-intent-a', state: 'approved' })).projection;
  assert.equal(resolved.confirmationRequest, 'none'); assert.equal(resolved.snapshot.status, 'running');
});

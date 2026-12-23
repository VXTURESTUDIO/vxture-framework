import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertApprovalProtection, assertReleaseReady, assertReviewedCommit } from '../scripts/release/policy.mjs';
const policy = { ...JSON.parse(readFileSync('release-policy.json', 'utf8')), approvalMode: 'independent' };
const repo = { full_name: policy.repository, private: true, default_branch: 'main' };
const env = { name: 'package-release', can_admins_bypass: false, deployment_branch_policy: { protected_branches: true }, protection_rules: [{ type: 'required_reviewers', prevent_self_review: true, reviewers: [{ type: 'User', reviewer: { id: 163819449 } }] }] };
const branch = { enforce_admins: { enabled: true }, allow_force_pushes: { enabled: false }, required_pull_request_reviews: { required_approving_review_count: 1 }, required_status_checks: { contexts: ['quality-gate'] } };
test('protected private release configuration passes policy evaluation', () => assertApprovalProtection(policy, repo, env, branch));
test('unprotected environment created by unsupported Free plan fails closed', () => assert.throws(() => assertApprovalProtection(policy, repo, { ...env, protection_rules: [] }, branch), /Required reviewers/));
test('missing expected human reviewer fails', () => assert.throws(() => assertApprovalProtection(policy, repo, { ...env, protection_rules: [{ type: 'required_reviewers', prevent_self_review: true, reviewers: [] }] }, branch), /human reviewer/));
test('admin approval bypass fails', () => assert.throws(() => assertApprovalProtection(policy, repo, { ...env, can_admins_bypass: true }, branch), /bypass/));
test('self approval allowed by environment fails', () => {
  const copy = structuredClone(env);
  copy.protection_rules[0].prevent_self_review = false;
  assert.throws(() => assertApprovalProtection(policy, repo, copy, branch), /self review/);
});
test('unprotected main fails', () => assert.throws(() => assertApprovalProtection(policy, repo, env, {}), /PR approval/));
test('missing quality gate fails', () => assert.throws(() => assertApprovalProtection(policy, repo, env, { ...branch, required_status_checks: {} }), /required check/));
test('changing repository visibility fails', () => assert.throws(() => assertApprovalProtection(policy, { ...repo, private: false }, env, branch), /Private/));
test('wrong product repository cannot reuse release protection', () => assert.throws(() => assertApprovalProtection(policy, { ...repo, full_name: 'other/framework' }, env, branch), /Wrong repository/));
test('bootstrap is not publishable even with a hypothetical approval', () => assert.throws(() => assertReleaseReady({ ...policy, stage: 'planned' }, []), /not approved/));
test('missing implementation evidence cannot be replaced by setting ready', () => assert.throws(() => assertReleaseReady({ ...policy, stage: 'ready', readiness: { ...policy.readiness, frameworkImplementation: false } }, []), /Missing release acceptance/));
test('private package cannot publish even when readiness flags are set', () => {
  const ready = { ...policy, stage: 'ready', readiness: Object.fromEntries(Object.keys(policy.readiness).map(key => [key, true])) };
  const packages = policy.packages.map(item => ({
    ...JSON.parse(readFileSync(`${item.directory}/package.json`, 'utf8')), version: '1.2.3', private: true,
  }));
  assert.throws(() => assertReleaseReady(ready, packages), /Private bootstrap/);
});

const releaseSha = 'a'.repeat(40), headSha = 'b'.repeat(40);
const pr = { merged: true, state: 'closed', base: { ref: 'main', repo: { full_name: policy.repository } },
  merge_commit_sha: releaseSha, head: { sha: headSha }, user: { id: 2 }, merged_at: '2026-12-01T01:00:00Z' };
const approval = { id: 1, state: 'APPROVED', user: { id: policy.reviewerIds[0], type: 'User' },
  commit_id: headSha, submitted_at: '2026-12-01T00:00:00Z' };
test('exact merged commit and independent head approval pass', () => assertReviewedCommit(policy, releaseSha, pr, [approval]));
const reviewFailures = [
  ['no approval', () => []],
  ['old head approval', () => [{ ...approval, commit_id: 'c'.repeat(40) }]],
  ['bot approval', () => [{ ...approval, user: { ...approval.user, type: 'Bot' } }]],
  ['unconfigured reviewer', () => [{ ...approval, user: { id: 3, type: 'User' } }]],
  ['post merge approval', () => [{ ...approval, submitted_at: '2026-12-02T00:00:00Z' }]],
  ['dismissed approval', () => [approval, { ...approval, id: 2, state: 'DISMISSED' }]],
  ['outstanding changes', () => [approval, { ...approval, id: 2, state: 'CHANGES_REQUESTED', user: { id: 4, type: 'User' } }]],
  ['incomplete review list', () => Array.from({ length: 100 }, (_, i) => ({ ...approval, id: i + 1 }))],
];
for (const [name, make] of reviewFailures) test(name, () => assert.throws(() => assertReviewedCommit(policy, releaseSha, pr, make())));
test('PR author cannot self approve', () => assert.throws(() => assertReviewedCommit(policy, releaseSha, { ...pr, user: approval.user }, [approval])));
test('different release commit cannot borrow approval', () => assert.throws(() => assertReviewedCommit(policy, 'c'.repeat(40), pr, [approval])));
test('open PR cannot release', () => assert.throws(() => assertReviewedCommit(policy, releaseSha, { ...pr, merged: false }, [approval])));
test('comment does not silently dismiss an approval', () => assertReviewedCommit(policy, releaseSha, pr, [approval, { ...approval, id: 2, state: 'COMMENTED' }]));

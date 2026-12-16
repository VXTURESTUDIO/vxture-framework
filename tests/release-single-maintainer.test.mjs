import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { assertApprovalProtection, assertReviewedCommit, assertSuccessfulChecks } from '../scripts/release/policy.mjs';
const policy = JSON.parse(await readFile('release-policy.json', 'utf8')), owner = { id: 163819449, type: 'User', login: 'stonesmoker' };
const repo = { full_name: policy.repository, private: true, default_branch: 'main' }, env = { name: policy.environment, can_admins_bypass: false, deployment_branch_policy: { protected_branches: true }, protection_rules: [{ type: 'required_reviewers', prevent_self_review: false, reviewers: [{ type: 'User', reviewer: owner }] }] }, branch = { enforce_admins: { enabled: true }, allow_force_pushes: { enabled: false }, required_pull_request_reviews: { required_approving_review_count: 0 }, required_status_checks: { contexts: ['quality-gate'] } };
const sha = 'a'.repeat(40), pr = { state: 'closed', merged: true, base: { ref: 'main', repo: { full_name: policy.repository } }, merge_commit_sha: sha, head: { sha: 'b'.repeat(40) }, user: owner, merged_by: owner };
test('explicit single-maintainer permits own merged PR without a fictional second review; human release approval remains required', () => {
  assert.equal(policy.approvalMode, 'single-maintainer'); assertApprovalProtection(policy, repo, env, branch); assertReviewedCommit(policy, sha, pr, []);
});
for (const [name, change] of [
  ['missing reviewer', x => { x.environment.protection_rules = []; }],
  ['admin bypass', x => { x.environment.can_admins_bypass = true; }],
  ['foreign reviewer', x => { x.environment.protection_rules[0].reviewers[0].reviewer.id = 2; }],
  ['self review prevention deadlock', x => { x.environment.protection_rules[0].prevent_self_review = true; }],
  ['absent PR rule', x => { delete x.branch.required_pull_request_reviews; }],
  ['force pushes', x => { x.branch.allow_force_pushes.enabled = true; }],
  ['PR bypass actors', x => { x.branch.required_pull_request_reviews.bypass_pull_request_allowances = { users: [owner] }; }],
  ['missing CI', x => { x.branch.required_status_checks.contexts = []; }],
]) test('single-maintainer rejects ' + name, () => { const x = structuredClone({ environment: env, branch }); change(x); assert.throws(() => assertApprovalProtection(policy, repo, x.environment, x.branch)); });
test('single-maintainer refuses foreign/bot source, other commits and unresolved requested changes', () => {
  assert.throws(() => assertReviewedCommit(policy, sha, { ...pr, merged_by: { id: 2, type: 'User' } }, []));
  assert.throws(() => assertReviewedCommit(policy, sha, { ...pr, user: { ...owner, type: 'Bot' } }, []));
  assert.throws(() => assertReviewedCommit(policy, 'c'.repeat(40), pr, []));
  assert.throws(() => assertReviewedCommit(policy, sha, pr, [{ id: 1, user: owner, state: 'CHANGES_REQUESTED' }]));
  assert.throws(() => assertSuccessfulChecks(policy, sha, { total_count: 1, check_runs: [{ id: 1, name: 'quality-gate', head_sha: sha, status: 'completed', conclusion: 'skipped' }] }));
});

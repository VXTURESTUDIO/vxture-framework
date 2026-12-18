import assert from 'node:assert/strict';
import { RELEASE_ACCEPTANCE, selectReleasePackages } from './matrix.mjs';
import { releaseProfile, assertChannelVersion } from './channels.mjs';

function singleMaintainer(policy) {
  const mode = policy.approvalMode ?? 'independent';
  assert.ok(['independent', 'single-maintainer'].includes(mode), 'Unknown approval mode');
  if (mode === 'single-maintainer') assert.ok(policy.reviewerIds?.length === 1 && Number.isSafeInteger(policy.reviewerIds[0]), 'Exactly one human maintainer required');
  return mode === 'single-maintainer';
}

export function assertApprovalProtection(policy, repository, environment, branch) {
  const single = singleMaintainer(policy);
  assert.equal(repository.full_name.toLowerCase(), policy.repository.toLowerCase(), 'Wrong repository');
  assert.equal(repository.private, true, 'Private visibility is required');
  assert.equal(repository.default_branch, 'main', 'Unexpected default branch');
  assert.equal(environment.name, policy.environment, 'Wrong approval environment');
  const review = environment.protection_rules?.find(rule => rule.type === 'required_reviewers');
  assert.ok(review, 'Required reviewers protection is missing; publication is blocked');
  assert.equal(review.prevent_self_review, !single, 'Release self review setting differs from explicit approval mode');
  for (const id of policy.reviewerIds) {
    assert.ok(review.reviewers?.some(entry => entry.type === 'User' && entry.reviewer?.id === id), 'Required human reviewer missing');
  }
  if (single) assert.deepEqual(review.reviewers?.map(entry => entry.reviewer?.id), policy.reviewerIds, 'Only configured maintainer may approve release');
  assert.equal(environment.can_admins_bypass, false, 'Admin approval bypass must be disabled');
  assert.equal(environment.deployment_branch_policy?.protected_branches, true, 'Release must require a protected branch');
  if (single) assert.equal(branch.required_pull_request_reviews?.required_approving_review_count, 0, 'Single-maintainer main still requires PR with zero mandatory reviews');
  else assert.ok(branch.required_pull_request_reviews?.required_approving_review_count >= 1, 'Main must require human PR approval');
  assert.equal(branch.enforce_admins?.enabled, true, 'Main protection must apply to admins');
  assert.equal(branch.allow_force_pushes?.enabled, false, 'Main must prohibit force pushes');
  const bypass = branch.required_pull_request_reviews?.bypass_pull_request_allowances;
  for (const actors of Object.values(bypass ?? {})) {
    assert.ok(Array.isArray(actors) && actors.length === 0, 'Main must not allow PR bypass actors');
  }
  const checks = new Set([...(branch.required_status_checks?.contexts ?? []), ...(branch.required_status_checks?.checks ?? []).map(item => item.context)]);
  for (const name of policy.requiredChecks) assert.ok(checks.has(name), `Missing required check: ${name}`);
}

export function assertReviewedCommit(policy, sha, pr, reviews) {
  const single = singleMaintainer(policy);
  assert.match(sha, /^[a-f0-9]{40}$/);
  assert.equal(pr.merged, true, 'Release commit must belong to a merged PR');
  assert.equal(pr.state, 'closed');
  assert.equal(pr.base?.repo?.full_name?.toLowerCase(), policy.repository.toLowerCase());
  assert.equal(pr.base?.ref, 'main');
  assert.equal(pr.merge_commit_sha, sha, 'PR must account for the exact release commit');
  assert.match(pr.head?.sha, /^[a-f0-9]{40}$/);
  assert.ok(Number.isSafeInteger(pr.user?.id), 'Missing PR author');
  assert.ok(Array.isArray(reviews) && reviews.length < 100, 'Incomplete review pagination is blocked');
  const latest = new Map();
  for (const review of [...reviews].sort((a, b) => a.id - b.id)) {
    assert.ok(Number.isSafeInteger(review.id) && Number.isSafeInteger(review.user?.id), 'Invalid review identity');
    // Comments do not dismiss an earlier approval; dismissed reviews do.
    if (['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) latest.set(review.user.id, review);
  }
  const blocking = [...latest.values()].some(review => review.state === 'CHANGES_REQUESTED');
  assert.equal(blocking, false, 'Outstanding requested changes block release');
  if (single) {
    for (const actor of [pr.user, pr.merged_by]) assert.ok(actor?.type === 'User' && actor.id === policy.reviewerIds[0], 'Single-maintainer PR source and merge must belong to the configured human');
    return;
  }
  const approval = [...latest.values()].some(review => review.state === 'APPROVED'
    && review.user.type === 'User' && review.user.id !== pr.user.id
    && policy.reviewerIds.includes(review.user.id) && review.commit_id === pr.head.sha
    && Date.parse(review.submitted_at) <= Date.parse(pr.merged_at));
  assert.ok(approval, 'Exact PR head requires approval by a configured independent human reviewer before merge');
}

export function assertSuccessfulChecks(policy, sha, result) {
  assert.ok(Array.isArray(result.check_runs) && Number.isSafeInteger(result.total_count) && result.total_count === result.check_runs.length && result.total_count <= 100, 'Incomplete check pagination is blocked');
  for (const name of policy.requiredChecks) {
    const latest = result.check_runs.filter(item => item.name === name).sort((a, b) => b.id - a.id)[0];
    assert.equal(latest?.head_sha, sha, 'Required check belongs to another commit: ' + name);
    assert.equal(latest?.status, 'completed', 'Required check is not completed: ' + name);
    assert.equal(latest?.conclusion, 'success', 'Required check is not successful: ' + name);
  }
}

export function assertAcceptanceRun(policy, sha, run, channel = 'stable', selection = 'all') {
  assert.equal(run.repository?.full_name?.toLowerCase(), policy.repository.toLowerCase(), 'Acceptance run belongs to another repository');
  assert.equal(run.head_repository?.full_name?.toLowerCase(), policy.repository.toLowerCase(), 'Fork acceptance is not release evidence');
  assert.equal(run.head_sha, sha, 'Acceptance run belongs to another commit');
  assert.equal(run.head_branch, 'main', 'Acceptance must run against main');
  assert.equal(run.path, releaseProfile(channel, selection).workflow, 'Unexpected acceptance workflow');
  assert.equal(run.status, 'completed', 'Acceptance workflow is incomplete');
  assert.equal(run.conclusion, 'success', 'Acceptance workflow did not pass');
}

export function assertFrameworkDryRun(policy, sha, run, jobs) {
  assert.equal(run.repository?.full_name?.toLowerCase(), policy.repository.toLowerCase());
  assert.equal(run.head_repository?.full_name?.toLowerCase(), policy.repository.toLowerCase());
  assert.equal(run.head_sha, sha, 'Preparation belongs to another commit');
  assert.equal(run.head_branch, 'main');
  assert.equal(run.path, '.github/workflows/release.yml');
  assert.equal(run.event, 'workflow_dispatch');
  assert.equal(run.status, 'completed');
  assert.equal(run.conclusion, 'success');
  assert.equal(jobs.total_count, 2, 'Expected exactly two preparation workflow jobs');
  assert.equal(jobs.jobs?.length, 2, 'Incomplete preparation jobs');
  assert.ok(jobs.jobs.some(job => job.name === 'prepare' && job.conclusion === 'success'));
  assert.ok(jobs.jobs.some(job => job.name === 'publish' && job.conclusion === 'skipped'));
}

export function assertReleaseReady(policy, packages, channel = 'stable', selection = 'all') {
  const profile = releaseProfile(channel, selection), approval = channel === 'rc' ? policy.prerelease : policy;
  assert.equal(approval?.stage, 'ready', 'Framework implementation is not approved for release');
  assert.deepEqual(Object.keys(approval.readiness).sort(), [...profile.acceptance].sort(), 'Release evidence matrix is incomplete');
  for (const [key, value] of Object.entries(approval.readiness)) assert.equal(value, true, `Missing release acceptance: ${key}`);
  return assertPackablePackages(policy, packages, channel, selection);
}

function assertPackablePackages(policy, packages, channel, selection) {
  const selected = selectReleasePackages(policy, packages, selection);
  assert.equal(packages.length, policy.packages.length, 'Package matrix differs');
  for (const [index, manifest] of packages.entries()) {
    assert.equal(manifest.name, policy.packages[index].name, 'Unexpected package identity');
    if (!selected.some(item => item.name === manifest.name)) continue;
    assert.notEqual(manifest.private, true, 'Private bootstrap packages cannot publish');
    assert.match(manifest.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/, 'Invalid version');
    assert.notEqual(manifest.version, '0.0.0', 'Bootstrap version cannot publish');
    assertChannelVersion(manifest.version, channel);
    assert.equal(manifest.publishConfig?.registry, 'https://npm.pkg.github.com');
    assert.ok(manifest.exports && Object.keys(manifest.exports).length, 'Public exports are missing');
  }
  return selected;
}

function assertPrivateRcPreparation(policy, packages, channel, selection, env, pair) {
  assert.equal(channel, 'rc', 'Private preparation requires the RC channel');
  assert.equal(selection, pair, 'Private preparation requires the ' + (pair === 'ai' ? 'AI' : 'App') + ' package pair');
  const job = 'prepare-' + pair + '-rc';
  assert.equal(env.GITHUB_ACTIONS, 'true');
  assert.equal(env.GITHUB_EVENT_NAME, 'workflow_dispatch');
  assert.equal(env.GITHUB_REF, 'refs/heads/main');
  assert.equal(env.GITHUB_WORKFLOW_REF?.toLowerCase(),
    policy.repository.toLowerCase() + '/.github/workflows/' + job + '.yml@refs/heads/main',
    'Private preparation requires the dedicated main workflow');
  assert.equal(env.GITHUB_JOB, job);
  return assertPackablePackages(policy, packages, channel, selection);
}

export function assertPrivateAppRcPreparation(policy, packages, channel, selection, env) {
  return assertPrivateRcPreparation(policy, packages, channel, selection, env, 'app');
}

export function assertPrivateAiRcPreparation(policy, packages, channel, selection, env) {
  return assertPrivateRcPreparation(policy, packages, channel, selection, env, 'ai');
}

export function assertPrivateStablePreparation(policy, packages, channel, selection, env) {
  assert.equal(channel, 'stable');
  assert.equal(selection, 'all');
  assert.equal(env.GITHUB_ACTIONS, 'true');
  assert.equal(env.GITHUB_EVENT_NAME, 'workflow_dispatch');
  assert.equal(env.GITHUB_REF, 'refs/heads/main');
  assert.equal(env.GITHUB_WORKFLOW_REF?.toLowerCase(),
    policy.repository.toLowerCase() + '/.github/workflows/prepare-stable.yml@refs/heads/main');
  assert.equal(env.GITHUB_JOB, 'prepare-stable');
  return assertReleaseReady(policy, packages, channel, selection);
}

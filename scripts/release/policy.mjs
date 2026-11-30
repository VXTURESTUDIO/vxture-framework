import assert from 'node:assert/strict';

export function assertApprovalProtection(policy, repository, environment, branch) {
  assert.equal(repository.full_name.toLowerCase(), policy.repository.toLowerCase(), 'Wrong repository');
  assert.equal(repository.private, true, 'Private visibility is required');
  assert.equal(repository.default_branch, 'main', 'Unexpected default branch');
  assert.equal(environment.name, policy.environment, 'Wrong approval environment');
  const review = environment.protection_rules?.find(rule => rule.type === 'required_reviewers');
  assert.ok(review, 'Required reviewers protection is missing; publication is blocked');
  assert.equal(review.prevent_self_review, true, 'Release approval must prevent self review');
  for (const id of policy.reviewerIds) {
    assert.ok(review.reviewers?.some(entry => entry.type === 'User' && entry.reviewer?.id === id), 'Required human reviewer missing');
  }
  assert.equal(environment.can_admins_bypass, false, 'Admin approval bypass must be disabled');
  assert.equal(environment.deployment_branch_policy?.protected_branches, true, 'Release must require a protected branch');
  assert.ok(branch.required_pull_request_reviews?.required_approving_review_count >= 1, 'Main must require human PR approval');
  assert.equal(branch.enforce_admins?.enabled, true, 'Main protection must apply to admins');
  const checks = new Set([...(branch.required_status_checks?.contexts ?? []), ...(branch.required_status_checks?.checks ?? []).map(item => item.context)]);
  for (const name of policy.requiredChecks) assert.ok(checks.has(name), `Missing required check: ${name}`);
}

export function assertReviewedCommit(policy, sha, pr, reviews) {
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
  const approval = [...latest.values()].some(review => review.state === 'APPROVED'
    && review.user.type === 'User' && review.user.id !== pr.user.id
    && policy.reviewerIds.includes(review.user.id) && review.commit_id === pr.head.sha
    && Date.parse(review.submitted_at) <= Date.parse(pr.merged_at));
  assert.ok(approval, 'Exact PR head requires approval by a configured independent human reviewer before merge');
}

export function assertReleaseReady(policy, packages) {
  assert.equal(policy.stage, 'ready', 'Framework implementation is not approved for release');
  assert.ok(Object.keys(policy.readiness).length >= 6, 'Release evidence matrix is incomplete');
  for (const [key, value] of Object.entries(policy.readiness)) assert.equal(value, true, `Missing release acceptance: ${key}`);
  assert.equal(packages.length, policy.packages.length, 'Package matrix differs');
  for (const [index, manifest] of packages.entries()) {
    assert.equal(manifest.name, policy.packages[index].name, 'Unexpected package identity');
    assert.notEqual(manifest.private, true, 'Private bootstrap packages cannot publish');
    assert.match(manifest.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/, 'Invalid version');
    assert.notEqual(manifest.version, '0.0.0', 'Bootstrap version cannot publish');
    assert.equal(manifest.publishConfig?.registry, 'https://npm.pkg.github.com');
    assert.ok(manifest.exports && Object.keys(manifest.exports).length, 'Public exports are missing');
  }
}

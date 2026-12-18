import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { assertApprovalProtection, assertReviewedCommit, assertAcceptanceRun, assertSuccessfulChecks } from './policy.mjs';
import { releaseTarget } from './channels.mjs';

const policy = JSON.parse(await readFile('release-policy.json', 'utf8'));
assert.equal(process.env.GITHUB_ACTIONS, 'true', 'Release must run in GitHub Actions');
assert.equal(process.env.GITHUB_EVENT_NAME, 'workflow_dispatch', 'Only an explicit dispatch may release');
assert.equal(process.env.GITHUB_REF, policy.allowedRef, 'Only main may release');
assert.equal(process.env.GITHUB_REPOSITORY?.toLowerCase(), policy.repository.toLowerCase());
assert.ok(process.env.GH_TOKEN, 'Missing GitHub API access for protection verification');
async function get(path) {
  const response = await fetch(`https://api.github.com/repos/${policy.repository}${path}`, {
    headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.ok, true, `Cannot verify release protection (HTTP ${response.status}); publication is blocked`);
  return response.json();
}
const [repository, environment, branch, main] = await Promise.all([
  get(''), get(`/environments/${policy.environment}`), get('/branches/main/protection'), get('/commits/main'),
]);
assertApprovalProtection(policy, repository, environment, branch);
assert.equal(main.sha, process.env.GITHUB_SHA, 'Main moved; prepare a fresh release');
const pullRequests = await get(`/commits/${main.sha}/pulls?per_page=100`);
assert.ok(Array.isArray(pullRequests) && pullRequests.length < 100, 'Cannot verify complete PR association');
const candidates = pullRequests.filter(pr => pr.merge_commit_sha === main.sha && pr.base?.ref === 'main');
assert.equal(candidates.length, 1, 'Release requires one unambiguous merged PR for this exact commit');
const pr = await get(`/pulls/${candidates[0].number}`);
const reviews = await get(`/pulls/${pr.number}/reviews?per_page=100`);
assertReviewedCommit(policy, main.sha, pr, reviews);
assertSuccessfulChecks(policy, main.sha, await get(`/commits/${process.env.GITHUB_SHA}/check-runs?per_page=100`));
assert.match(process.env.ACCEPTANCE_RUN_ID ?? '', /^[1-9]\d*$/, 'An exact completed acceptance run is required');
const { channel, selection } = releaseTarget();
assertAcceptanceRun(policy, main.sha, await get(`/actions/runs/${process.env.ACCEPTANCE_RUN_ID}`), channel, selection);
console.log('Release protection and reviewed main checks verified. Human approval is still required for publish.');

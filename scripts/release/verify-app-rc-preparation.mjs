import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { assertAcceptanceRun, assertReviewedCommit, assertSuccessfulChecks } from './policy.mjs';

const selection = process.env.FRAMEWORK_RELEASE_PACKAGES;
const channel = process.env.FRAMEWORK_RELEASE_CHANNEL;
assert.ok(channel === 'stable' ? selection === 'all' : channel === 'rc' && ['app', 'ai'].includes(selection));
const job = channel === 'stable' ? 'prepare-stable' : 'prepare-' + selection + '-rc';
const policy = JSON.parse(await readFile(new URL('../../release-policy.json', import.meta.url), 'utf8'));
const { GITHUB_ACTIONS, GITHUB_REPOSITORY, GITHUB_REF, GITHUB_SHA, ACCEPTANCE_RUN_ID, EXPECTED_ACCEPTANCE_RUN_ATTEMPT, GH_TOKEN } = process.env;
assert.equal(GITHUB_ACTIONS, 'true');
assert.equal(GITHUB_REPOSITORY?.toLowerCase(), policy.repository.toLowerCase());
assert.equal(GITHUB_REF, 'refs/heads/main');
assert.equal(process.env.GITHUB_JOB, job);
assert.equal(process.env.GITHUB_WORKFLOW_REF?.toLowerCase(),
  policy.repository.toLowerCase() + '/.github/workflows/' + job + '.yml@refs/heads/main');
assert.match(GITHUB_SHA ?? '', /^[a-f0-9]{40}$/);
assert.match(ACCEPTANCE_RUN_ID ?? '', /^[1-9][0-9]*$/);
assert.match(EXPECTED_ACCEPTANCE_RUN_ATTEMPT ?? '', /^[1-9][0-9]*$/);
assert.ok(GH_TOKEN, 'The preparation job needs its read-only workflow token');

async function get(path) {
  const response = await fetch(`https://api.github.com/repos/${policy.repository}${path}`, {
    headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  assert.ok(response.ok, `Release evidence could not be read (HTTP ${response.status})`);
  return { value: await response.json(), link: response.headers.get('link') ?? '' };
}

const [repository, main, pulls, checks, acceptance] = await Promise.all([
  get(''),
  get('/commits/main'),
  get(`/commits/${GITHUB_SHA}/pulls?per_page=100`),
  get(`/commits/${GITHUB_SHA}/check-runs?per_page=100`),
  get(`/actions/runs/${ACCEPTANCE_RUN_ID}`),
]);
const publicStable = channel === 'stable' && repository.value.private === false;
if (publicStable) {
  assert.equal(repository.value.visibility, 'public');
  assert.equal(policy.visibility, 'public');
  assert.equal(policy.packageVisibility, 'private');
  assert.equal((await get('/branches/main')).value.protected, true, 'Public FW main must be protected');
} else {
  assert.equal(repository.value.private, true, 'RC artifacts require the private source repository');
}
assert.equal(repository.value.default_branch, 'main');
assert.equal(main.value.sha, GITHUB_SHA, 'FW main moved before preparation');
assert.ok(Array.isArray(pulls.value) && !pulls.link.includes('rel="next"'), 'Incomplete PR association');
const candidates = pulls.value.filter(pr => pr.merge_commit_sha === GITHUB_SHA && pr.base?.ref === 'main');
assert.equal(candidates.length, 1, 'Exact main must come from a unique merged PR');
const pr = candidates[0].number;
assert.ok(Number.isSafeInteger(pr) && pr > 0);
const [pull, reviews] = await Promise.all([get(`/pulls/${pr}`), get(`/pulls/${pr}/reviews?per_page=100`)]);
assert.ok(!reviews.link.includes('rel="next"'), 'Incomplete PR reviews');
assertReviewedCommit(policy, GITHUB_SHA, pull.value, reviews.value);
assertSuccessfulChecks(policy, GITHUB_SHA, checks.value);
assertAcceptanceRun(policy, GITHUB_SHA, acceptance.value, channel, selection);
assert.equal(acceptance.value.event, 'workflow_dispatch');
assert.equal(String(acceptance.value.id), ACCEPTANCE_RUN_ID);
assert.equal(String(acceptance.value.run_attempt), EXPECTED_ACCEPTANCE_RUN_ATTEMPT);
if (channel === 'stable') {
  const { value: jobs, link } = await get(`/actions/runs/${ACCEPTANCE_RUN_ID}/attempts/${EXPECTED_ACCEPTANCE_RUN_ATTEMPT}/jobs?per_page=100`);
  assert.ok(!link.includes('rel="next"') && jobs.total_count === jobs.jobs.length);
  const acceptedJob = publicStable ? 'isolated-acceptance' : 'stable-acceptance';
  const required = jobs.jobs.filter(item => item.name === acceptedJob);
  assert.equal(required.length, 1);
  assert.equal(required[0].status, 'completed');
  assert.equal(required[0].conclusion, 'success');
}
assert.equal((await get('/commits/main')).value.sha, GITHUB_SHA, 'FW main changed during verification');
console.log('Verified the exact merged main commit, its CI and selected release acceptance.');

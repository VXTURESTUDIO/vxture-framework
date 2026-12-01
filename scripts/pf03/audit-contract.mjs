import assert from 'node:assert/strict';

export const probeIds = ['refresh-runtime-namespace', 's2s-runtime-namespace', 's2s-error-redaction',
  'c2-cache-schema', 'c2-invalidation-fence', 'subscription-seat-separation', 'resource-unknown-values'];

// This validates an offline review artifact, never production readiness.
export function assertPF03Audit(report) {
  assert.equal(report.schemaVersion, 1);
  assert.equal(report.scope, 'PF03 reference-source review; not framework extraction or live acceptance');
  assert.equal(report.live, 'not-run');
  assert.equal(report.extractionReady, false);
  assert.ok(Number.isFinite(Date.parse(report.checkedAt)));
  assert.ok(report.regressions.pass >= 82);
  assert.equal(report.regressions.fail, 0);
  assert.equal(report.regressions.skipped, 0);
  assert.equal(report.regressions.exitCode, 0);
  assert.equal(report.regressions.passed, true);
  assert.deepEqual(report.probeResults.map(p => p.id), probeIds);
  const predicates = [o => o.refreshCallsB === 1 && !o.secondReceivedFirstRuntime,
    o => o.exchangeCalls === 2 && !o.secondReceivedFirstClientTicket,
    o => !o.upstreamBodyEnteredErrorMessage, o => !o.malformedSameScopeCacheReturned,
    o => o.loads === 2 && o.staleReplyDiscarded === true,
    o => o.bundledWithoutTierAllowsUI === false && o.bundledWithoutTierAllowsData === true,
    o => !o.missingQuotaNumericFieldsBecomeZero];
  report.probeResults.forEach((probe, i) => {
    assert.equal(typeof probe.boundaryPassed, 'boolean');
    assert.equal(probe.boundaryPassed, predicates[i](probe.observation));
    assert.equal(probe.blocksPF03, i !== 6 && !probe.boundaryPassed);
    assert.ok(probe.classification.length > 30);
  });
  assert.deepEqual(report.blockers, [...report.probeResults.filter(p => p.blocksPF03).map(p => p.id),
    'authenticated-product-environment-unverified', 'platform-deployment-unverified']);
  assert.ok(report.sources.length >= 25);
  const paths = new Set();
  for (const source of report.sources) {
    assert.ok(['product', 'platform'].includes(source.repository));
    assert.ok(!source.path.startsWith('/') && !source.path.includes('..') && !source.path.includes(':'));
    const key = source.repository + ':' + source.path;
    assert.ok(!paths.has(key)); paths.add(key);
    assert.match(source.head, /^[a-f0-9]{40}$/);
    assert.match(source.workingTreeSha256, /^[a-f0-9]{64}$/);
    assert.match(source.lfSha256, /^[a-f0-9]{64}$/);
    assert.equal(source.evidence, 'source-only-not-deployment');
  }
  assert.match(report.harnessSha256, /^[a-f0-9]{64}$/);
  assert.match(report.runnerSha256, /^[a-f0-9]{64}$/);
}

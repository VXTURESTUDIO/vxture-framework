import assert from 'node:assert/strict';
import { assertPackedManifest, selectReleasePackages } from './matrix.mjs';
import { digest } from './evidence.mjs';
import { releaseProfile, assertChannelVersion } from './channels.mjs';

/** Validate the whole set before performing the first external publish. */
export async function verifyReleaseArtifacts(record, { policy, packages, selection, sourceSha, evidenceDigest, channel, readArchive }) {
  const profile = releaseProfile(channel ?? 'stable', selection);
  const selected = selectReleasePackages(policy, packages, selection);
  assert.equal(record.schemaVersion, 1, 'Unsupported release manifest');
  assert.equal(record.sourceSha, sourceSha, 'Artifact SHA differs from approved source');
  assert.equal(record.selection, selection, 'Artifact package selection differs from dispatch');
  assert.equal(record.channel ?? 'stable', profile.channel, 'Artifact channel differs from dispatch');
  assert.equal(record.acceptanceDigest, evidenceDigest, 'Artifacts do not match acceptance evidence');
  assert.deepEqual(record.artifacts?.map(item => item.name), selected.map(item => item.name), 'Artifact package set is incomplete, duplicated or reordered');
  const files = new Set();
  for (const item of record.artifacts) {
    const source = packages.find(manifest => manifest.name === item.name);
    assert.equal(item.version, source.version, 'Artifact version differs from validated package');
    assertChannelVersion(item.version, profile.channel);
    assert.ok(typeof item.file === 'string' && /^[a-z0-9][a-zA-Z0-9._-]*\.tgz$/.test(item.file), 'Artifact filename must be a local tarball basename');
    assert.ok(!files.has(item.file), 'Duplicate artifact filename'); files.add(item.file);
    assert.match(item.sha256, /^[a-f0-9]{64}$/, 'Invalid artifact digest');
    const { bytes, manifest } = await readArchive(item.file);
    assert.equal(digest(bytes), item.sha256, 'Artifact integrity failed');
    assertPackedManifest(source, manifest, packages);
  }
  return selected;
}

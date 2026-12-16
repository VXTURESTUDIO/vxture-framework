import { resolve } from 'node:path';
import { readReleaseEvidence, releaseSourceDigest, releaseSourceState } from './evidence.mjs';
import { releaseTarget } from './channels.mjs';

const root = resolve(import.meta.dirname, '../..');
const { sha } = releaseSourceState(root, process.env.GITHUB_SHA);
const { channel, selection } = releaseTarget();
await readReleaseEvidence(root, sha, await releaseSourceDigest(root), channel, selection);
console.log('Current commit, channel, selection and required acceptance categories match. No approval or publication was performed.');

/**
 * Record a successful source ownership audit with the same build/input evidence as consumers.
 * @package vxture-framework-workspace
 * @layer Shared
 * @category acceptance
 * @author AI-Generated
 * @date 2026-12-01
 */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root, checkOwnership, hash, ledgerFile, figmaFile } from './ownership.mjs';
import { inputDigest, buildDigest } from '../pf01/helpers.mjs';
const counts = await checkOwnership();
const report = {
  schemaVersion: 1, checkedAt: new Date().toISOString(), passed: true,
  scope: 'AF01 ownership audit; not DS migration or visual parity acceptance',
  ...counts, inputDigest: await inputDigest(), buildDigest: await buildDigest(),
  ledgerDigest: hash(await readFile(resolve(root, ledgerFile), 'utf8')),
  figmaDigest: hash(await readFile(resolve(root, figmaFile), 'utf8')),
  migrationStatus: 'planned', live: 'not-run',
};
await mkdir(resolve(root, 'output/af01'), { recursive: true });
await writeFile(resolve(root, 'output/af01/report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Pinned AF01 audit evidence recorded:', counts);

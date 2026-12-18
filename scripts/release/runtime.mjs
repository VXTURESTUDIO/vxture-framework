import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export function runPnpm(args, cwd) {
  assert.ok(process.env.npm_execpath && /pnpm\.(?:c?js)$/.test(process.env.npm_execpath), 'Run release commands through the pinned pnpm package scripts');
  return execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd, stdio: 'pipe', encoding: 'utf8', windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
}

export async function readReleaseArchive(directory, file) {
  const path = resolve(directory, file);
  assert.equal(dirname(await realpath(path)), await realpath(directory), 'Artifact link escapes release directory');
  const bytes = await readFile(path);
  const content = execFileSync('tar', ['-xOf', path, 'package/package.json'], { encoding: 'utf8', windowsHide: true, maxBuffer: 1024 * 1024 });
  const entries = execFileSync('tar', ['-tf', path], { encoding: 'utf8', windowsHide: true, maxBuffer: 4 * 1024 * 1024 }).split(/\r?\n/).filter(Boolean);
  assert.ok(entries.some(entry => entry.startsWith('package/dist/')), 'Packed implementation is absent');
  assert.ok(entries.every(entry => entry.startsWith('package/') && !entry.split('/').includes('..') && !entry.includes('\\') && !/(?:^|\/)(?:\.env(?:\.|$)|node_modules(?:\/|$)|runtime(?:\/|$))/.test(entry)), 'Unsafe package payload');
  return { bytes, manifest: JSON.parse(content) };
}

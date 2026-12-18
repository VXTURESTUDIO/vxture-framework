import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { workspaceRoot, designRoot } from './source-config.mjs';
import { generateShowcaseCatalog } from './generate-catalog.mjs';
const project = resolve(workspaceRoot, 'examples/developer-site');
await generateShowcaseCatalog();
await mkdir(resolve(workspaceRoot, 'output/source-preview'), { recursive: true });
await writeFile(resolve(workspaceRoot, 'output/source-preview/input.json'), JSON.stringify({ project, frameworkSource: workspaceRoot, designSource: designRoot, mode: 'next-source-development', testsRun: false, browserChecksRun: false }, null, 2));
const child = spawn(process.execPath, [resolve(workspaceRoot, 'node_modules/next/dist/bin/next'), 'dev', project, '--hostname', '127.0.0.1', '--port', '4117'], {
  cwd: workspaceRoot, windowsHide: true, stdio: 'inherit',
  env: { ...process.env, NODE_OPTIONS: process.env.NODE_OPTIONS ?? '--max-old-space-size=3072', NEXT_TELEMETRY_DISABLED: '1' },
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', code => { process.exitCode = code ?? 1; });

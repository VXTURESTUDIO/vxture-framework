import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
/** Resolve under Node ESM conditions in the isolated consumer, never require conditions. */
export function resolvePackedServer(packed) {
  const resolved = execFileSync(process.execPath, ['--input-type=module', '-e', "process.stdout.write(import.meta.resolve('@vxturestudio/product-framework-server'))"],
    { cwd: packed.pureConsumer, encoding: 'utf8', windowsHide: true, timeout: 10000 });
  return fileURLToPath(resolved);
}

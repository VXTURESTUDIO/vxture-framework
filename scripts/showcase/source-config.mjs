import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const workspaceRoot = fileURLToPath(new URL('../../', import.meta.url));
export const designRoot = resolve(process.env.FRAMEWORK_DS_SOURCE_ROOT ?? resolve(workspaceRoot, '../vxture-design-controls'));

/** Source development resolution; published package exports are not changed. */
export function configureSourceWebpack(config) {
  const aliases = {};
  for (const directory of ['framework', 'framework-server', 'ai-framework', 'ai-framework-server']) {
    const folder = resolve(workspaceRoot, 'packages', directory);
    const manifest = JSON.parse(readFileSync(resolve(folder, 'package.json'), 'utf8'));
    for (const [key, value] of Object.entries(manifest.exports)) {
      if (typeof value === 'string' || !value.types) continue;
      const name = manifest.name + (key === '.' ? '' : key.slice(1));
      const target = resolve(folder, value.types.replace('./dist/', './src/').replace(/\.d\.ts$/, '.ts'));
      aliases[name + '$'] = existsSync(target) ? target : target.replace(/\.ts$/, '.tsx');
    }
  }
  if (process.env.NODE_ENV === 'development' && existsSync(resolve(designRoot, 'packages/design-system/src/client.ts'))) {
    aliases['@vxture/design-system$'] = resolve(designRoot, 'packages/design-system/src/client.ts');
    aliases['@vxture/design-system/server$'] = resolve(designRoot, 'packages/design-system/src/server.ts');
    aliases['@vxture/design-system/styles'] = resolve(designRoot, 'packages/design-system/src/styles');
    aliases['@vxture/design-system/assets'] = resolve(designRoot, 'packages/design-system/assets');
    aliases['@vxture/design-ui$'] = resolve(designRoot, 'packages/design-ui/src/index.ts');
    aliases['@vxture/design-ui/styles$'] = resolve(designRoot, 'packages/design-ui/src/styles/recipes.ts');
    aliases['@vxture/design-tokens$'] = resolve(designRoot, 'packages/design-tokens/src/index.ts');
    aliases['@vxture/design-tokens/styles'] = resolve(designRoot, 'packages/design-tokens/src/styles');
  }
  aliases['@vxture-internal/dev-showcase$'] = resolve(workspaceRoot, process.env.NODE_ENV === 'development' ? 'tools/dev-showcase/src/index.tsx' : 'tools/dev-showcase/src/disabled.tsx');
  // Preserve Next's layer-specific React aliases (RSC, SSR and browser).
  // Overriding these with node_modules/react breaks the renderer's dispatcher.
  config.resolve.alias = { ...config.resolve.alias, ...aliases };
  config.resolve.extensionAlias = { ...config.resolve.extensionAlias, '.js': ['.ts', '.tsx', '.js'], '.jsx': ['.tsx', '.jsx'] };
  config.resolve.modules = [resolve(workspaceRoot, 'node_modules'), ...(config.resolve.modules ?? ['node_modules'])];
  // A source preview spans two repositories. Persist cache entries instead of retaining
  // every previously compiled page graph in the long-lived development process.
  if (process.env.NODE_ENV === 'development' && config.cache?.type === 'filesystem') {
    config.cache = { ...config.cache, maxMemoryGenerations: 0 };
  }
  return config;
}

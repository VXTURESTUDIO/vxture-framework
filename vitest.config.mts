import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
const candidate = process.env.DS_CANDIDATE_ROOT;
export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ['react', 'react-dom'], alias: candidate ? {
    '@vxture/design-system/server': resolve(candidate,'packages/design-system/dist/server.mjs'),
    '@vxture/design-system': resolve('output/base-convergence/ds-runtime.mjs'),
  } : {} },
  test: { environment: 'jsdom', include: ['tests/react/**/*.test.tsx'],
    server: { deps: { inline: [/@vxture/] } },
    setupFiles: ['tests/react/setup.ts'], restoreMocks: true, maxWorkers: 1 },
});

import { configureSourceWebpack, workspaceRoot } from '../../scripts/showcase/source-config.mjs';
// This internal preview resolves cheap local titles/icons before sending HTML.
// A separate metadata stream adds no value and can fail during a dev rebuild.
// Source webpack cache policy is centralized in source-config.mjs for both repositories.
export default { devIndicators: false, htmlLimitedBots: /.*/, experimental: { cpus: 1, webpackBuildWorker: false, webpackMemoryOptimizations: true, optimizePackageImports: ['@phosphor-icons/react'] }, onDemandEntries: { maxInactiveAge: 25000, pagesBufferLength: 2 }, outputFileTracingRoot: workspaceRoot, webpack: configureSourceWebpack };

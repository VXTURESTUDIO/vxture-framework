# Product framework server - PF01 boundary foundation

Private, local-only Node24 ESM package at 0.0.0. It is embedded in a product BFF, not deployed as a shared service. Browser imports are denied by package exports and checked in actual browser and Next builds.

```ts
import { createFrameworkRuntime } from '@vxturestudio/product-framework-server';
const runtime = createFrameworkRuntime({
  productCode: 'fixturea', issuer: 'https://accounts.example', clientId: 'fixture-a',
  plane: 'workforce', environment: 'stable', configGeneration: 1,
});
const scopeKey = runtime.displayScope({ plane: 'workforce', subject: 'fixture-person' });
runtime.dispose();
```

This example is an offline fixture. The runtime only creates an instance-local opaque display namespace. It does not authenticate a subject, check permission, mint a platform token, fetch anything, or accept credentials. The host must verify identity and enforce each business action separately. Customer scopes require an organization and workspace; workforce scopes reject tenant fields. Scope keys are instance-local and are unsuitable as persistent draft keys, authorization tokens or cross-process cache keys.

Pure contracts are type-only imports from the frontend package; the server has no runtime React/DS dependency. Importing contracts/server into an isolated consumer does not install React. Constructor configuration is copied/frozen, unknown fields rejected, and dispose invalidates the instance. Later authenticated adapters will have independent, reviewed contracts and tests.

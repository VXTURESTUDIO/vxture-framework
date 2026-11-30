# Product framework - PF01 boundary foundation

Private, local-only package at 0.0.0. It is not approved for registry publication or production adoption.

```ts
import { parseSessionSnapshot } from '@vxturestudio/product-framework/contracts';
import { createScopeCoordinator } from '@vxturestudio/product-framework/client';
import { FrameworkProvider, useFrameworkSnapshot } from '@vxturestudio/product-framework/react';
```

The root and contracts entry are pure ESM with no React, Node or DS dependency at runtime. React19 is an optional peer needed only by /react. Next App Router consumers use moduleResolution: bundler; /react preserves its use-client directive in the packed JavaScript. No CSS, DS control, gate, Header or network adapter is implemented in this batch.

Snapshots are strict version1 presentation DTOs. Parse failures do not echo input. Customer/workforce are distinct branches; unknown resource values stay null. These DTOs and opaque scope keys never grant API authority. The host supplies controlled state, owns authorization and decides when to enter/clear/dispose a scope coordinator. A lease is valid only in its creating coordinator and generation; late responses must be discarded. No write is replayed automatically.

See the workspace PF01 implementation guide for real tarball, browser, SSR, RSC and Next consumer checks.

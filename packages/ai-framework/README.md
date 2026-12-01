# AI Framework: AF02 contracts

Private 0.0.0, not released. This package currently exposes pure validation and state transitions only; it has no React, DS, App Framework, network, storage, model or tool dependencies.

```ts
import { parseScope, parseEvent, createRunProjection, applyEvent } from '@vxturestudio/ai-framework/contracts';
const scope = parseScope(verifiedDisplayScope);
const projection = createRunProjection(initialSnapshot);
const result = applyEvent(projection, parseEvent(untrustedEvent));
```

Parsers validate structure, not authority. The product BFF authenticates every request and resolves opaque scope, resource policy, permissions, tool intent, expiry and audit. Neither a parsed scope nor a confirmation command grants permission. Customer and workforce scopes are separate and do not require a workspace field.

Opening/closing/disconnecting UI is not send/cancel. A model completion is not run success. Event gaps, conflicting duplicates and unknown writes require explicit recovery; no automatic retry is implemented. A recovery snapshot is supplied only after product-authorized status reconciliation.

App and AI are independently composed by the product. The AI server package, transport/adapters, UI and live product integration are later batches. No platform endpoint, authorization scope or model protocol is invented here.

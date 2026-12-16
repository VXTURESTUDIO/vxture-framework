# Vxtpl product integration candidate

Not an installed product migration and not a publishable package. Imports use the intended published names for type/isolated integration validation only. The production product manifest stays unchanged until approved versions exist.

The compatibility `src/ai-binding.ts` forwards optional `authorizeOptions(request, actor, originalSubmission)` after verifying the current identity and scope. Supply actual product mode permissions and skill availability; missing validation denies commands with options while legacy requests remain supported. The runtime repeats validation before execution and gives executors immutable `context.submission`, including during confirmation. Cancellation retains ordinary authorization but does not depend on continued skill availability. FW70 verifies this candidate and the byte-identical actual product adapter against seven clean installed tarballs; no production routes are mounted. See `docs/40-implementation/112-ai-panel-composition.md` for repeatable commands and the explicit isolated DS peer-version transformation.

FW71 adds the corresponding `authorizeAttachments(request, actor, originalSubmission)` storage authorization port. Verify current file ownership, metadata and availability; missing validation denies nonempty references. The host owns upload routes, storage, parsing and retention. Cancellation remains independent of continued file availability. This is an unmounted product candidate, not an implemented production upload service.

This directory holds product-owned adapters, not shared framework internals. PostgreSQL CAS uses vxtpl_ai; the application must not run the DDL. Move reviewed SQL to the next product db-init increment and grant only SELECT/INSERT/UPDATE to the product role. Product owns PostgreSQL pool, Prisma mapping, lifecycle, retention, encryption, audit and worker scheduling.

planes.ts requires independent customer/workforce config and authorization accessors. ai-binding.ts revalidates App authority and product AI permissions for every runtime operation; no request body selects identity, product credential or plane. No fallback is provided for missing staff registration.

Remaining integration is explicit: canonical session/display model, real Atlas/Runos dispatch and receipts, server-owned history/drafts, worker/reconciliation policy, published package pinning, Node24 CI/container, Shell/gates/AI frontend replacement, data migration, Figma/HTML and full product design/security acceptance. These adapters do not make those tasks complete.


## Preferred PL-FINAL composition (source implementation, not runtime verification)

- `identity.ts`: independent immutable customer/workforce generations; bound OIDC and workforce protocols, Redis RP state and commercial cache, shared Web handlers. The host supplies registration/vault lookup, current-generation checks, local policy/audit and resource projection. For customer access, supply `customerAccess` plus `presentation.customer.resources`; no host HTTP implementation is required.
- `acceptance-server.ts`: fixed same-origin report/verification routes, a fresh registered acceptance runtime per request, sanitized failure response and disposal after bounded JSON completion. `acceptanceMigration` only returns SQL for reviewed product db-init.
- `/integration createRegisteredPlatformAcceptance`: builds registered HTTP, protocol clients, standard checks, live catalog, PG receipts and attempt budget, execution and guarded HTTP. `binding` is selected by check ID; customer C2/C3 credentials must be independently authorized by the employee policy. The authority stamp must change when that allowed acceptance scope or cost policy changes, even if the employee session does not.
- `acceptance-browser.ts`: `createProductAcceptanceBrowser` uses those exact route paths. After a verified session, call `session(opaquePartition, scope)` and replace the mounted page adapter. On logout call `logout`; on teardown call `dispose`. Use sessionStorage and a session-bound CSRF getter. Never persist raw identity or tokens as the partition.

`src/planes.ts` and `acceptance-binding.ts` remain compatibility candidates. New composition does not import their deprecated identity constructors. No product has been switched, no package has been published, no migration SQL or validation has been run. Runtime verification and a clean packed consumer remain PL-FINAL PFN09 obligations.


## A-segment consumer root

`product-server.ts` is the single server root. It constructs independent customer/workforce Apps through the public `createRegisteredPlaneApp`, then wires request-local acceptance and the public `createCustomerLifecycle`. Browser composition stays in `acceptance-browser.ts`; never import the server root into browser code. Identity assembly is now implemented once in the package; `identity.ts` only re-exports it.

Customer access MUST provide `entitlements.cachePartition`: a host-generated 64-hex registration/environment/workspace partition. `lifecycle.cachePartition(workspace)` must return the same partition. The lifecycle invalidates this C2 cache before ACK/outbox confirmation. It stores no product IDs or keys. Old callers without this hook keep the existing per-context cache API; they have NOT gained background invalidation automatically.

The root requires `integration.read` or `integration.execute` through the workforce App before resolving acceptance options. Per-probe policy, live authority/stamp and session-bound CSRF remain mandatory inside the acceptance host. UI identity/owner labels do not grant these actions.

The webhook mount `/api/platform/provisioning` is this example's product-owned route, not a new platform endpoint. It invokes the signed receiver; drain/reconcile/flush are worker methods, never browser routes. Nothing polls or runs at construction. Stop and await host workers before disposing the root; disposal invalidates future work but cannot undo an already committed product effect.

For usage atomicity, use an outbox implementation participating in the SAME business transaction. `recordUsage` does not manufacture atomicity across unrelated PostgreSQL and Redis transactions. Existing Redis inbox/outbox adapters require durable persistence/no eviction; the product owns effect fencing and retention. The PG commercial outbox API supports existing transactions separately and is not silently substituted for the legacy UsageOutbox shape.

Source assembly is present. A concrete complete offline host fixture, packed consumer, actual registration/deployment compatibility and runtime/fault verification remain pending; no tests or builds have run. In particular, product-access exists in the pinned platform authority snapshot but is absent from the current platform checkout, while the strict stable ACK response exists in newer code. Do not assume either checkout by itself proves one deployable compatible platform release.


## Persistent composition and offline storage fixture

`persistent-product-server.ts` supplies actual PG UsageOutbox and transactional lifecycle effects, plus Redis RP/cache and renewable inbox, to the same consumer root. PG receipt/budget storage uses the same supplied pool/schema. `migrationSql` is returned only; apply it through reviewed product db-init, never application startup.

Use `recordUsageInTransaction(existingBusinessTransaction, fact)` before the product transaction commits. This root deliberately omits the standalone record method, preventing a separate pool transaction from being mistaken for atomic business recording. The generic `createPostgresUsageOutbox.record` is for standalone facts only. Same namespace/workspace/key with changed metric/amount/end-user is a conflict; confirmation preserves the first accepted event/gated receipt.

`createPostgresProvisioningEffects` takes a product-local `business.apply(db,event,effectKey)` callback. This is the actual product business mutation, not protocol implementation. It executes under an atomic workspace row lock, immutable tenant anchor, lifecycle sequence fence and durable effect fingerprint; all commit together. External HTTP belongs in a transactional product outbox. Exceptions must roll back; do not swallow SQL errors in the business callback.

The preferred lifecycle requires `inbox.renew`; the bundled Redis inbox atomically renews only the current unexpired owner. No timer renews claims forever. A slow product effect may commit after the claim expires; the old worker must invalidate cache but cannot ACK under a lost claim. A later worker reuses the durable effect fence, invalidates and completes ACK. Distributed exactly-once is not claimed.

`offline-storage-fixture.ts` is a concrete isolated PG fixture for a sample workspace projection and business fact/outbox transaction. It accepts no product registration, keys or network endpoints and performs no work at construction. It is deliberately a storage fixture, not a complete mock IdP/platform or platform acceptance evidence. Complete positive protocol-host fixtures and packed consumer verification remain pending. No fixture has been executed.


## Complete A-segment offline protocol host (not executed)

`offline-protocol-service.ts` and `offline-product-host.ts` now provide a concrete explicit-start loopback protocol fixture and the same persistent consumer. The simulator generates ephemeral registration/key material in the unpublished example only. Framework packages retain no concrete product registration or key. No import starts a listener; no DDL runs automatically.

Use the returned `migrationSql` only via reviewed isolated db-init. Mount `root.handle` on a separate loopback product listener, sign in customer and workforce independently, attach the verified customer request, obtain `browserSession` for the employee, then supply its opaque scope/partition and session-bound CSRF to `acceptance-browser.ts`. Do not connect this host to the current visual inspection site. Responses and labels identify offline-only evidence.

The simulator supports A-segment identity, commercial read/write and explicit fault switches; unsupported operational context/history/mutation and B-segment intelligent/provider operations return 501. It does not invent original-request lookup endpoints. `provisioningRequest()` creates a signed fixture delivery through the actual product receiver; ACK verification reads the committed PG lifecycle anchor. `commitBusinessFact` uses the real transaction/outbox mechanism. Call `close()` after stopping the product listener and scheduling; it waits tracked requests/workers before disposing resources. Emergency dispose cannot roll back committed effects.

The fixture uses ephemeral registrations. Restarting the entire fixture is a new deployment partition; it is NOT proof of recovery under the original identity. Persistence recovery scenarios must retain the same host bindings and namespace. All source work remains unexecuted; packed/runtime/fault verification and actual platform compatibility are pending. See docs/30-design/framework-system-plan/fw21-a-source-delivery.md for the current compatibility table, platform-version matrix and exact boundaries. Earlier paragraphs describing the protocol host as missing are historical and superseded by this entry.


## B-segment extension of the same host (source only)

`offline-intelligent-service.ts` extends the same loopback server with simulated Atlas models/routes/contract, JSON/SSE chat, tool/reasoning continuation, embed/parse/rerank, Runos manifest/discover/resolve/invoke/outcome and Skill distribution, plus provider visibility. Its contract is an explicitly labeled fixture subset of upstream request-presence rules. This simulator performs no actual model generation, supplier call, tool action or production search. Earlier A-only exclusions are superseded for these B surfaces only.

The same host now mounts `/api/operations/configuration`, `/api/operations/roles` and `/api/operations/audit` through the public PG governance composition. Apply its returned migration SQL and separately review the structured `bootstrapRole` statement in an isolated db-init process. Nothing auto-bootstraps the first user. Before that explicit fixture role exists, integration is denied even for a centrally assigned owner.

Integration authority now includes PG local-role and product-configuration revisions. Disabling `acceptanceEnabled` or changing roles invalidates subsequent work. Governance permissions, attempt budgets and cost reservations are separate gates. Configuration audit outbox transfer remains an explicit host worker; use the returned governance runtime's auditDrain in the product scheduler, never a browser loop.

All paid executors require `execution.permitExecution` before model/tool dispatch (including one-call/data paths). It receives exact target, immutable input fingerprint/byte size, one/two call count and token ceiling. Real hosts must atomically reserve against an authorized upstream cost subject and enforce that reservation in vault dispatch. The offline host implements only a bounded simulated cost ledger, checks target/call/token ceiling and current role/config stamp in each actual mock dispatch, and labels it offline-only. This is not a real cost-subject implementation or proof of fee authorization. Optional legacy permitConversation can further narrow a scenario; it no longer substitutes for the common paid gate.

`readSharedResource(customerRequest, revokeDuringRead)` exercises the real provider authentication/visibility/reader mechanisms against a local fixture resource. All requested resources are authorized before lookup; the second authentication and verification revision check, live session and visible-set recheck discard the entire result if revoked. The query does not generate a model completion or execute a tool.

Fault source switches include incomplete SSE terminal, wrong model, invalid tool output, missing outcome confirmation and visibility revocation. None have been executed. Executor revisions are now Atlas chat/model/data 5, Runos 4; old durable receipts retain their old revisions and must not be re-executed under a new definition. Missing upstream readonly recovery still returns unknown/planned; no management token fallback or invented lookup endpoint.

### C source closure (runtime verification pending)

The persistent consumer now includes governance DDL text when governance is enabled and exposes `workers.auditDrain(partition, limit)` for the trusted host scheduler. It is not a browser endpoint. Stop the scheduler/listener before `close()`; close waits for tracked lifecycle/request/audit work, while `dispose()` is immediate cancellation. No migration or bootstrap is executed automatically. The offline host reuses this migration text instead of repeating governance DDL.

The report POST accepts read-only checks; write/billable exercises use the verification endpoint with the full input/confirmation contract. The browser adapter separates report and verification journals, bounds original-request observation, and preserves final receipts. `recovery_unavailable` means local journal persistence failed before dispatch, while a sent request with an unconfirmed reply remains unknown. Source implementation is not packed-consumer or platform verification.

# AI Framework Server

Private 0.0.0, not published. Node 24 only; no React, DS or App dependency.

`createAiServer` coordinates atomic commands, versioned runs, bounded event replay and explicit reconciliation. Products provide verified identity, policy, audit, storage and execution. `createAiHttpHandler` mounts fixed operations in a product BFF; it does not authenticate sessions itself. `./sqlite` provides a durable CAS adapter; the product owns database location, permissions, encryption and backups.

Submission receipt means accepted into durable coordination, not successful model/tool execution. `executeNext` explicitly claims one action once. Claimed/unknown actions are never taken over or retried. A separately queued cancellation may be claimed concurrently with its active original executor, so the product can signal an upstream abort by run ID; it still awaits authoritative terminal evidence. A crash, abort or uncertain external result requires product reconciliation; exact-once external effects need the product's stable idempotency/transaction receipt. Use `reconcileRun` only after independent evidence and authorization. The current runner must also be externally quiesced before reconciliation if it can still cause effects.

Scope includes product/deployment/plane/key/generation and a product-verified principal. Every read, mutation and worker emission rechecks policy. Authorization remains subject to the product's atomic transaction and revocation guarantees; a callback alone cannot make an external transaction atomic.

Reconciliation of absent commands atomically writes a rejection tombstone before reporting not-committed; an in-flight original request cannot commit afterward. Cancel and confirmation expose original-intent reconciliation too. CAS conflicts are explicit 409, never hidden write retries. Prompts remain product-private in durable storage. Capacity is bounded at 64 runs/256 command tombstones per scope, 128 retained events per run and 16 MiB per scope document. At capacity fail closed; product retention/archival must preserve deduplication horizons. No implicit expiry evicts accepted command identities.

Streams are pull driven, bounded, periodically reauthenticated and terminate within 60 seconds. Reconnect explicitly using a cursor; expired cursors request snapshot recovery. Closing a stream does not cancel a run. Product owns HTTP rate limiting, connection limits, request timeouts and durable worker scheduling. There is no background singleton, polling daemon, model SDK, shared credentials or automatic tool approval.

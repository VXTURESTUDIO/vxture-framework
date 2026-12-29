# Product framework server - PF01 boundary foundation

Private, local-only Node24 ESM package at 0.0.0. It is embedded in a product BFF, not deployed as a shared service. Browser imports are denied by package exports and checked in actual browser and Next builds.

```ts
import { createFrameworkRuntime } from '@vxturestudio/app-framework-server';
const runtime = createFrameworkRuntime({
  productCode: 'fixturea', issuer: 'https://accounts.example', clientId: 'fixture-a',
  plane: 'workforce', environment: 'stable', configGeneration: 1,
});
const scopeKey = runtime.displayScope({ plane: 'workforce', subject: 'fixture-person' });
runtime.dispose();
```

This example is an offline fixture. The runtime only creates an instance-local opaque display namespace. It does not authenticate a subject, check permission, mint a platform token, fetch anything, or accept credentials. The host must verify identity and enforce each business action separately. Customer scopes require an organization and workspace; workforce scopes reject tenant fields. Scope keys are instance-local and are unsuitable as persistent draft keys, authorization tokens or cross-process cache keys.

Pure contracts are type-only imports from the frontend package; the server has no runtime React/DS dependency. Importing contracts/server into an isolated consumer does not install React. Constructor configuration is copied/frozen, unknown fields rejected, and dispose invalidates the instance. Later authenticated adapters will have independent, reviewed contracts and tests.

## PF03 protocol mechanisms (partial, unpublished)

`createCustomerProtocolRuntime(identity, deploymentId, ports)` adds isolated refresh coordination, OBO ticket caching and commercial-cache parsing. It accepts customer-plane identity only. `deploymentId` must be stable across workers of ONE deployment and different for separate deployments. Storage keys include issuer, product, client, plane, channel and config generation. Rotate credentials/configuration by disposing the old runtime and constructing a new generation. Local pending requests/tickets are never shared across runtime instances; commercial storage can be shared by correctly scoped workers. Dispose prevents late replies entering the runtime cache; it cannot cancel an already-issued atomic storage operation.

The product supplies SessionPort, refresh, exchangeObo and CommercialCachePort. These are trusted SERVER ports, not browser handlers. The product retains credentials, verifies all JWTs (signature/issuer/audience/exp and subject), performs token exchange with its own credentials, and enforces grants and seats. The runtime validates returned ticket context, never changes OBO to service, and never imports credentials from process.env. A typed `invalid_grant` is the only refresh error that conditionally removes an old session; arbitrary exceptions become a fixed `unavailable` without cause/body. Release failures are swallowed to preserve the primary result; store adapters must use bounded owner leases.

SessionPort rotation/removal MUST be atomic and conditional. Rotation must reject missing/revoked sessions. Its namespace argument is mandatory; do not drop it in an adapter. Refresh verification must finish before the port returns. `freshSession` is NOT an authentication decision: without a refresh token it returns the stored session for the host's normal JWT verification. Cookie, PKCE/state/nonce, backchannel replay protection, revocation barriers, signed-in context and platform HTTP adapters are still pending.

`parseCommercialEnvelope` validates every required C2 field, workspace/product, finite limits/pools, and tolerates additive fields and future status strings. It returns an immutable projection, excluding accidental identity/seat fields. No business policy or tier decision is inferred. Malformed cache entries are discarded; network values pass the same parser. `createRedisCommercialCache({eval})` supplies actual atomic Lua for a product-owned Redis connection. Its eval signature is `(script, keys, args)`. A 45-second marker and compare/write with KEEPTTL prevent invalidated old replies from recreating a cache value. This view is workspace-wide and never caches personal access/seat decisions.

All ports must enforce their own network timeouts and resource limits. This package revision is not a complete RP adapter or a deployed security acceptance. See the PF03 implementation record for executed tests and remaining work.

## PF03 standard customer app (unpublished)

`createCustomerApp(config, {redis, authorization})` now supplies the customer RP adapter, using jose RS256 verification, discovery/JWKS, atomic Redis handshakes/sessions and verified OBO authority reads. The earlier mechanism-only limits above remain true for direct protocol-port consumers; the standard app supplies those verification and storage ports itself. It is not a live platform acceptance or a released migration.

Mount `app.handleMounted(request)` at `/auth/login`, `/auth/callback`, `/auth/session`, `/auth/logout`, `/auth/backchannel-logout`, `/auth/events`, and `/api/access` in the product's Node BFF. Instantiate once per configured product deployment. Provide RuntimeIdentity plus deploymentId, appOrigin, registered redirectUri/postLogoutRedirectUri and platformBaseUrl. Redis eval receives `(script, keys, args)` on a product-owned connection. authorization is a product-owned credential closure returning `basicClientAuthorization(clientId, credential)`. No credential is stored in configuration or browser DTOs.

Business handlers call `await app.requireAccess(request, 'ui' | 'data')` and enforce their own feature/role/resource/action rules. Null denies access; controlled exceptions mean unavailable/invalid protocol. The returned server context contains raw credentials and must never be serialized. `serverContext` validates identity only. The client uses `createCustomerSessionClient` from the frontend `/client` entry; its display snapshots never authorize business requests.

`handleMounted` is for an already-mounted trusted product BFF route: it canonicalizes internal Next/proxy request URLs to the configured public appOrigin while preserving the original Origin/Fetch Metadata, cookie, body and abort signal. It never trusts Host/Forwarded to choose an origin. Direct `handle` retains strict URL-origin matching. Product code must not expose an arbitrary target URL or pass browser-selected runtime configuration.

Secure app origins require a __Host- cookie (Secure, HttpOnly, SameSite=Lax, Path=/, no Domain). Plain HTTP is allowed only on loopback. Cookie names can be configured per product when hosting distinct apps on the same host; cookies do not isolate TCP ports. JWKS/discovery endpoints must share the configured issuer origin; platformBaseUrl is trusted product configuration. No browser-selected client, service fallback, or workforce role-switch is supported. Server event streams poll authoritative session storage once per second, with a 256-stream instance cap, and must be disposed on shutdown. This supports revocation correctness, not a throughput guarantee.

## PF04 independent workforce app (unpublished)

`createWorkforceApp(config, {redis, authorization, policy})` fixes plane=workforce, an independently registered workforce client, productId UUID, workforce cookie and storage namespace. It mounts `/operations/auth/*` and `/api/operations/access`, never customer routes. It uses the shared PKCE/Redis RP mechanisms with strict operator JWT checks and no tenant context. Every server context checks `/oidc/session/status`; each product access check posts the verified employee token to `/oidc/operations/access` using this client's own Basic credentials. No C2 subscription/seat fallback or OBO-to-service conversion occurs.

The mandatory product-owned policy provides `permits(association, action, resource)` and `audit(event)`. Call `requirePermission(request, action, resource)` for business requests; it rechecks association/version and product policy and fails closed on audit failures. Central owner/member is not a universal business permission. `requireAccess(ui/data)` is disabled on workforce instances. Returned contexts contain server tokens, never serialize them. Check each task step and transaction commit again; this API does not implement a business transaction or step-up. Platform mutating operations belong to PF07.

`members(request)` reads the current owner's entire revision-consistent central directory with bounded pagination and pre/post owner checks, then emits a minimal read audit. Partial/repeated/conflicting pages are rejected. Use `createWorkforceSessionClient` from frontend `/client`; it rejects customer snapshots and subscription/seat denial reasons. No live workforce registration/deployed-version acceptance or product migration is claimed by offline tests.
## Product roster

```ts
import { createProductRosterClient } from "@vxturestudio/app-framework-server/platform";
```

Enable `commercial.roster` on the host's registered server transport. The host
owns the registration, credential, and roster permission. It supplies a
workspace-bound `tool:vxture` OBO or service ticket as allowed by the platform.
Provide `canRead` for the initial permission check and
`matchesAuthorizedScope` to recheck permission and match the response scope
against the host's current registration. The framework passes the scope from
the response to that check and returns only the projected roster page.

Read one page with `read({ limit, cursor })` and preserve the cursor as an
opaque value. On HTTP 409, discard earlier pages and restart from the first page.

# PF07 writes and delivery

`createWorkforceApp` optionally accepts mandatory write-specific step-up/audit
ports; absent ports deny all mutations. Grant/revoke/transfer require live Owner,
product policy, explicit version/key, same-origin POST and recent authentication.
Platform governance commands are excluded. Post-dispatch uncertainty is explicit.

`createCustomerDeliveryClient`, `createProvisioningReceiver`,
`createRedisProvisioningInbox`, `createRedisUsageOutbox` and `flushUsageOutbox`
provide internal provisioning/report mechanisms. Products own credential ports,
durable storage configuration, business transactions, effect deduplication and
scheduling. No internal worker route or background timer is mounted. Product-wide
platform writes are stable-only until the platform supplies environment scoping.
ACK's current detail.seq does not atomically fence the platform version.

See `docs/40-implementation/90-pf07-writes-events.md` for production obligations,
recovery semantics and exact evidence boundaries. These additions do not authorize
publication or claim live deployment acceptance.

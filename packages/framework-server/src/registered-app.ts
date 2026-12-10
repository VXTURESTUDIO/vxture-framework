import { createBoundOidcClient, type OidcRegistrationHost } from "./oidc.js";
import { createBoundProtocolRuntime } from "./customer.js";
import { createBoundPlaneApp, type BoundAppConfig, type BoundAppPorts } from "./customer-app.js";
import { createBoundWorkforceAuthority, type WorkforceRegistrationHost } from "./workforce-authority.js";
import { createRedisRpStore } from "./rp-store.js";
import { createRedisCommercialCache, type RedisEvalPort } from "./commercial-cache.js";
import { createRegisteredCustomerAccess, type CustomerAccessHost } from "./platform/customer-access.js";

export interface RegisteredPlaneOptions {
  readonly namespace: string;
  readonly app: BoundAppConfig;
  readonly redis: RedisEvalPort;
  readonly oidc: OidcRegistrationHost;
  readonly workforce?: WorkforceRegistrationHost;
  readonly customerAccess?: CustomerAccessHost;
  readonly matchesProduct: (product: string) => boolean;
  readonly presentation: Pick<BoundAppPorts, "workforceResources" | "workforceHistory" | "policy" | "writes"> & {
    readonly customer?: Pick<NonNullable<BoundAppPorts["customer"]>, "resources">;
  };
}
/** Public composition, not product configuration. Constructors perform no platform calls or DDL. */
export function createRegisteredPlaneApp(options: RegisteredPlaneOptions) {
  const namespace = options.namespace, plane = options.app.plane;
  if (plane === "customer" ? !options.customerAccess || !options.presentation.customer || !!options.workforce :
    !options.workforce || !!options.customerAccess || !!options.presentation.customer) throw Error("Invalid independent plane binding");
  const oidc = createBoundOidcClient(namespace, plane, options.oidc);
  const oidcCurrent = options.oidc.current.bind(options.oidc);
  const workforceCurrent = options.workforce?.current.bind(options.workforce);
  const current = async () => await oidcCurrent(namespace) === true && (!workforceCurrent || await workforceCurrent(namespace) === true);
  const store = createRedisRpStore(options.redis, options.app.sessionTtlSeconds);
  const commercialCache = createRedisCommercialCache(options.redis);
  const protocols = createBoundProtocolRuntime(namespace, {
    current, sessions: store, commercialCache,
    refresh: oidc.refresh, exchangeObo: oidc.exchangeObo, matchesProduct: options.matchesProduct,
  });
  const authority = options.workforce ? createBoundWorkforceAuthority(namespace, options.workforce) : undefined;
  try {
    const customer = options.presentation.customer;
    const access = options.customerAccess ? createRegisteredCustomerAccess(options.customerAccess, commercialCache) : undefined;
    const { customer: _customer, ...presentation } = options.presentation;
    const app = createBoundPlaneApp(options.app, { ...presentation, store, protocols, oidc,
      ...(customer && access ? { customer: { resources: customer.resources.bind(customer), access: access.access, central: oidc.central } } : {}),
      current, ...(authority ? { authority } : {}),
    });
    return Object.freeze({ ...app, dispose() { app.dispose(); oidc.dispose(); authority?.dispose(); } });
  } catch (error) { protocols.dispose(); oidc.dispose(); authority?.dispose(); throw error; }
}

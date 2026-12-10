import {
  createPostgresUsageOutbox, createRedisProvisioningInbox, createRedisCommercialCache,
  usageOutboxTransaction, usageOutboxSchemaSql, parseUsageFact,
  type UsageFact, type UsageOutboxSqlTransaction,
  createPostgresProvisioningEffects, provisioningEffectsSchemaSql, type ProvisioningBusinessTransaction,
} from "@vxturestudio/app-framework-server";
import { probeSchemaSql, probeBudgetSchemaSql } from "@vxturestudio/app-framework-server/integration";
import { configurationSchemaSql, productRoleSchemaSql, auditSchemaSql, createConfigurationAuditDrain, type ConfigurationPgPool } from "@vxturestudio/app-framework-server/operations";
import { createProductServer, type ProductServerHost } from "./product-server.js";

export interface PersistentProductHost extends Omit<ProductServerHost, "lifecycle"> {
  readonly pool: ConfigurationPgPool;
  readonly schema: string;
  readonly lifecycle: Omit<ProductServerHost["lifecycle"], "inbox" | "outbox" | "cache" | "effects">;
  readonly business: ProvisioningBusinessTransaction;
}
/** Concrete storage composition for the same consumer. PG business facts/outbox share a host
 * transaction; Redis supplies RP state, renewable provisioning inbox and C2 CAS cache.
 */
export function createPersistentProductServer(host: PersistentProductHost) {
  const schema = host.schema, namespace = host.lifecycle.namespace;
  const root = createProductServer({ customer: host.customer, workforce: host.workforce,
    async acceptance(request, workforce) { return { ...await host.acceptance(request, workforce), pool: host.pool, schema }; },
    ...(host.governance?{governance:async (...args:Parameters<NonNullable<ProductServerHost["governance"]>>)=>({...await host.governance!(...args),pool:host.pool,schema})}:{}),
    lifecycle: { ...host.lifecycle,
      inbox: createRedisProvisioningInbox(host.customer.redis),
      outbox: createPostgresUsageOutbox(host.pool, schema),
      cache: createRedisCommercialCache(host.customer.redis),
      effects: createPostgresProvisioningEffects(host.pool, schema, namespace, host.business),
    },
  });
  const { recordUsage: _standaloneRecord, ...runtime } = root;
  let disposed = false;
  const auditDrain = host.governance ? createConfigurationAuditDrain(host.pool, schema) : null;
  const auditPending = new Set<Promise<unknown>>();
  return Object.freeze({ ...runtime,
    workers: Object.freeze({ ...runtime.workers,
      /** Trusted host scheduler only; partition is never accepted from a browser route. */
      auditDrain(partition:string,limit=100) {
        if(disposed||!auditDrain)throw Error("Governance worker unavailable");
        const work=auditDrain.drain(partition,limit);auditPending.add(work);
        void work.then(()=>auditPending.delete(work),()=>auditPending.delete(work));return work;
      },
    }),
    /** Call after the business write on its existing transaction, before that transaction commits.
     * Throwing here MUST cause the product to roll back the business transaction as well.
     */
    recordUsageInTransaction(transaction: UsageOutboxSqlTransaction, raw: UsageFact) {
      if (disposed || host.lifecycle.environment !== "stable") throw Error("Live stable transaction required");
      const fact = parseUsageFact(raw);
      return usageOutboxTransaction(transaction, schema).record(namespace, fact);
    },
    /** Review in product db-init. Redis durability/retention remains a separate deployment concern. */
    migrationSql: usageOutboxSchemaSql(schema) + "\n" + provisioningEffectsSchemaSql(schema) + "\n" + probeSchemaSql(schema) + "\n" + probeBudgetSchemaSql(schema) + (host.governance ? "\n" + configurationSchemaSql(schema) + "\n" + productRoleSchemaSql(schema) + "\n" + auditSchemaSql(schema) : ""),
    dispose() { disposed = true; root.dispose(); },
    async close() { disposed = true; await Promise.allSettled([root.close(),...auditPending]); },
  });
}

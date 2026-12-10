import { createHash } from "node:crypto";
import {
  createPostgresProvisioningEffects, createPostgresUsageOutbox,
  usageOutboxTransaction, usageOutboxSchemaSql, provisioningEffectsSchemaSql,
  parseUsageFact, type UsageFact,
} from "@vxturestudio/app-framework-server";
import type { ConfigurationPgPool } from "@vxturestudio/app-framework-server/operations";

/** Offline PG storage fixture, never product authentication or proof of platform acceptance.
 * The caller supplies an isolated database/schema and opaque namespace. No DDL or work runs here.
 * Use real ports with product-server for protocol acceptance; this fixture exercises local facts only.
 */
export function createOfflineStorageFixture(pool: ConfigurationPgPool, schema: string, namespace: string) {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(schema) || !/^[a-f0-9]{64}$/.test(namespace)) throw Error("Isolated fixture partition required");
  const s = '"' + schema + '"';
  const effects = createPostgresProvisioningEffects(pool, schema, namespace, {
    async apply(db, event) {
      await db.query(`INSERT INTO ${s}.fixture_workspace(namespace,workspace_id,tenant_id,state) VALUES($1,$2,$3,$4) ON CONFLICT(namespace,workspace_id) DO UPDATE SET state=EXCLUDED.state WHERE fixture_workspace.tenant_id=EXCLUDED.tenant_id`, [namespace, event.workspace_id, event.tenant_id, event.type]);
    },
  });
  return Object.freeze({
    effects, outbox: createPostgresUsageOutbox(pool, schema),
    migrationSql: usageOutboxSchemaSql(schema) + "\n" + provisioningEffectsSchemaSql(schema) + `
CREATE TABLE IF NOT EXISTS ${s}.fixture_workspace (
 namespace text NOT NULL, workspace_id uuid NOT NULL, tenant_id uuid NOT NULL, state text NOT NULL,
 PRIMARY KEY(namespace,workspace_id)
);
CREATE TABLE IF NOT EXISTS ${s}.fixture_business_fact (
 namespace text NOT NULL, workspace_id uuid NOT NULL, fact_key text NOT NULL, fingerprint text NOT NULL,
 PRIMARY KEY(namespace,workspace_id,fact_key)
);`,
    async commitBusinessFact(raw: UsageFact) {
      const fact = parseUsageFact(raw), fingerprint = createHash("sha256").update(JSON.stringify([fact.workspaceId, fact.metric, fact.amount, fact.idempotencyKey, fact.endUserId ?? null])).digest("hex");
      const db = await pool.connect();
      try {
        await db.query("BEGIN");
        await db.query(`INSERT INTO ${s}.fixture_business_fact(namespace,workspace_id,fact_key,fingerprint) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [namespace, fact.workspaceId, fact.idempotencyKey, fingerprint]);
        const row = (await db.query(`SELECT fingerprint FROM ${s}.fixture_business_fact WHERE namespace=$1 AND workspace_id=$2 AND fact_key=$3`, [namespace, fact.workspaceId, fact.idempotencyKey])).rows[0];
        if (row?.fingerprint !== fingerprint) throw Error("Fixture fact conflict");
        await usageOutboxTransaction(db, schema).record(namespace, fact);
        await db.query("COMMIT");
      } catch (error) { await db.query("ROLLBACK").catch(() => {}); throw error; }
      finally { db.release(); }
    },
  });
}

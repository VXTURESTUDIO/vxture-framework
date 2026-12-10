import type { ConfigurationPgPool } from "./operations/configuration-postgres.js";
import type { UsageOutboxSqlTransaction } from "./usage-outbox-postgres.js";
import { parseProvisioningEvent, eventFingerprint, type ProvisioningEvent, type ProvisioningEffects } from "./provisioning.js";
import { snapshotProtocolJson } from "./platform/transport.js";
import { WriteError } from "./write-core.js";
import { createHash } from "node:crypto";

const schemaName = (value: string) => { if (!/^[a-z][a-z0-9_]{0,62}$/.test(value)) throw new WriteError("invalid_input"); return '"' + value + '"'; };
export function provisioningEffectsSchemaSql(schema: string): string {
  const s = schemaName(schema);
  return `CREATE SCHEMA IF NOT EXISTS ${s};
CREATE TABLE IF NOT EXISTS ${s}.customer_lifecycle_anchor (
 namespace text NOT NULL, workspace_id uuid NOT NULL, tenant_id uuid NOT NULL,
 seq bigint NOT NULL DEFAULT 0, state text NOT NULL DEFAULT 'pending',
 PRIMARY KEY(namespace,workspace_id)
);
CREATE TABLE IF NOT EXISTS ${s}.customer_lifecycle_effect (
 namespace text NOT NULL, effect_key text NOT NULL, fingerprint text NOT NULL,
 event_id text NOT NULL, committed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(namespace,effect_key)
);`;
}
/** Product mutation is performed on the supplied transaction. No HTTP/external effects belong here;
 * enqueue those in a transactional outbox. This adapter owns fencing, deduplication and commit.
 */
export interface ProvisioningBusinessTransaction {
  apply(db: UsageOutboxSqlTransaction, event: ProvisioningEvent, effectKey: string): Promise<void>;
}
export function createPostgresProvisioningEffects(pool: ConfigurationPgPool, schema: string, namespace: string, business: ProvisioningBusinessTransaction): Pick<ProvisioningEffects, "apply"> {
  const s = schemaName(schema);
  if (!/^[a-f0-9]{64}$/.test(namespace)) throw new WriteError("invalid_input");
  const mutate = business.apply.bind(business);
  return Object.freeze({ async apply(raw: ProvisioningEvent, effectKey: string) {
    if (!/^[a-f0-9]{64}$/.test(effectKey)) throw new WriteError("invalid_input");
    const snapshot = snapshotProtocolJson(raw, 1048576) as ProvisioningEvent;
    if (!snapshot || typeof snapshot.application !== "string" || !/^[a-z][a-z0-9_-]{0,31}$/.test(snapshot.application)) throw new WriteError("invalid_input");
    const event = snapshotProtocolJson(parseProvisioningEvent(snapshot, snapshot.application), 1048576) as ProvisioningEvent;
    if (effectKey !== createHash("sha256").update(JSON.stringify([namespace, event.id])).digest("hex")) throw new WriteError("invalid_input");
    const fingerprint = eventFingerprint(event), db = await pool.connect();
    try {
      await db.query("BEGIN");
      await db.query(`INSERT INTO ${s}.customer_lifecycle_anchor(namespace,workspace_id,tenant_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`, [namespace, event.workspace_id, event.tenant_id]);
      const anchor = (await db.query(`SELECT tenant_id,seq,state FROM ${s}.customer_lifecycle_anchor WHERE namespace=$1 AND workspace_id=$2 FOR UPDATE`, [namespace, event.workspace_id])).rows[0];
      if (!anchor || String(anchor.tenant_id).toLowerCase() !== event.tenant_id.toLowerCase() || !/^(0|[1-9][0-9]*)$/.test(String(anchor.seq))) throw new WriteError("conflict");
      const prior = (await db.query(`SELECT fingerprint FROM ${s}.customer_lifecycle_effect WHERE namespace=$1 AND effect_key=$2`, [namespace, effectKey])).rows[0];
      if (prior) {
        if (prior.fingerprint !== fingerprint) throw new WriteError("conflict");
        await db.query("COMMIT"); return;
      }
      const seq = BigInt(String(anchor.seq));
      if (event.seq !== undefined && BigInt(event.seq) <= seq) {
        // Another delivery already committed this sequence, or a newer lifecycle superseded it.
        if (BigInt(event.seq) === seq && "tenant." + String(anchor.state) !== event.type) throw new WriteError("conflict");
        await db.query("COMMIT"); return;
      }
      await mutate(db, event, effectKey);
      if (event.seq !== undefined) await db.query(`UPDATE ${s}.customer_lifecycle_anchor SET seq=$3,state=$4 WHERE namespace=$1 AND workspace_id=$2`, [namespace, event.workspace_id, event.seq, event.type.slice(7)]);
      await db.query(`INSERT INTO ${s}.customer_lifecycle_effect(namespace,effect_key,fingerprint,event_id) VALUES($1,$2,$3,$4)`, [namespace, effectKey, fingerprint, event.id]);
      await db.query("COMMIT");
    } catch (error) { await db.query("ROLLBACK").catch(() => {}); throw error; }
    finally { db.release(); }
  } });
}

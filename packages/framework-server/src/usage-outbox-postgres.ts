import { createHash } from "node:crypto";
import { parseUsageFact, type UsageFact, type UsageOutbox, type UsageReceipt } from "./customer-delivery.js";
import type { ConfigurationPgPool } from "./operations/configuration-postgres.js";
import { WriteError } from "./write-core.js";
import { snapshotProtocolJson } from "./platform/transport.js";

export interface UsageOutboxSqlTransaction {
  query(sql: string, parameters?: readonly unknown[]): Promise<{ readonly rows: readonly Record<string, unknown>[]; readonly rowCount: number | null }>;
}
const schemaName = (value: string) => { if (!/^[a-z][a-z0-9_]{0,62}$/.test(value)) throw new WriteError("invalid_input"); return '"' + value + '"'; };
const namespace = (value: string) => { if (!/^[a-f0-9]{64}$/.test(value)) throw new WriteError("invalid_input"); return value; };
const fingerprint = (f: UsageFact) => createHash("sha256").update(JSON.stringify([f.workspaceId, f.metric, f.amount, f.idempotencyKey, f.endUserId ?? null])).digest("hex");
/** Explicit migration SQL; no constructor or worker executes this. */
export function usageOutboxSchemaSql(schema: string): string {
  const s = schemaName(schema);
  return `CREATE SCHEMA IF NOT EXISTS ${s};
CREATE TABLE IF NOT EXISTS ${s}.customer_usage_outbox (
 namespace text NOT NULL, workspace_id uuid NOT NULL, idempotency_key text NOT NULL,
 fact jsonb NOT NULL, fingerprint text NOT NULL, receipt jsonb,
 created_at timestamptz NOT NULL DEFAULT now(), confirmed_at timestamptz,
 PRIMARY KEY(namespace,workspace_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS customer_usage_pending ON ${s}.customer_usage_outbox(namespace,created_at) WHERE confirmed_at IS NULL;`;
}
/** Binds the SAME already-open transaction as the business write. Never commits or acquires a pool connection. */
export function usageOutboxTransaction(db: UsageOutboxSqlTransaction, schema: string): Pick<UsageOutbox, "record"> {
  const s = schemaName(schema);
  return Object.freeze({ async record(rawNamespace: string, raw: UsageFact) {
    const ns = namespace(rawNamespace), f = parseUsageFact(snapshotProtocolJson(raw, 8192)), hash = fingerprint(f);
    await db.query(`INSERT INTO ${s}.customer_usage_outbox(namespace,workspace_id,idempotency_key,fact,fingerprint) VALUES($1,$2,$3,$4::jsonb,$5) ON CONFLICT DO NOTHING`, [ns, f.workspaceId, f.idempotencyKey, JSON.stringify(f), hash]);
    const row = (await db.query(`SELECT fingerprint FROM ${s}.customer_usage_outbox WHERE namespace=$1 AND workspace_id=$2 AND idempotency_key=$3`, [ns, f.workspaceId, f.idempotencyKey])).rows[0];
    if (row?.fingerprint !== hash) throw new WriteError("conflict");
  } });
}
/** Legacy UsageOutbox-compatible PG store. Concurrent reports reuse the original platform key.
 * Worker confirmation is a full-fact CAS; no reserve or business action is enqueued.
 */
export function createPostgresUsageOutbox(pool: ConfigurationPgPool, schema: string): UsageOutbox {
  const s = schemaName(schema);
  const using = async <T>(work: (db: UsageOutboxSqlTransaction) => Promise<T>) => { const db = await pool.connect(); try { return await work(db); } finally { db.release(); } };
  return Object.freeze<UsageOutbox>({
    /** Standalone fact-only transaction. For atomic business writes use usageOutboxTransaction instead. */
    record: (ns, raw) => { const fact = parseUsageFact(snapshotProtocolJson(raw, 8192)); return using(async db => {
      await db.query("BEGIN");
      try { await usageOutboxTransaction(db, schema).record(ns, fact); await db.query("COMMIT"); }
      catch (error) { await db.query("ROLLBACK").catch(() => {}); throw error; }
    }); },
    pending: (ns, limit) => using(async db => {
      namespace(ns); if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) throw new WriteError("invalid_input");
      const rows = (await db.query(`SELECT workspace_id,idempotency_key,fact,fingerprint FROM ${s}.customer_usage_outbox WHERE namespace=$1 AND confirmed_at IS NULL ORDER BY created_at,workspace_id,idempotency_key LIMIT $2`, [ns, limit])).rows;
      if (!Array.isArray(rows) || rows.length > limit) throw new WriteError("unavailable");
      return Object.freeze(rows.map(row => { const f = parseUsageFact(row.fact); if (row.fingerprint !== fingerprint(f) || typeof row.workspace_id !== "string" || row.workspace_id.toLowerCase() !== f.workspaceId.toLowerCase() || row.idempotency_key !== f.idempotencyKey) throw new WriteError("unavailable"); return f; }));
    }),
    confirm: (ns, input, inputReceipt) => { const raw = snapshotProtocolJson(input,8192), rawReceipt = snapshotProtocolJson(inputReceipt,8192); return using(async db => {
      namespace(ns); const f = parseUsageFact(raw), receipt = snapshotProtocolJson(rawReceipt, 8192) as UsageReceipt;
      if (!receipt || !(receipt.eventId === null || typeof receipt.eventId === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(receipt.eventId)) || typeof receipt.gated !== "boolean" || typeof receipt.replayed !== "boolean") throw new WriteError("invalid_input");
      const result = await db.query(`UPDATE ${s}.customer_usage_outbox SET receipt=COALESCE(receipt,$5::jsonb),confirmed_at=COALESCE(confirmed_at,now()) WHERE namespace=$1 AND workspace_id=$2 AND idempotency_key=$3 AND fingerprint=$4 AND (receipt IS NULL OR (receipt->'eventId'=($5::jsonb)->'eventId' AND receipt->'gated'=($5::jsonb)->'gated'))`, [ns, f.workspaceId, f.idempotencyKey, fingerprint(f), JSON.stringify(receipt)]);
      if (result.rowCount !== 1) throw new WriteError("conflict");
    }); },
  });
}

import { createHash } from "node:crypto";
import {
  ProductContentError,
  type ProductContentDraft,
  type ProductContentVersion,
  type ProductContentCommand,
  type ProductContentReceipt,
} from "@vxturestudio/app-framework/contracts";
import {
  parsePlatformContext,
  samePlatformContext,
  snapshotProtocolJson,
  withinPlatformSignal,
  type PlatformContext,
} from "../platform/transport.js";
export interface ContentAuthority {
  readonly context: PlatformContext;
  readonly subject: string;
  readonly stamp: string;
  readonly allowed: boolean;
}
export interface ProductContentTransaction<T> {
  list(): Promise<readonly ProductContentVersion<T>[]>;
  current(id: string): Promise<ProductContentVersion<T> | null>;
  history(id: string): Promise<readonly ProductContentVersion<T>[]>;
  receipt(
    subject: string,
    requestId: string,
  ): Promise<{
    readonly hash: string;
    readonly receipt: ProductContentReceipt;
  } | null>;
  /** Version, idempotency receipt and audit event MUST commit in the same transaction. */
  commit(input: {
    readonly version: ProductContentVersion<T>;
    readonly expectedRevision: number;
    readonly authority: ContentAuthority;
    readonly command: ProductContentCommand<T>;
    readonly hash: string;
    readonly receipt: ProductContentReceipt;
  }): Promise<void>;
}
export interface ProductContentStore<T> {
  transaction<R>(
    context: PlatformContext,
    work: (tx: ProductContentTransaction<T>) => Promise<R>,
  ): Promise<R>;
}
export interface ProductContentHost<T> {
  resolve(
    action: "read" | ProductContentCommand<T>["kind"],
    id: string | null,
  ): Promise<ContentAuthority>;
  parse(raw: unknown): T;
}
const id = (v: unknown): v is string =>
  typeof v === "string" && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(v);
const text = (v: unknown, max: number): v is string =>
  typeof v === "string" &&
  v.trim().length > 0 &&
  v.length <= max &&
  !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
const equal = (a: ContentAuthority, b: ContentAuthority) =>
  a.subject === b.subject &&
  a.stamp === b.stamp &&
  samePlatformContext(a.context, b.context);
/** Host-owned storage and authorization; no platform content endpoint is implied. */
export function createProductContentService<T>(
  store: ProductContentStore<T>,
  host: ProductContentHost<T>,
) {
  function draft(raw: unknown): ProductContentDraft<T> {
    const v = raw as ProductContentDraft<T>;
    if (
      !v ||
      !text(v.title, 120) ||
      typeof v.summary !== "string" ||
      v.summary.length > 1000 ||
      Object.keys(v).some((k) => !["title", "summary", "data"].includes(k))
    )
      throw new ProductContentError("invalid_input");
    return {
      title: v.title.trim(),
      summary: v.summary,
      data: host.parse(v.data),
    };
  }
  function command(raw: ProductContentCommand<T>): ProductContentCommand<T> {
    let v: ProductContentCommand<T>;
    try {
      v = snapshotProtocolJson(raw, 131072) as ProductContentCommand<T>;
    } catch {
      throw new ProductContentError("invalid_input");
    }
    const keys = [
      "id",
      "expectedRevision",
      "requestId",
      "note",
      "kind",
      ...(v?.kind === "save"
        ? ["draft"]
        : v?.kind === "restore"
          ? ["restoreRevision"]
          : []),
    ];
    if (
      !v ||
      !id(v.id) ||
      !id(v.requestId) ||
      !Number.isSafeInteger(v.expectedRevision) ||
      v.expectedRevision < 0 ||
      !text(v.note, 2000) ||
      !["save", "publish", "archive", "restore"].includes(v.kind) ||
      Object.keys(v).some((k) => !keys.includes(k)) ||
      (v.kind === "restore" &&
        (!Number.isSafeInteger(v.restoreRevision) || v.restoreRevision < 1))
    )
      throw new ProductContentError("invalid_input");
    return v.kind === "save" ? { ...v, draft: draft(v.draft) } : v;
  }
  function version(raw: ProductContentVersion<T>): ProductContentVersion<T> {
    if (
      !raw ||
      !id(raw.id) ||
      !Number.isSafeInteger(raw.revision) ||
      raw.revision < 1 ||
      !["draft", "published", "archived"].includes(raw.state) ||
      typeof raw.updatedAt !== "string" ||
      !Number.isFinite(Date.parse(raw.updatedAt))
    )
      throw new ProductContentError("unavailable");
    const body = draft({
        title: raw.title,
        summary: raw.summary,
        data: raw.data,
      }),
      published = raw.published;
    if (
      published !== null &&
      (!Number.isSafeInteger(published?.revision) ||
        published.revision < 1 ||
        published.revision > raw.revision)
    )
      throw new ProductContentError("unavailable");
    return {
      ...body,
      id: raw.id,
      revision: raw.revision,
      state: raw.state,
      updatedAt: raw.updatedAt,
      published:
        published === null
          ? null
          : {
              ...draft({
                title: published.title,
                summary: published.summary,
                data: published.data,
              }),
              revision: published.revision,
            },
    };
  }
  async function authority(
    action: "read" | ProductContentCommand<T>["kind"],
    record: string | null,
    signal: AbortSignal,
  ) {
    const a = snapshotProtocolJson(
      await withinPlatformSignal(() => host.resolve(action, record), signal),
      65536,
    ) as ContentAuthority;
    if (
      !a.allowed ||
      !text(a.subject, 256) ||
      !text(a.stamp, 256) ||
      a.context?.plane !== "workforce"
    )
      throw new ProductContentError("denied");
    return { ...a, context: parsePlatformContext(a.context) };
  }
  const active = (signal?: AbortSignal) =>
    signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000);
  return Object.freeze({
    async list(signal?: AbortSignal) {
      const s = active(signal),
        before = await authority("read", null, s);
      return store.transaction(before.context, async (tx) => {
        const rows = await tx.list();
        if (
          rows.length > 200 ||
          new Set(rows.map((r) => r.id)).size !== rows.length
        )
          throw new ProductContentError("unavailable");
        if (!equal(before, await authority("read", null, s)))
          throw new ProductContentError("denied");
        return snapshotProtocolJson(
          rows.map(version),
          1048576,
        ) as readonly ProductContentVersion<T>[];
      });
    },
    async history(record: string, signal?: AbortSignal) {
      if (!id(record)) throw new ProductContentError("invalid_input");
      const s = active(signal),
        before = await authority("read", record, s);
      return store.transaction(before.context, async (tx) => {
        const rows = await tx.history(record);
        if (rows.length > 100 || rows.some((r) => r.id !== record))
          throw new ProductContentError("unavailable");
        if (!equal(before, await authority("read", record, s)))
          throw new ProductContentError("denied");
        return snapshotProtocolJson(
          rows.map(version),
          1048576,
        ) as readonly ProductContentVersion<T>[];
      });
    },
    async apply(raw: ProductContentCommand<T>, signal?: AbortSignal) {
      const c = command(raw),
        s = active(signal),
        before = await authority(c.kind, c.id, s),
        hash = createHash("sha256").update(JSON.stringify(c)).digest("hex");
      return store.transaction(before.context, async (tx) => {
        const old = await tx.receipt(before.subject, c.requestId);
        if (old) {
          if (old.hash !== hash || old.receipt.id !== c.id)
            throw new ProductContentError("conflict");
          if (!equal(before, await authority(c.kind, c.id, s)))
            throw new ProductContentError("denied");
          return old.receipt;
        }
        const current = await tx.current(c.id);
        if ((current?.revision ?? 0) !== c.expectedRevision)
          throw new ProductContentError("conflict");
        if (!current && c.kind !== "save")
          throw new ProductContentError("not_found");
        const restored =
          c.kind === "restore"
            ? (await tx.history(c.id)).find(
                (v) => v.revision === c.restoreRevision,
              )
            : null;
        if (c.kind === "restore" && !restored)
          throw new ProductContentError("not_found");
        if (
          (c.kind === "publish" && current!.state !== "draft") ||
          (c.kind === "archive" && current!.state === "archived")
        )
          throw new ProductContentError("conflict");
        const body =
            c.kind === "save"
              ? draft(c.draft)
              : draft({
                  title: (restored ?? current)!.title,
                  summary: (restored ?? current)!.summary,
                  data: (restored ?? current)!.data,
                }),
          revision = c.expectedRevision + 1,
          state =
            c.kind === "publish"
              ? "published"
              : c.kind === "archive"
                ? "archived"
                : "draft";
        const version: ProductContentVersion<T> = {
          ...body,
          id: c.id,
          revision,
          state,
          updatedAt: new Date().toISOString(),
          published:
            c.kind === "publish"
              ? { ...body, revision }
              : c.kind === "archive"
                ? null
                : (current?.published ?? null),
        };
        const receipt: ProductContentReceipt = {
          id: c.id,
          requestId: c.requestId,
          revision,
          state,
        };
        if (!equal(before, await authority(c.kind, c.id, s)))
          throw new ProductContentError("denied");
        await tx.commit({
          version,
          expectedRevision: c.expectedRevision,
          authority: before,
          command: c,
          hash,
          receipt,
        });
        return receipt;
      });
    },
    async reconcile(raw: ProductContentCommand<T>, signal?: AbortSignal) {
      const c = command(raw),
        s = active(signal),
        before = await authority("read", c.id, s),
        hash = createHash("sha256").update(JSON.stringify(c)).digest("hex");
      return store.transaction(before.context, async (tx) => {
        const old = await tx.receipt(before.subject, c.requestId);
        if (old && (old.hash !== hash || old.receipt.id !== c.id))
          throw new ProductContentError("conflict");
        if (!equal(before, await authority("read", c.id, s)))
          throw new ProductContentError("denied");
        return old?.receipt ?? null;
      });
    },
  });
}

"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  ViewLayout,
  ViewHeader,
  PanelCard,
  DataTable,
  TableTitleCell,
  DetailList,
  DetailRow,
  Button,
  Input,
  FieldError,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  EmptyState,
  FilterBar,
} from "@vxture/design-system";
export interface ProductAuditItem {
  readonly id: string;
  readonly occurredAt: string;
  readonly subject: string;
  readonly action: string;
  readonly resourceType: string | null;
  readonly resourceKey: string | null;
  readonly result: string;
  readonly correlationId: string;
  readonly revision: string | null;
}
export interface ProductAuditFilter {
  readonly from: string;
  readonly until: string;
  readonly action?: string;
  readonly resourceType?: string;
  readonly cursor?: string;
  readonly limit?: number;
}
export interface ProductAuditAdapter {
  query(
    filter: ProductAuditFilter,
    signal: AbortSignal,
  ): Promise<{
    readonly items: readonly ProductAuditItem[];
    readonly nextCursor: string | null;
  }>;
  export(
    filter: ProductAuditFilter,
    signal: AbortSignal,
  ): Promise<{
    readonly body: string;
    readonly filename: string;
    readonly contentType: string;
  }>;
}
export function ProductAuditWorkspace({
  adapter,
  tools,
  onRequest,
}: {
  adapter: ProductAuditAdapter;
  tools?: ReactNode;
  onRequest?: (id: string) => void;
}) {
  const [from, setFrom] = useState(() =>
      new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10),
    ),
    [until, setUntil] = useState(() =>
      new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    ),
    [action, setAction] = useState(""),
    [resourceType, setResourceType] = useState(""),
    [revision, setRevision] = useState(0),
    [cursor, setCursor] = useState<string | undefined>(),
    [next, setNext] = useState<string | null>(null),
    [rows, setRows] = useState<readonly ProductAuditItem[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [selected, setSelected] = useState<ProductAuditItem | null>(null);
  const [applied, setApplied] = useState<ProductAuditFilter>(() => ({
    from: new Date(from).toISOString(),
    until: new Date(until).toISOString(),
    limit: 25,
  }));
  const [owner, setOwner] = useState(adapter);
  const filter = (): ProductAuditFilter => ({
    from: new Date(from).toISOString(),
    until: new Date(until).toISOString(),
    ...(action.trim() ? { action: action.trim() } : {}),
    ...(resourceType.trim() ? { resourceType: resourceType.trim() } : {}),
    limit: 25,
  });
  useEffect(() => {
    const abort = new AbortController();
    setBusy(true);
    setError("");
    setRows([]);
    setNext(null);
    setSelected(null);
    void Promise.resolve()
      .then(() =>
        adapter.query(
          { ...applied, ...(cursor ? { cursor } : {}) },
          AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]),
        ),
      )
      .then((value) => {
        if (abort.signal.aborted) return;
        if (
          value.items.length > 100 ||
          value.items.some(
            (r) => !r.id || !Number.isFinite(Date.parse(r.occurredAt)),
          )
        )
          throw Error();
        setOwner(adapter);
        setRows(value.items);
        setNext(value.nextCursor);
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setError(
            "\u5ba1\u8ba1\u67e5\u8be2\u4e0d\u53ef\u7528\uff0c\u8bf7\u68c0\u67e5\u65e5\u671f\u8303\u56f4\u548c\u6743\u9650",
          );
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => abort.abort();
  }, [adapter, revision, cursor, applied]);
  async function download() {
    setBusy(true);
    setError("");
    try {
      const f = applied;
      const { cursor: _cursor, limit: _limit, ...scope } = f;
      const result = await adapter.export(scope, AbortSignal.timeout(20000));
      if (
        result.body.length > 5000000 ||
        result.contentType !== "text/csv; charset=utf-8"
      )
        throw Error();
      const url = URL.createObjectURL(
          new Blob([result.body], { type: result.contentType }),
        ),
        a = document.createElement("a");
      a.href = url;
      a.download = "product-audit.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError(
        "\u5bfc\u51fa\u672a\u5b8c\u6210\uff0c\u5bfc\u51fa\u6743\u9650\u9700\u5355\u72ec\u6388\u4e88",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <ViewLayout>
      <ViewHeader
        title={"\u64cd\u4f5c\u5ba1\u8ba1"}
        icon="shield-check"
        description={
          "\u6309\u65f6\u95f4\u3001\u52a8\u4f5c\u4e0e\u5f53\u524d\u8d44\u6e90\u6743\u9650\u8ffd\u8e2a\u53d8\u66f4\u3002"
        }
        action={
          <>
            {tools}
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void download()}
            >
              {"\u5bfc\u51fa\u8bb0\u5f55"}
            </Button>
          </>
        }
      />
      {error && <FieldError>{error}</FieldError>}
      <FilterBar
        search={
          <Input
            aria-label={"\u5ba1\u8ba1\u52a8\u4f5c"}
            placeholder={
              "\u52a8\u4f5c\u7f16\u7801\uff0c\u5982 configuration.publish"
            }
            value={action}
            onChange={(e) => setAction(e.target.value)}
          />
        }
        actions={
          <Button
            disabled={busy}
            onClick={() => {
              try {
                const next = filter();
                setApplied(next);
                setCursor(undefined);
                setRevision((n) => n + 1);
              } catch {
                setError("\u65e5\u671f\u8303\u56f4\u65e0\u6548");
              }
            }}
          >
            {"\u67e5\u8be2\u8bb0\u5f55"}
          </Button>
        }
      >
        <Input
          aria-label={"\u8d44\u6e90\u7c7b\u578b"}
          placeholder={"\u8d44\u6e90\u7c7b\u578b\uff0c\u5982 content"}
          value={resourceType}
          onChange={(e) => setResourceType(e.target.value)}
        />
        <Input
          type="date"
          aria-label={"\u5f00\u59cb\u65e5\u671f"}
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <Input
          type="date"
          aria-label={"\u7ed3\u675f\u65e5\u671f\uff08\u4e0d\u542b\uff09"}
          value={until}
          onChange={(e) => setUntil(e.target.value)}
        />
      </FilterBar>
      <PanelCard level={2} title={"\u53d8\u66f4\u8bb0\u5f55"} icon="clock">
        <DataTable
          rows={owner === adapter ? rows : []}
          rowKey={(r) => r.id}
          loading={busy}
          columns={[
            {
              id: "time",
              header: "\u53d1\u751f\u65f6\u95f4",
              cell: (r) => new Date(r.occurredAt).toLocaleString("zh-CN"),
            },
            {
              id: "action",
              header: "\u64cd\u4f5c\u52a8\u4f5c",
              cell: (r) => (
                <TableTitleCell
                  title={r.action}
                  description={r.resourceType ?? ""}
                  onTitleClick={() => setSelected(r)}
                />
              ),
            },
            {
              id: "subject",
              header: "\u64cd\u4f5c\u4e3b\u4f53",
              cell: (r) => r.subject,
            },
            { id: "result", header: "\u7ed3\u679c", cell: (r) => r.result },
            {
              id: "revision",
              header: "\u7248\u672c",
              cell: (r) => r.revision ?? "\u2014",
            },
          ]}
          empty={
            <EmptyState
              title={
                "\u5f53\u524d\u67e5\u8be2\u8303\u56f4\u6682\u65e0\u8bb0\u5f55"
              }
            />
          }
        />
        <Button
          variant="ghost"
          disabled={busy || !cursor}
          onClick={() => setCursor(undefined)}
        >
          {"\u8fd4\u56de\u9996\u9875"}
        </Button>
        <Button
          variant="outline"
          disabled={busy || !next}
          onClick={() => setCursor(next!)}
        >
          {"\u4e0b\u4e00\u9875"}
        </Button>
      </PanelCard>
      <Dialog
        open={owner === adapter && !!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{"\u5ba1\u8ba1\u8be6\u60c5"}</DialogTitle>
            <DialogDescription>{selected?.action}</DialogDescription>
          </DialogHeader>
          {selected && (
            <DetailList>
              <DetailRow label={"\u8d44\u6e90\u7c7b\u578b"}>
                {selected.resourceType ?? "\u2014"}
              </DetailRow>
              <DetailRow label={"\u8d44\u6e90\u6807\u8bc6"}>
                {selected.resourceKey ?? "\u2014"}
              </DetailRow>
              <DetailRow label={"\u5173\u8054\u8bf7\u6c42"}>
                {selected.correlationId}
              </DetailRow>
              <DetailRow label={"\u64cd\u4f5c\u4e3b\u4f53"}>
                {selected.subject}
              </DetailRow>
              <DetailRow label={"\u7ed3\u679c"}>{selected.result}</DetailRow>
            </DetailList>
          )}
          {selected && onRequest && (
            <Button onClick={() => onRequest(selected.correlationId)}>
              {"\u5b9a\u4f4d\u539f\u8bf7\u6c42"}
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </ViewLayout>
  );
}

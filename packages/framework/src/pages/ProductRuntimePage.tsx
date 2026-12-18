"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  ViewLayout,
  ViewHeader,
  Section,
  PanelCard,
  DataTable,
  StatusBadge,
  Button,
  MetricGrid,
  PanelList,
  PanelItem,
  TableTitleCell,
  EmptyState,
} from "@vxture/design-system";
import {
  parseProductRuntimeSnapshot,
  type ProductRuntimeSnapshot,
} from "../contracts/runtime-observation.js";
import { operationsSourceStale } from "../contracts/operations-overview.js";
export interface ProductRuntimeAdapter {
  read(signal: AbortSignal): Promise<ProductRuntimeSnapshot>;
}
export function ProductRuntimePage({
  adapter,
  tools,
  onRequest,
}: {
  adapter: ProductRuntimeAdapter;
  tools?: ReactNode;
  onRequest?: (requestId: string) => void;
}) {
  const [value, setValue] = useState<{
      owner: ProductRuntimeAdapter;
      data: ProductRuntimeSnapshot;
    } | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [revision, setRevision] = useState(0),
    [now, setNow] = useState(Date.now);
  useEffect(() => {
    const abort = new AbortController();
    setValue(null);
    setBusy(true);
    setError(false);
    void adapter
      .read(AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]))
      .then((data) => {
        if (abort.signal.aborted) return;
        setValue({ owner: adapter, data: parseProductRuntimeSnapshot(data) });
        setNow(Date.now());
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => abort.abort();
  }, [adapter, revision]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const data = value?.owner === adapter ? value.data : null,
    activity = data?.activity,
    ready =
      activity?.state === "ready" && !operationsSourceStale(activity, now);
  return (
    <ViewLayout>
      <ViewHeader
        title={"\u8fd0\u884c\u72b6\u6001"}
        icon="graph"
        description={
          "\u6309\u72ec\u7acb\u89c2\u6d4b\u6e90\u5224\u65ad\u4f9d\u8d56\u548c\u6267\u884c\u60c5\u51b5\uff0c\u4fdd\u7559\u65f6\u95f4\u4e0e\u8bc1\u636e\u8303\u56f4\u3002"
        }
        action={
          <>
            {tools}
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setRevision((n) => n + 1)}
            >
              {"\u5237\u65b0\u89c2\u6d4b"}
            </Button>
          </>
        }
      />
      {error && (
        <EmptyState
          title={"\u8fd0\u884c\u89c2\u6d4b\u4e0d\u53ef\u8bfb\u53d6"}
        />
      )}
      <MetricGrid
        columns={3}
        layout="summary"
        loading={busy}
        items={[
          {
            id: "pending",
            label: "\u5f85\u5904\u7406\u8bf7\u6c42",
            icon: "timer",
          },
          {
            id: "unknown",
            label: "\u5f85\u786e\u8ba4\u7ed3\u679c",
            icon: "warning",
          },
          {
            id: "outbox",
            label: "\u5f85\u6295\u9012\u4e8b\u4ef6",
            icon: "plugs-connected",
          },
        ].map((m) => ({
          ...m,
          icon: m.icon as "timer" | "warning" | "plugs-connected",
          value: ready
            ? activity!.data![m.id as "pending" | "unknown" | "outbox"]
            : "\u2014",
          description: ready
            ? "\u5f53\u524d\u8303\u56f4\u89c2\u6d4b"
            : activity?.state === "ready"
              ? "\u89c2\u6d4b\u5df2\u8fc7\u671f"
              : "\u6267\u884c\u76d1\u6d4b\u6e90\u672a\u63a5\u901a",
        }))}
      />
      <PanelCard
        level={2}
        title={"\u8fd0\u884c\u4f9d\u8d56"}
        icon="plugs-connected"
      >
        <DataTable
          rows={data?.dependencies ?? []}
          rowKey={(r) => r.id}
          loading={busy}
          columns={[
            {
              id: "name",
              header: "\u76d1\u6d4b\u5bf9\u8c61",
              cell: (r) => r.label,
            },
            {
              id: "detail",
              header: "\u89c2\u6d4b\u8303\u56f4",
              cell: (r) => r.detail,
            },
            {
              id: "state",
              header: "\u5f53\u524d\u72b6\u6001",
              cell: (r) => {
                const stale =
                  r.observedAt !== null &&
                  (now - Date.parse(r.observedAt) > 300000 ||
                    Date.parse(r.observedAt) > now + 30000);
                return (
                  <StatusBadge
                    tone={
                      stale || r.state === "degraded"
                        ? "warning"
                        : r.state === "healthy"
                          ? "success"
                          : r.state === "unavailable"
                            ? "danger"
                            : "neutral"
                    }
                  >
                    {stale
                      ? "\u89c2\u6d4b\u5df2\u8fc7\u671f"
                      : {
                          healthy: "\u5f53\u524d\u6b63\u5e38",
                          degraded: "\u5b58\u5728\u5f02\u5e38",
                          unavailable: "\u4e0d\u53ef\u7528",
                          unknown: "\u5c1a\u672a\u89c2\u6d4b",
                        }[r.state]}
                  </StatusBadge>
                );
              },
            },
            {
              id: "time",
              header: "\u89c2\u6d4b\u65f6\u95f4",
              cell: (r) =>
                r.observedAt
                  ? new Date(r.observedAt).toLocaleString("zh-CN")
                  : "\u2014",
            },
          ]}
        />
      </PanelCard>
      <Section
        title={"\u8fd0\u884c\u4e8b\u4ef6"}
        headerVariant="plain"
        icon="clock"
      >
        {data?.events.state === "ready" ? (
          <PanelCard title={"\u5f02\u5e38\u4e0e\u6062\u590d"} icon="warning">
            <PanelList
              empty={
                "\u5f53\u524d\u89c2\u6d4b\u8303\u56f4\u6682\u65e0\u4e8b\u4ef6"
              }
            >
              {data.events.data.items.map((e) => (
                <PanelItem
                  key={e.id}
                  main={
                    <TableTitleCell
                      title={e.label}
                      description={new Date(e.occurredAt).toLocaleString(
                        "zh-CN",
                      )}
                    />
                  }
                  trail={
                    e.requestId && onRequest ? (
                      <Button
                        variant="ghost"
                        onClick={() => onRequest(e.requestId!)}
                      >
                        {"\u5b9a\u4f4d\u8bf7\u6c42"}
                      </Button>
                    ) : undefined
                  }
                />
              ))}
            </PanelList>
          </PanelCard>
        ) : (
          <EmptyState
            title={"\u8fd0\u884c\u4e8b\u4ef6\u6e90\u672a\u63a5\u901a"}
            description={
              "\u6ca1\u6709\u4e8b\u4ef6\u6570\u636e\u4e0d\u4ee3\u8868\u6ca1\u6709\u5f02\u5e38\u3002"
            }
          />
        )}
      </Section>
    </ViewLayout>
  );
}

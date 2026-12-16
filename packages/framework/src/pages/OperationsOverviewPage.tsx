"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ViewLayout,
  ViewHeader,
  Section,
  MetricGrid,
  Grid,
  Card,
  CardContent,
  PanelList,
  PanelItem,
  TableTitleCell,
  StatusBadge,
  Button,
  Icon,
  FieldDescription,
  EmptyState,
  type IconName,
} from "@vxture/design-system";
import {
  parseOperationsOverview,
  operationsSourceStale,
  type OperationsSource,
  type OperationsOverviewAdapter,
  type OperationsOverviewSnapshot,
  type OperationsDestination,
} from "../contracts/operations-overview.js";

const sourceLabels = {
  ready: "\u5df2\u8bfb\u53d6",
  not_configured: "\u672a\u63a5\u5165",
  denied: "\u65e0\u67e5\u770b\u6743\u9650",
  unavailable: "\u6682\u4e0d\u53ef\u7528",
};
const definitions = [
  {
    id: "capabilities",
    label: "\u4ea7\u54c1\u80fd\u529b",
    icon: "squares-four",
    destination: "capabilities",
  },
  {
    id: "content",
    label: "\u53d1\u5e03\u5185\u5bb9",
    icon: "file-text",
    destination: "content",
  },
  {
    id: "configuration",
    label: "\u751f\u6548\u914d\u7f6e",
    icon: "settings",
    destination: "config-versions",
  },
  {
    id: "runtime",
    label: "\u8fd0\u884c\u95ee\u9898",
    icon: "graph",
    destination: "runtime",
  },
] as const;
function SourceState({
  source,
  now,
}: {
  source: OperationsSource<unknown> | undefined;
  now: number;
}) {
  const stale = source && operationsSourceStale(source, now);
  return (
    <StatusBadge
      tone={
        stale || source?.state === "unavailable"
          ? "warning"
          : source?.state === "ready"
            ? "info"
            : "neutral"
      }
    >
      {stale
        ? "\u89c2\u6d4b\u5df2\u8fc7\u671f"
        : source
          ? sourceLabels[source.state]
          : "\u5f85\u8bfb\u53d6"}
    </StatusBadge>
  );
}
export interface OperationsOverviewBlocksProps {
  readonly snapshot: OperationsOverviewSnapshot | null;
  readonly loading?: boolean;
  readonly navigate: (destination: OperationsDestination) => void;
  readonly now?: number;
}
/** Independent product-operations blocks; all layout and surfaces are DS components. */
export function OperationsOverviewMetrics({
  snapshot: s,
  loading,
  navigate,
  now = Date.now(),
}: OperationsOverviewBlocksProps) {
  return (
    <MetricGrid
      aria-label={"\u8fd0\u8425\u5173\u952e\u6307\u6807"}
      layout="summary"
      columns={4}
      loading={loading ?? false}
      items={definitions.map((d) => {
        const source = s?.[d.id],
          stale = source && operationsSourceStale(source, now),
          ready = source?.state === "ready" && !stale;
        const values: Record<string, ReactNode> = {
          capabilities: s?.capabilities.data?.total,
          content: s?.content.data?.published,
          configuration: s?.configuration.data
            ? "v" + s.configuration.data.revision
            : null,
          runtime: s?.runtime.data?.issues,
        };
        return {
          id: d.id,
          label: d.label,
          icon: d.icon,
          value: ready ? values[d.id] : "\u2014",
          description: <SourceState source={source} now={now} />,
          tone:
            d.id === "runtime" && ready && s!.runtime.data!.issues > 0
              ? "warning"
              : "brand",
          href: d.destination,
          onLinkClick: (e) => {
            if (
              e.button === 0 &&
              !e.metaKey &&
              !e.ctrlKey &&
              !e.shiftKey &&
              !e.altKey
            ) {
              e.preventDefault();
              navigate(d.destination);
            }
          },
        };
      })}
    />
  );
}
export function OperationsOverviewAttention({
  snapshot: s,
  navigate,
  now = Date.now(),
}: OperationsOverviewBlocksProps) {
  const tasks: {
    id: string;
    label: string;
    description: string;
    destination: OperationsDestination;
    icon: IconName;
    tone: "warning" | "neutral" | "info";
  }[] = [];
  for (const d of definitions) {
    const source = s?.[d.id];
    if (!source) continue;
    if (source.state !== "ready" || operationsSourceStale(source, now))
      tasks.push({
        id: d.id,
        label:
          d.label +
          (source.state === "ready"
            ? "\u9700\u8981\u91cd\u65b0\u89c2\u6d4b"
            : sourceLabels[source.state]),
        description:
          source.state === "denied"
            ? "\u8bf7\u7531\u6709\u6743\u9650\u7684\u8fd0\u8425\u4eba\u5458\u6838\u5bf9\u5f53\u524d\u8303\u56f4\u3002"
            : "\u8bfb\u53d6\u53ef\u4fe1\u6570\u636e\u540e\u624d\u80fd\u5224\u65ad\u5f53\u524d\u72b6\u6001\u3002",
        destination: d.destination,
        icon: d.icon,
        tone:
          source.state === "unavailable" || source.state === "ready"
            ? "warning"
            : "neutral",
      });
  }
  if (
    s?.content.state === "ready" &&
    !operationsSourceStale(s.content, now) &&
    s.content.data.drafts > 0
  )
    tasks.push({
      id: "drafts",
      label:
        s.content.data.drafts +
        " \u9879\u5185\u5bb9\u8349\u7a3f\u5f85\u5904\u7406",
      description:
        "\u6838\u5bf9\u5185\u5bb9\u4e0e\u53d1\u5e03\u8303\u56f4\u540e\u518d\u53d1\u5e03\u3002",
      destination: "content",
      icon: "edit",
      tone: "info",
    });
  if (
    s?.runtime.state === "ready" &&
    !operationsSourceStale(s.runtime, now) &&
    (s.runtime.data.issues > 0 || s.runtime.data.unknown > 0)
  )
    tasks.unshift({
      id: "runtime-issues",
      label:
        s.runtime.data.issues +
        " \u9879\u8fd0\u884c\u95ee\u9898\uff0c" +
        s.runtime.data.unknown +
        " \u9879\u7ed3\u679c\u5f85\u786e\u8ba4",
      description:
        "\u5b9a\u4f4d\u539f\u8bf7\u6c42\u548c\u5f71\u54cd\u8303\u56f4\uff0c\u5148\u5bf9\u8d26\u518d\u5904\u7406\u3002",
      destination: "runtime",
      icon: "warning",
      tone: "warning",
    });
  return (
    <Section
      headerVariant="plain"
      title={"\u8fd0\u8425\u5f85\u529e"}
      icon="clipboard"
    >
      <Card appearance="brand">
        <CardContent>
          <PanelList
            empty={
              s
                ? "\u5df2\u8bfb\u53d6\u7684\u6570\u636e\u4e2d\u6682\u65e0\u5f85\u529e"
                : "\u8bfb\u53d6\u6570\u636e\u540e\u751f\u6210\u5f85\u529e"
            }
          >
            {tasks.map((t) => (
              <PanelItem
                key={t.id}
                lead={<Icon name={t.icon} size="sm" />}
                main={
                  <TableTitleCell
                    title={t.label}
                    description={t.description}
                    onTitleClick={() => navigate(t.destination)}
                  />
                }
                trail={
                  <StatusBadge tone={t.tone}>
                    {"\u5f85\u5904\u7406"}
                  </StatusBadge>
                }
              />
            ))}
          </PanelList>
        </CardContent>
      </Card>
    </Section>
  );
}
export function OperationsOverviewChanges({
  snapshot: s,
  navigate,
  now = Date.now(),
}: OperationsOverviewBlocksProps) {
  const source = s?.audit;
  return (
    <Section
      headerVariant="plain"
      title={"\u8fd1\u671f\u53d8\u66f4"}
      icon="clock"
      action={
        <Button variant="ghost" onClick={() => navigate("audit")}>
          {"\u5168\u90e8\u8bb0\u5f55"}
        </Button>
      }
    >
      <Card appearance="brand">
        <CardContent>
          {source?.state === "ready" ? (
            <>
              <SourceState source={source} now={now} />
              <PanelList
                empty={"\u5f53\u524d\u8303\u56f4\u6682\u65e0\u53d8\u66f4"}
              >
                {source.data.items.map((item) => (
                  <PanelItem
                    key={item.id}
                    lead={<Icon name="clock" size="sm" />}
                    main={
                      <TableTitleCell
                        title={item.label}
                        description={new Date(item.occurredAt).toLocaleString(
                          "zh-CN",
                          { timeZone: "Asia/Shanghai" },
                        )}
                        onTitleClick={() => navigate(item.destination)}
                      />
                    }
                    trail={
                      <Button variant="ghost" onClick={() => navigate("audit")}>
                        {"\u67e5\u770b\u56de\u6267"}
                      </Button>
                    }
                  />
                ))}
              </PanelList>
            </>
          ) : (
            <EmptyState
              title={
                source
                  ? sourceLabels[source.state]
                  : "\u5f85\u8bfb\u53d6\u53d8\u66f4"
              }
              description={
                "\u4ec5\u663e\u793a\u5f53\u524d\u6743\u9650\u8303\u56f4\u5185\u7684\u5b9e\u9645\u8bb0\u5f55\u3002"
              }
            />
          )}
        </CardContent>
      </Card>
    </Section>
  );
}
export function OperationsOverviewPage({
  adapter,
  navigate,
  tools,
}: {
  readonly adapter: OperationsOverviewAdapter;
  readonly navigate: OperationsOverviewBlocksProps["navigate"];
  readonly tools?: ReactNode;
}) {
  const [snapshot, setSnapshot] = useState<OperationsOverviewSnapshot | null>(
      null,
    ),
    [loading, setLoading] = useState(true),
    [failed, setFailed] = useState(false),
    [revision, setRevision] = useState(0),
    [now, setNow] = useState(Date.now);
  const owner = useRef(adapter);
  const active = owner.current === adapter ? snapshot : null;
  useEffect(() => {
    owner.current = adapter;
    const abort = new AbortController();
    setSnapshot(null);
    setLoading(true);
    setFailed(false);
    void adapter
      .read(AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]))
      .then((value) => {
        if (!abort.signal.aborted) {
          setSnapshot(parseOperationsOverview(value));
          setNow(Date.now());
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [adapter, revision]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <ViewLayout>
      <ViewHeader
        title={"\u8fd0\u8425\u6982\u89c8"}
        icon="graph"
        description={
          "\u4ece\u4ea7\u54c1\u80fd\u529b\u3001\u5185\u5bb9\u548c\u8fd0\u884c\u4e8b\u5b9e\u786e\u5b9a\u4e0b\u4e00\u6b65\u3002"
        }
        action={
          <>
            {tools}
            <Button
              variant="outline"
              disabled={loading}
              onClick={() => setRevision((v) => v + 1)}
            >
              <Icon name="refresh" size="sm" />
              {"\u5237\u65b0\u6982\u89c8"}
            </Button>
          </>
        }
      />
      {failed && (
        <FieldDescription role="status">
          {
            "\u6982\u89c8\u6682\u4e0d\u53ef\u8bfb\u53d6\uff0c\u8bf7\u91cd\u8bd5\u3002\u672a\u53d6\u5f97\u7684\u6570\u636e\u4e0d\u4f5c\u4e3a\u6b63\u5e38\u6216\u96f6\u503c\u3002"
          }
        </FieldDescription>
      )}
      <OperationsOverviewMetrics
        snapshot={active}
        loading={loading}
        navigate={navigate}
        now={now}
      />
      <Grid columns={1} className="lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <OperationsOverviewAttention
          snapshot={active}
          navigate={navigate}
          now={now}
        />
        <OperationsOverviewChanges
          snapshot={active}
          navigate={navigate}
          now={now}
        />
      </Grid>
    </ViewLayout>
  );
}

"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  ViewLayout,
  ViewHeader,
  Section,
  PanelCard,
  PanelList,
  PanelItem,
  TableTitleCell,
  Input,
  Button,
  EmptyState,
  FieldDescription,
  StatusBadge,
  FilterBar,
} from "@vxture/design-system";
export interface ProductActivityItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly occurredAt: string;
  readonly href: string;
  readonly status: string;
}
export interface ProductActivityAdapter {
  read(signal: AbortSignal): Promise<readonly ProductActivityItem[]>;
}
export function ProductActivityPage({
  adapter,
  onNavigate,
}: {
  adapter: ProductActivityAdapter;
  onNavigate: (href: string) => void;
}) {
  const [data, setData] = useState<{
      owner: ProductActivityAdapter;
      items: readonly ProductActivityItem[];
    } | null>(null),
    [error, setError] = useState(false),
    [revision, setRevision] = useState(0),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    setData(null);
    setBusy(true);
    setError(false);
    void adapter
      .read(AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]))
      .then((items) => {
        if (abort.signal.aborted) return;
        if (
          items.length > 100 ||
          items.some(
            (i) =>
              !i.id ||
              !i.href.startsWith("/") ||
              i.href.startsWith("//") ||
              /[\\]/.test(i.href) ||
              !Number.isFinite(Date.parse(i.occurredAt)),
          )
        )
          throw Error();
        setData({
          owner: adapter,
          items: [...items].sort(
            (a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt),
          ),
        });
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => abort.abort();
  }, [adapter, revision]);
  return (
    <ViewLayout>
      <ViewHeader
        title={"\u6700\u8fd1\u6d3b\u52a8"}
        icon="clock"
        description={
          "\u4ece\u6700\u8fd1\u66f4\u65b0\u7ee7\u7eed\u5de5\u4f5c\uff0c\u76f4\u8fbe\u5de5\u4f5c\u8be6\u60c5\u3001\u6267\u884c\u8fdb\u5c55\u548c\u7ed3\u679c\u3002"
        }
        action={
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setRevision((n) => n + 1)}
          >
            {"\u5237\u65b0\u6d3b\u52a8"}
          </Button>
        }
      />
      {error ? (
        <EmptyState
          title={"\u6700\u8fd1\u6d3b\u52a8\u4e0d\u53ef\u8bfb\u53d6"}
        />
      ) : (
        <Section
          title={"\u5f53\u524d\u7a7a\u95f4\u66f4\u65b0"}
          icon="workspace"
          headerVariant="plain"
        >
          <PanelCard
            level={2}
            title={"\u6700\u8fd1\u5de5\u4f5c\u66f4\u65b0"}
            icon="clock"
          >
            <PanelList
              empty={
                busy
                  ? "\u6b63\u5728\u8bfb\u53d6\u6d3b\u52a8"
                  : "\u5f53\u524d\u7a7a\u95f4\u6682\u65e0\u6d3b\u52a8"
              }
            >
              {(data?.owner === adapter ? data.items : []).map((item) => (
                <PanelItem
                  key={item.id}
                  main={
                    <TableTitleCell
                      title={item.title}
                      description={
                        new Date(item.occurredAt).toLocaleString("zh-CN") +
                        " · " +
                        item.description
                      }
                      onTitleClick={() => onNavigate(item.href)}
                    />
                  }
                  trail={
                    <StatusBadge tone="neutral">{item.status}</StatusBadge>
                  }
                />
              ))}
            </PanelList>
            <FieldDescription>
              {
                "\u663e\u793a\u5f53\u524d\u53ef\u8bbf\u95ee\u5de5\u4f5c\u7684\u6700\u8fd1\u66f4\u65b0\uff0c\u4e0d\u4ee3\u66ff\u5b8c\u6574\u64cd\u4f5c\u5ba1\u8ba1\u3002"
              }
            </FieldDescription>
          </PanelCard>
        </Section>
      )}
    </ViewLayout>
  );
}
export interface ProductHelpTopic {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly paragraphs: readonly string[];
  readonly actions?: readonly {
    readonly label: string;
    readonly href: string;
  }[];
}
export function ProductHelpPage({
  topics,
  onNavigate,
  tools,
}: {
  topics: readonly ProductHelpTopic[];
  onNavigate: (href: string) => void;
  tools?: ReactNode;
}) {
  const [query, setQuery] = useState(""),
    [selected, setSelected] = useState<string | null>(null),
    visible = topics.filter((t) =>
      (t.title + t.category + t.paragraphs.join(" "))
        .toLowerCase()
        .includes(query.toLowerCase()),
    ),
    detail = topics.find((t) => t.id === selected);
  return (
    <ViewLayout>
      <ViewHeader
        title={"\u5e2e\u52a9\u4e2d\u5fc3"}
        icon="help"
        description={
          "\u4e86\u89e3\u5f53\u524d\u5de5\u4f5c\u6d41\u7a0b\u548c\u64cd\u4f5c\u8fb9\u754c\uff0c\u627e\u5230\u9700\u8981\u7684\u529f\u80fd\u5165\u53e3\u3002"
        }
        action={tools}
      />
      <FilterBar
        search={
          <Input
            aria-label={"\u641c\u7d22\u5e2e\u52a9"}
            placeholder={"\u641c\u7d22\u4e3b\u9898\u6216\u64cd\u4f5c"}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        }
      />
      {detail ? (
        <PanelCard
          level={2}
          title={detail.title}
          icon="file-text"
          action={
            <Button variant="ghost" onClick={() => setSelected(null)}>
              {"\u8fd4\u56de\u76ee\u5f55"}
            </Button>
          }
        >
          {detail.paragraphs.map((p, i) => (
            <FieldDescription key={i}>{p}</FieldDescription>
          ))}
          {detail.actions?.map((a) => (
            <Button
              key={a.href}
              variant="outline"
              onClick={() => onNavigate(a.href)}
            >
              {a.label}
            </Button>
          ))}
        </PanelCard>
      ) : (
        <PanelCard level={2} title={"\u4f7f\u7528\u4e3b\u9898"} icon="help">
          <PanelList
            empty={"\u6ca1\u6709\u5339\u914d\u7684\u5e2e\u52a9\u4e3b\u9898"}
          >
            {visible.map((t) => (
              <PanelItem
                key={t.id}
                main={
                  <TableTitleCell
                    title={t.title}
                    description={t.category}
                    onTitleClick={() => setSelected(t.id)}
                  />
                }
              />
            ))}
          </PanelList>
        </PanelCard>
      )}
    </ViewLayout>
  );
}

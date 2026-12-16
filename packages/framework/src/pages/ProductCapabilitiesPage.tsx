"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  ViewLayout,
  ViewHeader,
  Section,
  PanelCard,
  DataTable,
  TableTitleCell,
  DetailList,
  DetailRow,
  StatusBadge,
  Button,
  Input,
  NativeSelect,
  FieldDescription,
  EmptyState,
  Spinner,
  FilterBar,
} from "@vxture/design-system";
import {
  defineProductCapabilities,
  resolveProductCapabilities,
  type ProductCapabilityDefinition,
  type ProductCapabilityView,
} from "../contracts/capabilities.js";
import {
  defineConfigurationRegistry,
  type ConfigurationRegistry,
  type ConfigurationValues,
} from "../contracts/configuration.js";
export interface ProductCapabilitiesSnapshot {
  readonly scopeKey: string;
  readonly generation: number;
  readonly revision: number;
  readonly registry: ConfigurationRegistry;
  readonly values: ConfigurationValues;
  readonly definitions: readonly ProductCapabilityDefinition[];
  readonly actions: readonly string[];
}
export interface ProductCapabilitiesAdapter {
  read(signal: AbortSignal): Promise<ProductCapabilitiesSnapshot>;
}
const labels = {
  draft: "\u8349\u7a3f",
  enabled: "\u5df2\u542f\u7528",
  disabled: "\u5df2\u505c\u7528",
  unavailable: "\u672a\u53d6\u5f97\u751f\u6548\u503c",
};
const show = (v: unknown) =>
  v === true ? "\u662f" : v === false ? "\u5426" : String(v);
export function ProductCapabilitiesPage({
  adapter,
  onConfigure,
  onEntry,
  tools,
}: {
  adapter: ProductCapabilitiesAdapter;
  onConfigure: (definition: ProductCapabilityDefinition) => void;
  onEntry: (href: string) => void;
  tools?: ReactNode;
}) {
  const [state, setState] = useState<{
      owner: ProductCapabilitiesAdapter;
      revision: number;
      items: readonly ProductCapabilityView[];
    } | null>(null),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(true),
    [reload, setReload] = useState(0),
    [query, setQuery] = useState(""),
    [category, setCategory] = useState("all"),
    [selected, setSelected] = useState<string | null>(null);
  const data = state?.owner === adapter ? state : null;
  useEffect(() => {
    const abort = new AbortController();
    setState(null);
    setBusy(true);
    setError(false);
    setSelected(null);
    void adapter
      .read(AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]))
      .then((value) => {
        if (abort.signal.aborted) return;
        if (
          !value.scopeKey ||
          !Number.isSafeInteger(value.generation) ||
          value.generation < 0 ||
          !Number.isSafeInteger(value.revision) ||
          value.revision < 0 ||
          !Array.isArray(value.actions)
        )
          throw Error();
        const registry = defineConfigurationRegistry(value.registry),
          definitions = defineProductCapabilities(
            value.definitions,
            registry,
            value.actions,
          );
        setState({
          owner: adapter,
          revision: value.revision,
          items: resolveProductCapabilities(definitions, value.values),
        });
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => abort.abort();
  }, [adapter, reload]);
  const items = data?.items ?? [],
    filtered = items.filter(
      (i) =>
        (category === "all" || i.definition.category === category) &&
        (i.definition.label + " " + i.definition.description)
          .toLowerCase()
          .includes(query.toLowerCase()),
    ),
    detail = items.find((i) => i.definition.id === selected);
  return (
    <ViewLayout>
      <ViewHeader
        title={"\u4ea7\u54c1\u80fd\u529b"}
        icon="squares-four"
        description={
          "\u67e5\u770b\u4e1a\u52a1\u80fd\u529b\u4e0e\u751f\u6548\u914d\u7f6e\uff0c\u4ece\u80fd\u529b\u5b9a\u4e49\u76f4\u8fbe\u8fd0\u884c\u8bbe\u7f6e\u3002"
        }
        secondary={
          data ? (
            <StatusBadge tone="info">
              {"\u914d\u7f6e v" + data.revision}
            </StatusBadge>
          ) : undefined
        }
        action={
          <>
            {tools}
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setReload((n) => n + 1)}
            >
              {"\u8bfb\u53d6\u6700\u65b0"}
            </Button>
          </>
        }
      />
      {busy ? (
        <Spinner />
      ) : error ? (
        <EmptyState
          title={"\u80fd\u529b\u76ee\u5f55\u6682\u4e0d\u53ef\u8bfb\u53d6"}
        />
      ) : (
        <>
          <FilterBar
            search={
              <Input
                aria-label={"\u641c\u7d22\u4ea7\u54c1\u80fd\u529b"}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  "\u641c\u7d22\u80fd\u529b\u540d\u79f0\u6216\u7528\u9014"
                }
              />
            }
          >
            <NativeSelect
              aria-label={"\u80fd\u529b\u5206\u7c7b"}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">{"\u5168\u90e8\u5206\u7c7b"}</option>
              {[...new Set(items.map((i) => i.definition.category))].map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ),
              )}
            </NativeSelect>
          </FilterBar>
          <PanelCard
            level={2}
            title={"\u4e1a\u52a1\u80fd\u529b\u76ee\u5f55"}
            icon="squares-four"
          >
            <DataTable
              rows={filtered}
              rowKey={(row) => row.definition.id}
              columns={[
                {
                  id: "name",
                  header: "\u80fd\u529b\u540d\u79f0",
                  cell: (row) => (
                    <TableTitleCell
                      title={row.definition.label}
                      description={row.definition.description}
                      onTitleClick={() => setSelected(row.definition.id)}
                    />
                  ),
                },
                {
                  id: "category",
                  header: "\u4e1a\u52a1\u5206\u7c7b",
                  cell: (row) => row.definition.category,
                },
                {
                  id: "version",
                  header: "\u5b9a\u4e49\u7248\u672c",
                  cell: (row) => row.definition.version,
                },
                {
                  id: "state",
                  header: "\u751f\u6548\u72b6\u6001",
                  cell: (row) => (
                    <StatusBadge
                      tone={
                        row.state === "enabled"
                          ? "success"
                          : row.state === "unavailable"
                            ? "warning"
                            : "neutral"
                      }
                    >
                      {labels[row.state]}
                    </StatusBadge>
                  ),
                },
                {
                  id: "settings",
                  header: "\u8fd0\u884c\u914d\u7f6e",
                  cell: (row) => (
                    <Button
                      variant="ghost"
                      disabled={!row.definition.configurationKeys?.length}
                      onClick={() => onConfigure(row.definition)}
                    >
                      {"\u914d\u7f6e\u80fd\u529b"}
                    </Button>
                  ),
                },
              ]}
              empty={
                <EmptyState
                  title={
                    "\u6682\u65e0\u5339\u914d\u7684\u4ea7\u54c1\u80fd\u529b"
                  }
                />
              }
            />
          </PanelCard>
          {detail && (
            <Section
              title={detail.definition.label}
              headerVariant="plain"
              icon="squares-four"
              action={
                <Button variant="ghost" onClick={() => setSelected(null)}>
                  {"\u6536\u8d77\u5b9a\u4e49"}
                </Button>
              }
            >
              <PanelCard
                title={"\u5b9a\u4e49\u4e0e\u914d\u7f6e"}
                icon="settings"
              >
                <DetailList columns={2}>
                  <DetailRow label={"\u6743\u9650\u52a8\u4f5c"}>
                    {detail.definition.permissionActions.join(" / ") ||
                      "\u672a\u58f0\u660e"}
                  </DetailRow>
                  <DetailRow label={"\u670d\u52a1\u4f9d\u8d56"}>
                    {detail.definition.dependencies.join(" / ") || "\u65e0"}
                  </DetailRow>
                  {Object.entries(detail.configuration).map(([key, value]) => (
                    <DetailRow key={key} label={key}>
                      {show(value)}
                    </DetailRow>
                  ))}
                </DetailList>
                {detail.definition.entryPoints.map((href) => (
                  <Button
                    key={href}
                    variant="outline"
                    onClick={() => onEntry(href)}
                  >
                    {"\u6253\u5f00\u4e1a\u52a1\u5165\u53e3"}
                  </Button>
                ))}
                <FieldDescription>
                  {
                    "\u5b9a\u4e49\u7531\u4ea7\u54c1\u4ee3\u7801\u7ba1\u7406\uff1b\u8fd0\u884c\u8c03\u6574\u7edf\u4e00\u901a\u8fc7\u914d\u7f6e\u9884\u89c8\u548c\u53d1\u5e03\u3002\u542f\u7528\u4e0d\u4ee3\u8868\u5df2\u83b7\u4e1a\u52a1\u6388\u6743\u3002"
                  }
                </FieldDescription>
              </PanelCard>
            </Section>
          )}
        </>
      )}
    </ViewLayout>
  );
}

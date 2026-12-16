"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  ViewLayout,
  ViewHeader,
  PanelCard,
  DataTable,
  TableTitleCell,
  StatusBadge,
  Button,
  Field,
  FieldLabel,
  Input,
  Textarea,
  FieldDescription,
  FieldError,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  FilterBar,
  EmptyState,
} from "@vxture/design-system";
import {
  ProductContentError,
  type ProductContentAdapter,
  type ProductContentJournal,
  type ProductContentDraft,
  type ProductContentVersion,
  type ProductContentCommand,
} from "../contracts/content.js";
const labels = {
  draft: "\u8349\u7a3f",
  published: "\u5df2\u53d1\u5e03",
  archived: "\u5df2\u5f52\u6863",
};
export interface ProductContentWorkspaceProps<T> {
  readonly adapter: ProductContentAdapter<T>;
  readonly journal: ProductContentJournal<T>;
  readonly tools?: ReactNode;
  readonly empty: () => T;
  readonly editor: (
    value: T,
    onChange: (value: T) => void,
    disabled: boolean,
  ) => ReactNode;
  readonly preview: (draft: ProductContentDraft<T>) => ReactNode;
}
/** Optional content workbench. Custom editors/renderers use a product schema; commands stay explicit. */
export function ProductContentWorkspace<T>({
  adapter,
  journal,
  empty,
  editor,
  preview,
  tools,
}: ProductContentWorkspaceProps<T>) {
  const [rows, setRows] = useState<readonly ProductContentVersion<T>[]>([]),
    [selected, setSelected] = useState<ProductContentVersion<T> | null>(null),
    [draft, setDraft] = useState<ProductContentDraft<T> | null>(null),
    [history, setHistory] = useState<readonly ProductContentVersion<T>[]>([]),
    [pending, setPending] = useState<ProductContentCommand<T> | null>(null),
    [confirm, setConfirm] = useState<ProductContentCommand<T> | null>(null),
    [previewing, setPreviewing] = useState(false),
    [note, setNote] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [query, setQuery] = useState(""),
    [reload, setReload] = useState(0),
    [ready, setReady] = useState(false);
  const focus = useRef<string | null>(null),
    owner = useRef(adapter),
    recoveryAttempts = useRef(new Map<string, number>());
  useEffect(() => {
    owner.current = adapter;
    const abort = new AbortController();
    setReady(false);
    setRows([]);
    setSelected(null);
    setDraft(null);
    setConfirm(null);
    setHistory([]);
    setError("");
    try {
      setPending(journal.read());
    } catch {
      setError(
        "\u56de\u6267\u65e5\u5fd7\u4e0d\u53ef\u7528\uff0c\u6682\u505c\u5199\u5165",
      );
      return;
    }
    void adapter
      .list(AbortSignal.any([abort.signal, AbortSignal.timeout(15000)]))
      .then((value) => {
        if (abort.signal.aborted) return;
        if (
          value.length > 200 ||
          value.some(
            (v) =>
              !v.id ||
              !Number.isSafeInteger(v.revision) ||
              !Object.hasOwn(labels, v.state),
          )
        )
          throw Error();
        setRows(value);
        try {
          setPending(journal.read());
        } catch {
          setError("\u56de\u6267\u65e5\u5fd7\u4e0d\u53ef\u7528");
          return;
        }
        setReady(true);
        const focused = value.find((v) => v.id === focus.current);
        if (focused) {
          setSelected(focused);
          setDraft({
            title: focused.title,
            summary: focused.summary,
            data: structuredClone(focused.data),
          });
        }
        focus.current = null;
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setError("\u5185\u5bb9\u6682\u4e0d\u53ef\u8bfb\u53d6");
      });
    return () => abort.abort();
  }, [adapter, journal, reload]);
  const sameOwner = owner.current === adapter;
  const locked = busy || !!pending || !ready || !sameOwner;
  useEffect(() => {
    if (
      !pending ||
      busy ||
      !ready ||
      (recoveryAttempts.current.get(pending.requestId) ?? 0) >= 6
    )
      return;
    const timer = setTimeout(() => void recover(), 1500);
    return () => clearTimeout(timer);
  }, [pending?.requestId, busy, ready]);
  const open = (row: ProductContentVersion<T>) => {
    setSelected(row);
    setDraft({
      title: row.title,
      summary: row.summary,
      data: structuredClone(row.data),
    });
    setNote("");
    setHistory([]);
  };
  const command = (
    kind: "save" | "publish" | "archive",
    restoreRevision?: number,
  ) => {
    if (!selected || !draft || !note.trim()) return;
    const base = {
      id: selected.id,
      expectedRevision: selected.revision,
      requestId: crypto.randomUUID(),
      note: note.trim(),
    };
    setConfirm(
      restoreRevision
        ? { ...base, kind: "restore", restoreRevision }
        : kind === "save"
          ? { ...base, kind, draft: structuredClone(draft) }
          : { ...base, kind },
    );
  };
  async function recover() {
    if (!pending || busy) return;
    recoveryAttempts.current.set(
      pending.requestId,
      (recoveryAttempts.current.get(pending.requestId) ?? 0) + 1,
    );
    setBusy(true);
    setError("");
    try {
      const receipt = await adapter.reconcile(
        pending,
        AbortSignal.timeout(15000),
      );
      if (owner.current !== adapter) return;
      if (!receipt) {
        setError(
          "\u539f\u8bf7\u6c42\u5c1a\u65e0\u786e\u8ba4\u56de\u6267\uff0c\u8bf7\u7ee7\u7eed\u67e5\u8be2",
        );
        return;
      }
      if (
        receipt.id !== pending.id ||
        receipt.requestId !== pending.requestId ||
        receipt.revision !== pending.expectedRevision + 1
      )
        throw Error();
      journal.write(null);
      focus.current = pending.id;
      setPending(null);
      setReload((n) => n + 1);
    } catch {
      setError("\u539f\u56de\u6267\u6682\u4e0d\u53ef\u67e5\u8be2");
    } finally {
      setBusy(false);
    }
  }
  async function apply() {
    const c = confirm;
    if (!c || locked) return;
    setError("");
    try {
      journal.write(c);
    } catch {
      setError(
        "\u56de\u6267\u65e5\u5fd7\u4e0d\u53ef\u7528\uff0c\u672a\u53d1\u8d77\u8bf7\u6c42",
      );
      return;
    }
    setPending(c);
    setConfirm(null);
    setBusy(true);
    try {
      const receipt = await adapter.apply(c, AbortSignal.timeout(15000));
      if (owner.current !== adapter) return;
      if (
        receipt.id !== c.id ||
        receipt.requestId !== c.requestId ||
        receipt.revision !== c.expectedRevision + 1
      )
        throw Error();
      journal.write(null);
      focus.current = c.id;
      setPending(null);
      setReload((n) => n + 1);
    } catch (e) {
      if (
        e instanceof ProductContentError &&
        ["denied", "conflict", "invalid_input", "not_found"].includes(e.code)
      ) {
        try {
          journal.write(null);
          setPending(null);
        } catch {}
        setError(
          e.code === "conflict"
            ? "\u7248\u672c\u5df2\u53d8\u66f4\uff0c\u8bf7\u91cd\u65b0\u8bfb\u53d6\u5e76\u6838\u5bf9\u8349\u7a3f"
            : "\u5f53\u524d\u64cd\u4f5c\u88ab\u62d2\u7edd",
        );
      } else
        setError(
          "\u7ed3\u679c\u5f85\u786e\u8ba4\uff0c\u8bf7\u67e5\u8be2\u539f\u56de\u6267\uff0c\u4e0d\u8981\u91cd\u590d\u53d1\u5e03",
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <ViewLayout>
      <ViewHeader
        title={"\u4ea7\u54c1\u5185\u5bb9"}
        icon="file-text"
        description={
          "\u4ece\u8349\u7a3f\u5230\u53d1\u5e03\uff0c\u4fdd\u7559\u7248\u672c\u4e0e\u6bcf\u4e00\u6b21\u53d8\u66f4\u56de\u6267\u3002"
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
            <Button
              disabled={locked}
              onClick={() =>
                open({
                  id: crypto.randomUUID(),
                  revision: 0,
                  state: "draft",
                  updatedAt: new Date().toISOString(),
                  published: null,
                  title: "",
                  summary: "",
                  data: empty(),
                })
              }
            >
              {"\u65b0\u5efa\u5185\u5bb9"}
            </Button>
          </>
        }
      />
      {error && <FieldError>{error}</FieldError>}
      {pending && (
        <PanelCard
          level={2}
          title={"\u539f\u8bf7\u6c42\u5f85\u786e\u8ba4"}
          icon="timer"
          tone="warning"
          action={
            <Button disabled={busy} onClick={() => void recover()}>
              {"\u67e5\u8be2\u539f\u56de\u6267"}
            </Button>
          }
        >
          <FieldDescription>{pending.requestId}</FieldDescription>
        </PanelCard>
      )}
      <FilterBar
        search={
          <Input
            aria-label={"\u641c\u7d22\u5185\u5bb9"}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={"\u641c\u7d22\u6807\u9898\u6216\u8bf4\u660e"}
          />
        }
      />
      <PanelCard level={2} title={"\u5185\u5bb9\u76ee\u5f55"} icon="file-text">
        <DataTable
          rows={(sameOwner ? rows : []).filter((r) =>
            (r.title + " " + r.summary).includes(query),
          )}
          rowKey={(row) => row.id}
          loading={!ready && !error}
          columns={[
            {
              id: "title",
              header: "\u5185\u5bb9\u6807\u9898",
              cell: (row) => (
                <TableTitleCell
                  title={row.title}
                  description={row.summary}
                  onTitleClick={() => {
                    if (!locked) open(row);
                  }}
                />
              ),
            },
            {
              id: "state",
              header: "\u5f53\u524d\u72b6\u6001",
              cell: (row) => (
                <StatusBadge
                  tone={row.state === "published" ? "success" : "neutral"}
                >
                  {labels[row.state]}
                </StatusBadge>
              ),
            },
            {
              id: "revision",
              header: "\u7f16\u8f91 / \u53d1\u5e03\u7248\u672c",
              cell: (row) =>
                "v" +
                row.revision +
                " / " +
                (row.published
                  ? "v" + row.published.revision
                  : "\u672a\u53d1\u5e03"),
            },
            {
              id: "time",
              header: "\u6700\u8fd1\u66f4\u65b0",
              cell: (row) => new Date(row.updatedAt).toLocaleString("zh-CN"),
            },
          ]}
          empty={<EmptyState title={"\u6682\u65e0\u5185\u5bb9"} />}
        />
      </PanelCard>
      {sameOwner && selected && draft && (
        <PanelCard
          level={2}
          title={
            selected.revision
              ? selected.title
              : "\u65b0\u5185\u5bb9\u8349\u7a3f"
          }
          icon="edit"
          action={
            <Button
              variant="ghost"
              disabled={locked}
              onClick={() => {
                setSelected(null);
                setDraft(null);
              }}
            >
              {"\u5173\u95ed\u7f16\u8f91"}
            </Button>
          }
        >
          <Field>
            <FieldLabel>{"\u5185\u5bb9\u6807\u9898"}</FieldLabel>
            <Input
              aria-label={"\u5185\u5bb9\u6807\u9898"}
              disabled={locked}
              maxLength={120}
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>{"\u5185\u5bb9\u8bf4\u660e"}</FieldLabel>
            <Textarea
              aria-label={"\u5185\u5bb9\u8bf4\u660e"}
              disabled={locked}
              maxLength={1000}
              value={draft.summary}
              onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
            />
          </Field>
          {editor(draft.data, (data) => setDraft({ ...draft, data }), locked)}
          <Field>
            <FieldLabel>{"\u53d8\u66f4\u8bf4\u660e"}</FieldLabel>
            <Input
              aria-label={"\u53d8\u66f4\u8bf4\u660e"}
              disabled={locked}
              value={note}
              maxLength={2000}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewing(true)}>
              {"\u9884\u89c8\u5185\u5bb9"}
            </Button>
            <Button
              disabled={locked || !draft.title.trim() || !note.trim()}
              onClick={() => command("save")}
            >
              {"\u4fdd\u5b58\u8349\u7a3f"}
            </Button>
            <Button
              disabled={
                locked ||
                selected.revision === 0 ||
                selected.state !== "draft" ||
                !note.trim() ||
                JSON.stringify({
                  title: selected.title,
                  summary: selected.summary,
                  data: selected.data,
                }) !== JSON.stringify(draft)
              }
              onClick={() => command("publish")}
            >
              {"\u53d1\u5e03\u7248\u672c"}
            </Button>
            <Button
              variant="outline"
              disabled={
                locked ||
                !selected.revision ||
                selected.state === "archived" ||
                !note.trim()
              }
              onClick={() => command("archive")}
            >
              {"\u5f52\u6863\u5185\u5bb9"}
            </Button>
            <Button
              variant="ghost"
              disabled={locked || !selected.revision}
              onClick={() => {
                setBusy(true);
                void adapter
                  .history(selected.id, AbortSignal.timeout(15000))
                  .then(setHistory)
                  .catch(() => setError("\u5386\u53f2\u4e0d\u53ef\u8bfb\u53d6"))
                  .finally(() => setBusy(false));
              }}
            >
              {"\u7248\u672c\u5386\u53f2"}
            </Button>
          </DialogFooter>
          <FieldDescription>
            {
              "\u5148\u4fdd\u5b58\u8349\u7a3f\uff0c\u518d\u9884\u89c8\u548c\u786e\u8ba4\u53d1\u5e03\u3002\u4fee\u6539\u8349\u7a3f\u4e0d\u8986\u76d6\u5f53\u524d\u5df2\u53d1\u5e03\u7248\u672c\uff0c\u6062\u590d\u5386\u53f2\u4e5f\u53ea\u751f\u6210\u65b0\u8349\u7a3f\u3002"
            }
          </FieldDescription>
          {history.length > 0 && (
            <DataTable
              rows={history}
              rowKey={(r) => String(r.revision)}
              columns={[
                {
                  id: "version",
                  header: "\u5386\u53f2\u7248\u672c",
                  cell: (r) => "v" + r.revision,
                },
                {
                  id: "title",
                  header: "\u5185\u5bb9\u6807\u9898",
                  cell: (r) => r.title,
                },
                {
                  id: "restore",
                  header: "\u64cd\u4f5c",
                  cell: (r) => (
                    <Button
                      variant="ghost"
                      disabled={locked || !note.trim()}
                      onClick={() => command("save", r.revision)}
                    >
                      {"\u6062\u590d\u4e3a\u8349\u7a3f"}
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </PanelCard>
      )}
      <Dialog open={previewing} onOpenChange={setPreviewing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{"\u5185\u5bb9\u9884\u89c8"}</DialogTitle>
            <DialogDescription>
              {
                "\u9884\u89c8\u5f53\u524d\u8349\u7a3f\uff0c\u5c1a\u672a\u53d1\u5e03\u3002"
              }
            </DialogDescription>
          </DialogHeader>
          {draft && preview(draft)}
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!confirm}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{"\u786e\u8ba4\u5185\u5bb9\u53d8\u66f4"}</DialogTitle>
            <DialogDescription>
              {confirm &&
                {
                  save: "\u4fdd\u5b58\u8349\u7a3f",
                  publish: "\u53d1\u5e03\u7248\u672c",
                  archive: "\u5f52\u6863\u5185\u5bb9",
                  restore: "\u6062\u590d\u4e3a\u8349\u7a3f",
                }[confirm.kind] +
                  " \u00b7 v" +
                  confirm?.expectedRevision +
                  " \u2192 v" +
                  ((confirm?.expectedRevision ?? 0) + 1)}
            </DialogDescription>
          </DialogHeader>
          {confirm?.kind === "publish" && draft && preview(draft)}
          <FieldDescription>{confirm?.note}</FieldDescription>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>
              {"\u8fd4\u56de\u7f16\u8f91"}
            </Button>
            <Button disabled={locked} onClick={() => void apply()}>
              {"\u786e\u8ba4\u53d8\u66f4"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ViewLayout>
  );
}

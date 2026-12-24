"use client";
import { productCapabilities } from "./governance-model";
import { useEffect, useMemo, useState } from "react";
import { ConfigurationError, type Plane } from "@vxturestudio/app-framework/contracts";
import { createConfigurationEditor, type ConfigurationEditor, type ConfigurationEditorStore, type WorkflowContext } from "@vxturestudio/app-framework/pages";
import { ConfigurationWorkspace, RoleWorkspace, SettingsPageTemplate, type LocalRoleAdapter, type LocalRoleJournal } from "@vxturestudio/app-framework/pages/react";
import { ViewLayout, ViewHeader, Button, EmptyState, Spinner, DataTable, StatusBadge, Field, FieldLabel, FieldDescription, NativeSelect, Popover, PopoverTrigger, PopoverContent, Icon } from "@vxture/design-system";
import { useShowcaseProductState } from "./product-shell";
import { actionLabels } from "./governance-model";
export const governanceScenarios = ["normal", "readonly", "denied", "conflict", "unknown", "unavailable", "audit_failure"] as const;
const scenarioLabels = ["\u6b63\u5e38\u6d41\u7a0b", "\u53ea\u8bfb\u6743\u9650", "\u51c6\u5165\u62d2\u7edd", "\u7248\u672c\u51b2\u7a81", "\u56de\u6267\u4e22\u5931", "\u670d\u52a1\u4e0d\u53ef\u7528", "\u5ba1\u8ba1\u5931\u8d25\u56de\u6eda"];
export function governanceClient(plane: Plane, workspace: string, scenario: string) {
    const base = plane === "workforce" ? "/api/operations/dev/governance" : "/api/dev/governance";
    async function call(operation: string, signal: AbortSignal, body?: unknown) {
        const response = await fetch(base + "?" + new URLSearchParams({ operation, workspace, scenario }), { method: body === undefined ? "GET" : "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]), ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
        const text = await response.text();
        if (text.length > 512000)
            throw Error();
        const value = JSON.parse(text);
        if (!response.ok) {
            const code = typeof value.code === "string" ? value.code : "unavailable";
            throw new ConfigurationError(code);
        }
        return value;
    }
    return { call, bootstrap: (signal: AbortSignal): Promise<{
            context: WorkflowContext;
            sample: true;
        }> => call("bootstrap", signal), configuration: { read: (signal: AbortSignal) => call("configuration", signal), history: (signal: AbortSignal) => call("history", signal), preview: (command: unknown, signal: AbortSignal) => call("preview", signal, { command }), apply: (command: unknown, token: string, signal: AbortSignal) => call("apply", signal, { command, token }), reconcile: (command: unknown, signal: AbortSignal) => call("reconcile", signal, { command }) }, roles: { read: (signal: AbortSignal) => call("roles", signal), apply: (command: unknown, signal: AbortSignal) => call("role-apply", signal, { command }), reconcile: (command: unknown, signal: AbortSignal) => call("role-reconcile", signal, { command }) } satisfies LocalRoleAdapter };
}
function configurationStore(): ConfigurationEditorStore {
    const key = (context: WorkflowContext) => "vxf:configuration:" + JSON.stringify(context);
    return { read(context) { const raw = sessionStorage.getItem(key(context)); if (raw && raw.length > 100000)
            throw Error(); return raw ? JSON.parse(raw) : { draft: null, pending: null }; }, write(context, value) { sessionStorage.setItem(key(context), JSON.stringify(value)); } };
}
function roleJournal(context: WorkflowContext): LocalRoleJournal {
    const key = "vxf:roles:" + JSON.stringify(context);
    return { read() { const raw = sessionStorage.getItem(key); if (raw && raw.length > 65536)
            throw Error(); return raw ? JSON.parse(raw) : null; }, write(command) { if (command)
            sessionStorage.setItem(key, JSON.stringify(command));
        else
            sessionStorage.removeItem(key); } };
}
export function SampleTools({ scenario, navigate, path }: {
    scenario: string;
    navigate: (href: string) => void;
    path: string;
}) { return <Popover><PopoverTrigger render={<Button variant="ghost"><Icon name="settings" size="sm"/>{"\u6837\u672c\u573a\u666f"}</Button>}/><PopoverContent align="end"><Field><FieldLabel htmlFor="governance-scenario">{"\u5f00\u53d1\u6837\u672c"}</FieldLabel><NativeSelect id="governance-scenario" value={scenario} onChange={event => navigate(path + "?scenario=" + event.target.value)}>{governanceScenarios.map((value, i) => <option key={value} value={value}>{scenarioLabels[i]}</option>)}</NativeSelect><FieldDescription>{"\u4ec5\u4e3a\u672c\u5730\u6837\u672c\uff0c\u4e0d\u521b\u5efa\u5e73\u53f0\u8d44\u683c\u3002"}</FieldDescription></Field></PopoverContent></Popover>; }
export function FrameGovernancePage({ plane, section, scenario = "normal", capability, navigate }: {
    plane: Plane;
    section: string;
    capability?: string;
    scenario?: string;
    navigate: (href: string) => void;
}) {
    const { workspaceKey } = useShowcaseProductState(plane), workspace = plane === "workforce" ? "organization-default" : workspaceKey;
    const sample = governanceScenarios.includes(scenario as typeof governanceScenarios[number]) ? scenario : "normal";
    const client = useMemo(() => governanceClient(plane, workspace, sample), [plane, workspace, sample]);
    const [connected, setConnected] = useState<{
        client: typeof client;
        context: WorkflowContext;
        editor: ConfigurationEditor;
    } | null>(null), [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
    useEffect(() => { const abort = new AbortController(); let editor: ConfigurationEditor | null = null; setConnected(null); setFailed(false); void client.bootstrap(abort.signal).then(result => { if (abort.signal.aborted)
        return; if (result.sample !== true || result.context.plane !== plane)
        throw Error(); editor = createConfigurationEditor({ context: result.context, adapter: client.configuration, store: configurationStore(), requestId: () => crypto.randomUUID() }); setConnected({ client, context: result.context, editor }); }).catch(() => { if (!abort.signal.aborted)
        setFailed(true); }); return () => { abort.abort(); editor?.dispose(); }; }, [client, retry]);
    const active = connected?.client === client ? connected : null, prefix = plane === "workforce" ? "/operations/frame" : "/frame";
    const sectionPath = (value: string) => prefix + "/" + (value === "settings-versions" ? "settings/versions" : value === "settings-audit" ? "settings/audit" : value);
    const path = sectionPath(section), tools = <><SampleTools scenario={sample} path={path} navigate={navigate}/><Button variant="ghost" onClick={() => navigate(sectionPath(plane === "workforce" ? "audit" : "settings-audit") + (sample === "normal" ? "" : "?scenario=" + sample))}>{"\u53d8\u66f4\u5ba1\u8ba1"}</Button></>;
    const content = active
        ? <ConnectedGovernance key={JSON.stringify(active.context) + sample} {...{ active, plane, section, sample, navigate, prefix, tools }} {...(capability?{capability}:{})}/>
        : <ViewLayout><ViewHeader title={"\u914d\u7f6e\u4e0e\u6743\u9650"}/>{failed ? <EmptyState title={"\u672c\u5730\u6837\u672c\u6682\u4e0d\u53ef\u7528"} action={<Button onClick={() => setRetry(n => n + 1)}>{"\u91cd\u65b0\u8bfb\u53d6"}</Button>}/> : <Spinner />}</ViewLayout>;
    if (plane === "workforce") return content;

    const item = (id: string, label: string) => ({
        label,
        href: sectionPath(id) + (sample === "normal" ? "" : "?scenario=" + sample),
        active: section === id,
    });
    return <SettingsPageTemplate
        navigationLabel={"\u7a7a\u95f4\u8bbe\u7f6e\u5bfc\u822a"}
        navigationGroups={[
            {
                label: "\u7a7a\u95f4\u7ba1\u7406",
                items: [
                    item("settings", "\u7a7a\u95f4\u8bbe\u7f6e"),
                    item("settings-roles", "\u7a7a\u95f4\u6743\u9650"),
                ],
            },
            {
                label: "\u8bb0\u5f55",
                items: [
                    item("settings-versions", "\u7248\u672c\u8bb0\u5f55"),
                    item("settings-audit", "\u53d8\u66f4\u8bb0\u5f55"),
                ],
            },
        ]}
    >{content}</SettingsPageTemplate>;
}
function ConnectedGovernance({ active, plane, section, sample, navigate, prefix, tools, capability }: {
    active: {
        client: ReturnType<typeof governanceClient>;
        context: WorkflowContext;
        editor: ConfigurationEditor;
    };
    plane: Plane;
    section: string;
    sample: string;
    navigate: (href: string) => void;
    prefix: string;
    tools: React.ReactNode;
    capability?: string;
}) {
    const journal = useMemo(() => roleJournal(active.context), [active.context]), [audit, setAudit] = useState<readonly {
        id: string;
        action: string;
        revision: number;
        subject: string;
        createdAt: string;
        requestId: string;
    }[] | null>(null), [error, setError] = useState(false);
    useEffect(() => { if (section !== "audit" && section !== "settings-audit")
        return; const abort = new AbortController(); setAudit(null); setError(false); void active.client.call("audit", abort.signal).then(value => { if (!abort.signal.aborted)
        setAudit(value); }).catch(() => { if (!abort.signal.aborted)
        setError(true); }); return () => abort.abort(); }, [section, active.client]);
    const target = (id: string) => prefix + "/" + (id === "settings-versions" ? "settings/versions" : id === "settings-audit" ? "settings/audit" : id) + (sample === "normal" ? "" : "?scenario=" + sample);
    if (section === "permissions" || section === "settings-roles")
        return <RoleWorkspace context={active.context} adapter={active.client.roles} journal={journal} labels={actionLabels} tools={tools}/>;
    if (section === "audit" || section === "settings-audit")
        return <ViewLayout><ViewHeader title={"\u64cd\u4f5c\u5ba1\u8ba1"} icon="clipboard" description={"\u914d\u7f6e\u548c\u89d2\u8272\u53d8\u66f4\u4e0e\u56de\u6267\u540c\u4e00\u4e8b\u52a1\u4fdd\u7559\uff0c\u4e0d\u5305\u542b\u5bc6\u94a5\u6216\u4e0a\u6e38\u54cd\u5e94\u6b63\u6587\u3002"} secondary={<StatusBadge tone="brand">{plane === "workforce" ? "ADMIN" : "WORKSPACE"}</StatusBadge>} action={tools}/>{error ? <EmptyState title={"\u5ba1\u8ba1\u4e0d\u53ef\u8bfb\u53d6"}/> : <DataTable rows={audit ?? []} rowKey={row => row.id} loading={!audit} columns={[{ id: "time", header: "\u53d1\u751f\u65f6\u95f4", cell: row => new Date(row.createdAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }) }, { id: "action", header: "\u64cd\u4f5c", cell: row => row.action }, { id: "revision", header: "\u7248\u672c", cell: row => "v" + row.revision }, { id: "request", header: "\u539f\u8bf7\u6c42", cell: row => <span className="break-all">{row.requestId}</span> }]} empty={<EmptyState title={"\u6682\u65e0\u672c\u8303\u56f4\u53d8\u66f4"}/>}/>}</ViewLayout>;
    const history = section === "config-versions" || section === "settings-versions", group = section === "config-capabilities" ? "capabilities" : section === "config-runtime" ? "runtime" : plane === "workforce" ? "general" : undefined;
    const titles: Record<string, string> = { "config-general": "\u57fa\u7840\u8bbe\u7f6e", "config-capabilities": "\u80fd\u529b\u8bbe\u7f6e", "config-runtime": "\u8fd0\u884c\u7b56\u7565", "config-versions": "\u7248\u672c\u8bb0\u5f55", "settings": "\u7a7a\u95f4\u8bbe\u7f6e", "settings-versions": "\u7248\u672c\u8bb0\u5f55" };
    return <ConfigurationWorkspace {...(capability && productCapabilities.find(d=>d.id===capability)?.configurationKeys ? {focusKeys:productCapabilities.find(d=>d.id===capability)!.configurationKeys!} : {})} editor={active.editor} title={titles[section] ?? titles.settings!} description={plane === "workforce" ? "\u6309\u4ea7\u54c1\u8d23\u4efb\u7ba1\u7406\u9ed8\u8ba4\u884c\u4e3a\uff0c\u9884\u89c8\u5dee\u5f02\u540e\u53d1\u5e03\u3002" : "\u7ba1\u7406\u5f53\u524d\u7a7a\u95f4\u7684\u4e1a\u52a1\u89c4\u5219\uff0c\u4fdd\u7559\u4ea7\u54c1\u7ea6\u675f\u548c\u914d\u7f6e\u6765\u6e90\u3002"} {...(group ? { group } : {})} history={history} onHistory={() => navigate(target(plane === "workforce" ? "config-versions" : "settings-versions"))} onEditor={() => navigate(target(plane === "workforce" ? "config-general" : "settings"))} tools={tools}/>;
}

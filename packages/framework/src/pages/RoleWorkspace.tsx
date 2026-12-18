"use client";
import { useEffect, useRef, useState } from "react";
import { ViewLayout, ViewHeader, Section, PanelCard, DataTable, Button, Badge, StatusBadge, Field, FieldLabel, FieldGroup, FieldDescription, FieldError, DetailList, DetailRow, Input, Checkbox, EmptyState, Spinner, Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@vxture/design-system";
import type { WorkflowContext } from "./workflow.js";
export interface LocalRole {
    readonly id: string;
    readonly label: string;
    readonly actions: readonly string[];
}
export type LocalRoleChange = {
    readonly kind: "put";
    readonly role: LocalRole;
} | {
    readonly kind: "remove";
    readonly roleId: string;
} | {
    readonly kind: "assign";
    readonly subject: string;
    readonly roles: readonly string[];
};
export interface LocalRoleCommand {
    readonly requestId: string;
    readonly expectedRevision: number;
    readonly reason: string;
    readonly change: LocalRoleChange;
}
export interface LocalRoleDocument {
    readonly revision: string;
    readonly roles: readonly LocalRole[];
    readonly assignments: Readonly<Record<string, readonly string[]>>;
    readonly context: WorkflowContext;
    readonly domain: "customer" | "workforce";
    readonly canManage: boolean;
    readonly grantableActions: readonly string[];
    readonly members: readonly {
        readonly subject: string;
        readonly name: string;
        readonly protected: boolean;
    }[];
    readonly qualified: boolean;
}
export interface LocalRoleAdapter {
    read(signal: AbortSignal): Promise<LocalRoleDocument>;
    apply(command: LocalRoleCommand, signal: AbortSignal): Promise<{
        revision: number;
    }>;
    reconcile(command: LocalRoleCommand, signal: AbortSignal): Promise<{
        revision: number;
    } | null>;
}
export interface LocalRoleJournal {
    read(): LocalRoleCommand | null;
    write(command: LocalRoleCommand | null): void;
}
/** Local roles never create platform admission. Host data, membership and grant ceilings remain authoritative. */
export function RoleWorkspace({ context, adapter, journal, labels, tools }: {
    context: WorkflowContext;
    adapter: LocalRoleAdapter;
    journal: LocalRoleJournal;
    labels: Readonly<Record<string, string>>;
    tools?: React.ReactNode;
}) {
    const [doc, setDoc] = useState<LocalRoleDocument | null>(null), [status, setStatus] = useState("loading"), [error, setError] = useState(""), [busy, setBusy] = useState(false), [pending, setPending] = useState<LocalRoleCommand | null>(null);
    const [edit, setEdit] = useState<{
        id: string;
        label: string;
        actions: string[];
    } | null>(null), [assignment, setAssignment] = useState<{
        subject: string;
        roles: string[];
    } | null>(null), [reason, setReason] = useState(""), [confirm, setConfirm] = useState<LocalRoleChange | null>(null);
    const epoch = useRef(0), active = useRef<AbortController | null>(null), live = useRef(true), operation = useRef(false);
    const sameContext = (other: WorkflowContext) => other.plane === context.plane && other.scopeKey === context.scopeKey && other.generation === context.generation;
    async function load() { const current = ++epoch.current; active.current?.abort(); const abort = active.current = new AbortController(); setStatus("loading"); setError(""); try {
        const value = await adapter.read(abort.signal);
        if (!live.current || current !== epoch.current || abort.signal.aborted)
            return;
        if (!sameContext(value.context) || value.domain !== context.plane || !value.qualified || !Array.isArray(value.roles) || value.roles.length > 100 || !/^[0-9]+$/.test(value.revision))
            throw Error();
        setDoc(value);
        setPending(journal.read());
        setStatus("ready");
    }
    catch {
        if (live.current && current === epoch.current && !abort.signal.aborted) {
            setDoc(null);
            setStatus("unavailable");
        }
    } }
    useEffect(() => { live.current = true; void load(); return () => { live.current = false; epoch.current++; active.current?.abort(); }; }, [adapter, context.scopeKey, context.generation]);
    async function recover() { if (operation.current || !pending)
        return; operation.current = true; setBusy(true); try {
        const response = await adapter.reconcile(pending, new AbortController().signal);
        if (!live.current)
            return;
        if (response) {
            if (response.revision !== pending.expectedRevision + 1)
                throw Error();
            journal.write(null);
            setPending(null);
            setError("");
            await load();
        }
    }
    catch {
        if (live.current)
            setError("\u539f\u8bf7\u6c42\u7ed3\u679c\u5f85\u786e\u8ba4");
    }
    finally {
        operation.current = false;
        if (live.current)
            setBusy(false);
    } }
    useEffect(() => { if (!pending)
        return; let disposed = false, attempts = 0, timer: ReturnType<typeof setTimeout>; const poll = async () => { if (disposed)
        return; await recover(); if (!disposed && ++attempts < 10)
        timer = setTimeout(() => void poll(), 1000); }; void poll(); return () => { disposed = true; clearTimeout(timer); }; }, [pending?.requestId]);
    async function apply() {
        if (!doc || !confirm || !reason.trim() || pending || operation.current || !doc.canManage)
            return;
        operation.current = true;
        const command = { requestId: crypto.randomUUID(), expectedRevision: Number(doc.revision), reason: reason.trim(), change: structuredClone(confirm) };
        try {
            journal.write(command);
        }
        catch {
            setError("\u8bf7\u6c42\u8bb0\u5f55\u4e0d\u53ef\u7528\uff0c\u5df2\u505c\u6b62\u63d0\u4ea4");
            operation.current = false;
            return;
        }
        setPending(command);
        setBusy(true);
        setError("");
        setConfirm(null);
        try {
            const response = await adapter.apply(command, new AbortController().signal);
            if (!live.current)
                return;
            if (response.revision !== command.expectedRevision + 1)
                throw Error();
            journal.write(null);
            setPending(null);
            setEdit(null);
            setAssignment(null);
            setReason("");
            await load();
        }
        catch (error) {
            if (!live.current)
                return;
            const code = error && typeof error === "object" && "code" in error ? String(error.code) : "unknown_outcome";
            if (["denied", "conflict", "in_use", "invalid_input"].includes(code)) {
                try {
                    journal.write(null);
                    setPending(null);
                }
                catch { }
                setError(code === "conflict" ? "\u89d2\u8272\u7248\u672c\u5df2\u53d8\u66f4\uff0c\u8bf7\u8bfb\u53d6\u6700\u65b0\u72b6\u6001" : code === "in_use" ? "\u89d2\u8272\u4ecd\u6709\u5206\u914d\uff0c\u8bf7\u5148\u79fb\u9664\u5173\u8054" : "\u5f53\u524d\u6743\u9650\u4e0d\u5141\u8bb8\u6b64\u64cd\u4f5c");
            }
            else
                setError("\u7ed3\u679c\u5f85\u786e\u8ba4\uff0c\u53ea\u67e5\u8be2\u539f\u56de\u6267\u3002");
        }
        finally {
            operation.current = false;
            if (live.current)
                setBusy(false);
        }
    }
    const operations = context.plane === "workforce", locked = !doc?.canManage || busy || !!pending;
    const header = <ViewHeader title={operations ? "\u8fd0\u8425\u6743\u9650" : "\u7a7a\u95f4\u6743\u9650"} icon="shield-check" description={operations ? "\u7ef4\u62a4\u672c\u4ea7\u54c1\u8fd0\u8425\u89d2\u8272\uff0c\u4e0e\u5e73\u53f0\u8fd0\u8425\u8d44\u683c\u6c42\u4ea4\u96c6\u3002" : "\u7ef4\u62a4\u5f53\u524d\u7a7a\u95f4\u4e1a\u52a1\u89d2\u8272\uff0c\u4e0d\u7ba1\u7406\u5e73\u53f0\u6210\u5458\u6216\u8fd0\u8425\u8d44\u683c\u3002"} secondary={<StatusBadge tone="brand">{operations ? "ADMIN" : "WORKSPACE"}</StatusBadge>} action={<>{tools}<Button variant="outline" disabled={busy} onClick={() => void load()}>{"\u8bfb\u53d6\u6700\u65b0"}</Button></>}/>;
    if (!doc || status !== "ready")
        return <ViewLayout>{header}{status === "loading" ? <Spinner /> : <EmptyState icon="shield-check" title={"\u89d2\u8272\u4e0d\u53ef\u8bfb\u53d6\u6216\u5f53\u524d\u65e0\u8d44\u683c"}/>}</ViewLayout>;
    return <ViewLayout>{header}<Section title={"\u6743\u9650\u8fb9\u754c"} icon="shield-check"><FieldDescription>{"\u5e73\u53f0\u51c6\u5165 \u2229 \u672c\u5730\u52a8\u4f5c \u2229 \u5f53\u524d\u8d44\u6e90\u8303\u56f4\u3002\u672c\u5730\u7ba1\u7406\u5458\u4e0d\u662f\u5e73\u53f0\u7ba1\u7406\u5458\uff0c\u4e0d\u80fd\u8d4b\u4e88\u8d85\u51fa\u81ea\u8eab\u6388\u6743\u4e0a\u9650\u7684\u52a8\u4f5c\u3002"}</FieldDescription><Badge>{"\u89d2\u8272\u7248\u672c v" + doc.revision}</Badge></Section>{error && <FieldError>{error}</FieldError>}{pending && <PanelCard title={"\u539f\u89d2\u8272\u53d8\u66f4\u5f85\u786e\u8ba4"} icon="timer" tone="warning" action={<Button disabled={busy} onClick={() => void recover()}>{"\u67e5\u8be2\u539f\u56de\u6267"}</Button>}><FieldDescription>{pending.requestId}</FieldDescription></PanelCard>}
 <PanelCard title={"\u89d2\u8272\u5b9a\u4e49"} icon="shield-check" action={<Button disabled={locked} onClick={() => setEdit({ id: "", label: "", actions: [] })}>{"\u65b0\u5efa\u89d2\u8272"}</Button>}><DataTable labels={{ rowActions: "\u64cd\u4f5c" }} rows={doc.roles} rowKey={role => role.id} columns={[{ id: "label", header: "\u89d2\u8272", cell: role => role.label }, { id: "actions", header: "\u52a8\u4f5c\u8303\u56f4", cell: role => role.actions.map(action => labels[action] ?? action).join(" \u00b7 ") }, { id: "count", header: "\u5206\u914d\u6570", cell: role => Object.values(doc.assignments).filter(values => values.includes(role.id)).length }]} rowActionsMode="buttons" rowActions={role => <Button variant="outline" disabled={locked || role.id === "administrator"} onClick={() => setEdit({ id: role.id, label: role.label, actions: [...role.actions] })}>{"\u7f16\u8f91\u89d2\u8272"}</Button>}/></PanelCard>
 <PanelCard title={"\u6210\u5458\u5206\u914d"} icon="users"><DataTable labels={{ rowActions: "\u64cd\u4f5c" }} rows={doc.members} rowKey={member => member.subject} columns={[{ id: "name", header: "\u6210\u5458", cell: member => member.name }, { id: "roles", header: "\u672c\u5730\u89d2\u8272", cell: member => (doc.assignments[member.subject] ?? []).map(id => doc.roles.find(role => role.id === id)?.label ?? id).join(" \u00b7 ") || "\u672a\u5206\u914d" }, { id: "domain", header: "\u8eab\u4efd\u57df", cell: () => operations ? "Workforce" : "Workspace" }]} rowActionsMode="buttons" rowActions={member => <Button variant="outline" disabled={locked || member.protected} onClick={() => setAssignment({ subject: member.subject, roles: [...(doc.assignments[member.subject] ?? [])] })}>{"\u8c03\u6574\u5206\u914d"}</Button>}/></PanelCard>
 <Dialog open={edit !== null || assignment !== null} onOpenChange={open => { if (!open) {
        setEdit(null);
        setAssignment(null);
    } }}><DialogContent><DialogHeader><DialogTitle>{assignment ? "\u8c03\u6574\u6210\u5458\u89d2\u8272" : "\u7f16\u8f91\u89d2\u8272\u5b9a\u4e49"}</DialogTitle><DialogDescription>{operations ? "\u4ea7\u54c1\u8fd0\u8425\u8303\u56f4" : "\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4"}</DialogDescription></DialogHeader><FieldGroup>{edit && <><Field><FieldLabel htmlFor="role-id">{"\u89d2\u8272\u6807\u8bc6"}</FieldLabel><Input id="role-id" disabled={doc.roles.some(role => role.id === edit.id)} value={edit.id} onChange={event => setEdit({ ...edit, id: event.target.value })}/></Field><Field><FieldLabel htmlFor="role-label">{"\u89d2\u8272\u540d\u79f0"}</FieldLabel><Input id="role-label" value={edit.label} onChange={event => setEdit({ ...edit, label: event.target.value })}/></Field>{doc.grantableActions.map(action => <Field key={action} orientation="horizontal"><Checkbox id={"action-" + action} checked={edit.actions.includes(action)} onCheckedChange={checked => setEdit({ ...edit, actions: checked ? [...edit.actions, action] : edit.actions.filter(value => value !== action) })}/><FieldLabel htmlFor={"action-" + action}>{labels[action] ?? action}</FieldLabel></Field>)}</>}{assignment && doc.roles.map(role => <Field key={role.id} orientation="horizontal"><Checkbox id={"assign-" + role.id} checked={assignment.roles.includes(role.id)} onCheckedChange={checked => setAssignment({ ...assignment, roles: checked ? [...assignment.roles, role.id] : assignment.roles.filter(id => id !== role.id) })}/><FieldLabel htmlFor={"assign-" + role.id}>{role.label}</FieldLabel></Field>)}<Field><FieldLabel htmlFor="role-reason">{"\u53d8\u66f4\u539f\u56e0"}</FieldLabel><Input id="role-reason" value={reason} onChange={event => setReason(event.target.value)} maxLength={1000}/></Field></FieldGroup><DialogFooter>{edit?.id && doc.roles.some(role => role.id === edit.id) && <Button variant="outline" disabled={!reason.trim() || locked} onClick={() => { setConfirm({ kind: "remove", roleId: edit.id }); setEdit(null); }}>{"\u5220\u9664\u89d2\u8272"}</Button>}<Button disabled={!reason.trim() || locked || !!edit && (!/^[a-z][a-z0-9_-]{0,63}$/.test(edit.id) || !edit.label.trim())} onClick={() => { if (assignment) {
        setConfirm({ kind: "assign", ...assignment });
        setAssignment(null);
    }
    else if (edit) {
        setConfirm({ kind: "put", role: edit });
        setEdit(null);
    } }}>{"\u9884\u89c8\u53d8\u66f4"}</Button></DialogFooter></DialogContent></Dialog>
 <Dialog open={confirm !== null} onOpenChange={open => { if (!open)
        setConfirm(null); }}><DialogContent><DialogHeader><DialogTitle>{"\u786e\u8ba4\u89d2\u8272\u53d8\u66f4"}</DialogTitle><DialogDescription>{"\u89d2\u8272\u7248\u672c v" + doc.revision + " \u2192 v" + (Number(doc.revision) + 1) + "\uff0c\u53d8\u66f4\u4e0e\u5ba1\u8ba1\u4e00\u540c\u63d0\u4ea4\u3002"}</DialogDescription></DialogHeader><DetailList><DetailRow label={"\u53d8\u66f4\u5bf9\u8c61"}>{confirm?.kind === "assign" ? doc.members.find(member => member.subject === confirm.subject)?.name ?? confirm.subject : confirm?.kind === "put" ? confirm.role.label : confirm?.roleId}</DetailRow><DetailRow label={"\u53d8\u66f4\u524d"}>{confirm?.kind === "assign" ? (doc.assignments[confirm.subject] ?? []).map(id => doc.roles.find(role => role.id === id)?.label ?? id).join(" / ") || "\u672a\u5206\u914d" : doc.roles.find(role => role.id === (confirm?.kind === "put" ? confirm.role.id : confirm?.roleId))?.actions.map(action => labels[action] ?? action).join(" / ") || "\u65e0"}</DetailRow><DetailRow label={"\u53d8\u66f4\u540e"}>{confirm?.kind === "put" ? confirm.role.actions.map(action => labels[action] ?? action).join(" / ") || "\u65e0" : confirm?.kind === "assign" ? confirm.roles.map(id => doc.roles.find(role => role.id === id)?.label ?? id).join(" / ") || "\u672a\u5206\u914d" : "\u5220\u9664\u89d2\u8272"}</DetailRow></DetailList><FieldDescription>{reason}</FieldDescription><DialogFooter><Button variant="outline" onClick={() => setConfirm(null)}>{"\u53d6\u6d88"}</Button><Button disabled={locked} onClick={() => void apply()}>{"\u786e\u8ba4\u53d8\u66f4"}</Button></DialogFooter></DialogContent></Dialog>
 </ViewLayout>;
}

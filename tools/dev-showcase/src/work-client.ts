"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createRecordWorkflow, WorkflowError, type WorkflowContext, type WorkflowPersistence, type WorkflowRequest, type RecordWorkflow } from "@vxturestudio/app-framework/pages";
import { useShowcaseProductState } from "./product-shell";
import { workModel, type WorkDraft, type WorkOutput, type WorkRecord } from "./work-model";
export type WorkWorkflow = RecordWorkflow<WorkRecord, WorkDraft, WorkOutput>;
export const workScenarios = ["normal", "empty", "denied", "unavailable", "missing", "slow", "conflict", "unknown", "failed"] as const;
export function createWorkSampleClient(workspace: string, scenario: string, pageSize = 3) {
    async function call(operation: string, params: Record<string, string>, signal: AbortSignal, body?: unknown) {
        const search = new URLSearchParams({ operation, workspace, scenario, ...params });
        const response = await fetch("/api/dev/work?" + search, { method: body === undefined ? "GET" : "POST", credentials: "same-origin", cache: "no-store", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]), ...(body === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }) });
        if (!response.ok)
            throw new WorkflowError(response.status === 401 || response.status === 403 ? "denied" : response.status === 404 ? "missing" : response.status === 409 || response.status === 412 ? "conflict" : "unavailable");
        const text = await response.text();
        if (text.length > 131072)
            throw Error("Invalid sample response");
        return JSON.parse(text);
    }
    return {
        bootstrap: (signal: AbortSignal): Promise<{
            context: WorkflowContext;
            sample: true;
        }> => call("bootstrap", {}, signal),
        adapter: {
            list: (_: WorkflowContext, query: {
                q: string;
                status: string;
                sort: string;
                page: number;
            }, signal: AbortSignal) => call("list", { ...query, page: String(query.page), pageSize: String(pageSize) }, signal),
            read: (_: WorkflowContext, id: string, signal: AbortSignal) => call("read", { record: id }, signal),
            save: (_: WorkflowContext, request: WorkflowRequest, draft: WorkDraft, signal: AbortSignal) => call("command", {}, signal, { request, draft }),
            execute: (_: WorkflowContext, request: unknown, signal: AbortSignal) => call("command", {}, signal, { request }),
            receipt: (_: WorkflowContext, request: {
                id: string;
                requestId: string;
            }, signal: AbortSignal) => call("receipt", { record: request.id, request: request.requestId }, signal),
        },
    };
}
function samplePersistence(): WorkflowPersistence<WorkDraft> {
    const key = (context: WorkflowContext, suffix: string) => "vxf:work:" + JSON.stringify(context) + ":" + suffix;
    const read = (key: string) => { const raw = sessionStorage.getItem(key); if (raw && raw.length > 50000)
        throw Error("Invalid sample storage"); return raw ? JSON.parse(raw) : null; };
    return {
        requests: context => read(key(context, "requests")) ?? [],
        remember(context, request) { const requests = read(key(context, "requests")) ?? []; sessionStorage.setItem(key(context, "requests"), JSON.stringify([...requests.filter((r: {
                requestId: string;
            }) => r.requestId !== request.requestId), request])); },
        forget(context, id) { const requests = read(key(context, "requests")) ?? []; sessionStorage.setItem(key(context, "requests"), JSON.stringify(requests.filter((r: {
            requestId: string;
        }) => r.requestId !== id))); },
        draft: (context, id) => read(key(context, "draft:" + id)),
        writeDraft(context, id, draft) { if (draft)
            sessionStorage.setItem(key(context, "draft:" + id), JSON.stringify(draft));
        else
            sessionStorage.removeItem(key(context, "draft:" + id)); },
    };
}
const emptySubscribe = () => () => { };
const nullSnapshot = () => null;
/** Local sample only. The actual workspace selector controls separate sample contexts. */
export function useWorkSample(scenario = "normal", pageSize = 3) {
    const { workspaceKey } = useShowcaseProductState("customer");
    const [connection, setConnection] = useState<{
        workspace: string;
        scenario: string;
        controller: WorkWorkflow;
    } | null>(null);
    const [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
    useEffect(() => {
        const abort = new AbortController();
        let controller: WorkWorkflow | null = null;
        setFailed(false);
        setConnection(null);
        const client = createWorkSampleClient(workspaceKey, scenario, pageSize);
        void client.bootstrap(abort.signal).then(result => {
            if (abort.signal.aborted)
                return;
            if (result.sample !== true || result.context.plane !== "customer")
                throw Error();
            controller = createRecordWorkflow({ context: result.context, adapter: client.adapter, model: workModel, persistence: samplePersistence(), requestId: () => crypto.randomUUID() });
            setConnection({ workspace: workspaceKey, scenario, controller });
        }).catch(() => { if (!abort.signal.aborted)
            setFailed(true); });
        return () => { abort.abort(); controller?.dispose(); };
    }, [workspaceKey, scenario, retry, pageSize]);
    const controller = connection?.workspace === workspaceKey && connection.scenario === scenario ? connection.controller : null;
    const snapshot = useSyncExternalStore(controller?.subscribe ?? emptySubscribe, controller?.getSnapshot ?? nullSnapshot, nullSnapshot);
    return { controller, snapshot, failed, retry: () => setRetry(n => n + 1) };
}

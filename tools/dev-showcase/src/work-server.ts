import { randomBytes, createHash } from "node:crypto";
import { seedWork, workModel, workStatuses, type WorkRecord, type WorkOutput, type WorkPolicy } from "./work-model";
import type { WorkflowContext, WorkflowReceipt, WorkflowRequest } from "@vxturestudio/app-framework/pages";
import { readSampleWorkPolicy } from "./governance-server";
type Receipt = WorkflowReceipt<WorkRecord, WorkOutput>;
type Session = {
    context: WorkflowContext;
    expires: number;
    items: WorkRecord[];
    receipts: Map<string, {
        fingerprint: string;
        receipt: Receipt;
        due: number;
        fail: boolean;
        policy?: WorkPolicy;
        deadline?: number;
    }>;
    conflicts: Set<string>;
};
const symbol = Symbol.for("vxture.framework.showcase.work-sample");
const host = globalThis as typeof globalThis & {
    [symbol]?: Map<string, Session>;
};
const sessions: Map<string, Session> = host[symbol] ??= new Map<string, Session>();
const origins = new Set(["http://127.0.0.1:4117", "http://localhost:4117"]), pattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/;
/** Developer fixture BFF only. No account session, platform credentials, model or paid execution. */
export async function showcaseWork(request: Request): Promise<Response> {
    const url = new URL(request.url), origin = "http://" + (request.headers.get("host") ?? url.host);
    if (process.env.NODE_ENV !== "development" || !origins.has(url.origin) || !origins.has(origin))
        return new Response(null, { status: 404 });
    const headers: Record<string, string> = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-framework-sample": "local-work-only-no-platform-authority" };
    const reply = (value: unknown, status = 200) => Response.json(value, { status, headers });
    if (!["GET", "POST"].includes(request.method))
        return reply({}, 405);
    if (request.method === "POST" && (request.headers.get("origin") !== origin || request.headers.get("content-type")?.split(";")[0] !== "application/json" || ![null, "same-origin", "none"].includes(request.headers.get("sec-fetch-site"))))
        return reply({}, 403);
    const cookies = (request.headers.get("cookie") ?? "").split(";").map(v => v.trim()).filter(v => v.startsWith("vxf_work_sample="));
    let token = cookies.length === 1 ? cookies[0]!.slice("vxf_work_sample=".length) : "";
    const workspace = url.searchParams.get("workspace") ?? "organization-default";
    if (!["organization-default", "personal-default"].includes(workspace))
        return reply({}, 400);
    if (!/^[a-f0-9]{48}$/.test(token))
        token = "";
    const now = Date.now();
    for (const [id, session] of sessions)
        if (session.expires < now)
            sessions.delete(id);
    let session = sessions.get(token + ":" + workspace);
    const operation = url.searchParams.get("operation") ?? "list";
    if (!session) {
        if (operation !== "bootstrap" || request.method !== "GET")
            return reply({ code: "denied" }, 401);
        if (sessions.size >= 100)
            return reply({}, 503);
        token ||= randomBytes(24).toString("hex");
        session = { context: { plane: "customer", scopeKey: "work_sample_" + token + ":" + workspace, generation: now }, expires: now + 86400000, items: seedWork(), receipts: new Map(), conflicts: new Set() };
        sessions.set(token + ":" + workspace, session);
        headers["set-cookie"] = "vxf_work_sample=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400";
    }
    const sample = session;
    sample.conflicts ??= new Set();
    if (operation === "bootstrap" && request.method === "GET")
        return reply({ context: sample.context, sample: true });
    const scenario = url.searchParams.get("scenario") ?? "normal";
    if (!["normal", "empty", "denied", "unavailable", "missing", "slow", "conflict", "unknown", "failed"].includes(scenario))
        return reply({}, 400);
    if (scenario === "denied")
        return reply({ code: "denied" }, 403);
    if (scenario === "unavailable")
        return reply({ code: "unavailable" }, 503);
    if (scenario === "slow")
        await new Promise(resolve => setTimeout(resolve, 1200));
    function settle() {
        for (const row of sample.receipts.values()) {
            if (row.receipt.status !== "running" || !row.due)
                continue;
            if (row.deadline && Date.now() >= row.deadline) row.fail = true;
            if (!row.fail && Date.now() < row.due) {
                row.receipt = { ...row.receipt, progress: Date.now() >= row.due - 700 ? 70 : 25 };
                continue;
            }
            const item = sample.items.find(i => i.id === row.receipt.id)!;
            item.status = row.fail ? "failed" : "completed";
            item.revision = String(BigInt(item.revision) + 1n);
            item.updatedAt = new Date().toISOString();
            const actions = item.actions.split("\n").map(a => a.trim()).filter(Boolean);
            row.receipt = { ...row.receipt, status: row.fail ? "failed" : "succeeded", progress: 100, revision: item.revision, item: { ...item }, ...(row.fail ? { message: "sample_execution_failed" } : { output: { summary: "\u5df2\u6574\u7406 " + actions.length + " \u6761\u884c\u52a8\uff0c\u7ed3\u679c\u4e0e\u672c\u6b21\u4fdd\u5b58\u7684\u5de5\u4f5c\u5185\u5bb9\u5bf9\u5e94\u3002", actions, completedAt: item.updatedAt, ...(row.policy ? { policy: row.policy } : {}) } }) };
        }
    }
    settle();
    if (request.method === "GET") {
        if (operation === "list") {
            const q = (url.searchParams.get("q") ?? "").slice(0, 120), status = url.searchParams.get("status") ?? "all", rawPage = url.searchParams.get("page") ?? "1", pageSize = url.searchParams.get("pageSize") === "6" ? 6 : 3;
            if (!/^[1-9][0-9]{0,3}$/.test(rawPage) || !["all", ...workStatuses].includes(status))
                return reply({}, 400);
            const items = (scenario === "empty" ? [] : sample.items).filter(item => (!q || (item.title + item.description).includes(q)) && (status === "all" || item.status === status)).sort((a, b) => url.searchParams.get("sort") === "title" ? a.title.localeCompare(b.title, "zh-CN") : b.updatedAt.localeCompare(a.updatedAt));
            const page = Math.min(Number(rawPage), Math.max(1, Math.ceil(items.length / pageSize)));
            return reply({ items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize });
        }
        const id = url.searchParams.get("record") ?? "";
        if (!pattern.test(id))
            return reply({}, 400);
        if (operation === "receipt") {
            const row = sample.receipts.get(url.searchParams.get("request") ?? "");
            return reply(row?.receipt.id === id ? row.receipt : null);
        }
        const item = sample.items.find(item => item.id === id);
        return !item || scenario === "missing" ? reply({ code: "missing" }, 404) : operation === "read" ? reply(item) : reply({}, 400);
    }
    if (operation !== "command" || Number(request.headers.get("content-length") ?? 0) > 16000)
        return reply({}, 400);
    let body: Record<string, unknown>;
    try {
        const text = await request.text();
        if (text.length > 16000)
            throw Error();
        body = JSON.parse(text);
        if (!body || Array.isArray(body) || typeof body !== "object")
            throw Error();
    }
    catch {
        return reply({}, 400);
    }
    const command = body.request as WorkflowRequest;
    if (!command || Object.keys(body).sort().join() !== (command.kind === "save" ? "draft,request" : "request") || Object.keys(command).sort().join() !== "id,kind,requestId,revision" || typeof command.id !== "string" || typeof command.requestId !== "string" || !pattern.test(command.id) || !pattern.test(command.requestId) || typeof command.revision !== "string" || !/^(0|[1-9][0-9]{0,18})$/.test(command.revision) || !["save", "execute"].includes(command.kind))
        return reply({}, 400);
    const fingerprint = createHash("sha256").update(JSON.stringify(body)).digest("hex"), previous = sample.receipts.get(command.requestId);
    if (previous)
        return previous.fingerprint === fingerprint ? reply(previous.receipt) : reply({ code: "conflict" }, 409);
    if (sample.receipts.size >= 200)
        return reply({}, 503);
    const item = sample.items.find(item => item.id === command.id);
    if (!item)
        return reply({ code: "missing" }, 404);
    if ([...sample.receipts.values()].some(r => r.receipt.id === item.id && r.receipt.status === "running"))
        return reply({ code: "conflict" }, 409);
    if (scenario === "conflict" && item.revision === command.revision && !sample.conflicts.has(item.id)) {
        sample.conflicts.add(item.id);
        item.revision = String(BigInt(item.revision) + 1n);
        item.description += "\n\u5176\u4ed6\u6210\u5458\u5df2\u66f4\u65b0\u76ee\u6807\u8bf4\u660e\u3002";
    }
    if (item.revision !== command.revision)
        return reply({ code: "conflict" }, 412);
    if (command.kind === "save") {
        let draft;
        try {
            draft = workModel.parseDraft(body.draft);
            if (Object.keys(workModel.validate(draft)).length)
                throw Error();
        }
        catch {
            return reply({}, 400);
        }
        Object.assign(item, draft, { revision: String(BigInt(item.revision) + 1n), status: "ready", updatedAt: new Date().toISOString() });
        const receipt: Receipt = { ...sample.context, ...command, revision: item.revision, status: "succeeded", progress: 100, item: { ...item } };
        sample.receipts.set(command.requestId, { fingerprint, receipt, due: 0, fail: false });
        return scenario === "unknown" ? reply({}, 503) : reply(receipt);
    }
    if (Object.keys(workModel.validate(workModel.draft(item))).length)
        return reply({}, 400);
    let policy: WorkPolicy;
    try { policy = readSampleWorkPolicy(request, workspace); } catch { return reply({code: "denied"}, 403); }
    if ([...sample.receipts.values()].filter(row => row.receipt.status === "running").length + 1 > policy.parallelLimit) return reply({code: "conflict"}, 409);
    item.status = "running";
    item.lastRequest = command.requestId;
    item.updatedAt = new Date().toISOString();
    const receipt: Receipt = { ...sample.context, ...command, status: "running", progress: 0, item: { ...item } };
    sample.receipts.set(command.requestId, { fingerprint, receipt, due: Date.now() + 1500, fail: scenario === "failed", policy, deadline: Date.now() + policy.timeoutSeconds * 1000 });
    return scenario === "unknown" ? reply({}, 503) : reply(receipt);
}

import type { WorkflowModel } from "@vxturestudio/app-framework/pages";
export type WorkStatus = "draft" | "ready" | "running" | "completed" | "failed";
export interface WorkDraft {
    title: string;
    description: string;
    actions: string;
}
export interface WorkRecord extends WorkDraft {
    id: string;
    revision: string;
    status: WorkStatus;
    updatedAt: string;
    owner: string;
    lastRequest: string | null;
}
export interface WorkPolicy { readonly productRevision: number; readonly workspaceRevision: number; readonly parallelLimit: number; readonly reviewRequired: boolean; readonly timeoutSeconds: number }
export interface WorkOutput {
    policy?: WorkPolicy;
    summary: string;
    actions: readonly string[];
    completedAt: string;
}
export const workStatuses = ["draft", "ready", "running", "completed", "failed"] as const;
export const statusLabels = { draft: "\u8349\u7a3f", ready: "\u5f85\u6267\u884c", running: "\u6267\u884c\u4e2d", completed: "\u5df2\u5b8c\u6210", failed: "\u6267\u884c\u5931\u8d25" } as const;
const object = (raw: unknown): Record<string, unknown> => { if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid sample record"); return raw as Record<string, unknown>; };
export const workModel: WorkflowModel<WorkRecord, WorkDraft, WorkOutput> = {
    parseDraft(raw) {
        const r = object(raw);
        for (const [key, max] of [["title", 120], ["description", 2000], ["actions", 4000]] as const)
            if (typeof r[key] !== "string" || r[key].length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(r[key]))
                throw Error("Invalid sample field");
        return { title: r.title as string, description: r.description as string, actions: r.actions as string };
    },
    parseRecord(raw) {
        const r = object(raw), draft = this.parseDraft(r);
        if (typeof r.id !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(r.id) || typeof r.revision !== "string" || !/^[0-9]{1,19}$/.test(r.revision) || !workStatuses.includes(r.status as WorkStatus) || typeof r.updatedAt !== "string" || !Number.isFinite(Date.parse(r.updatedAt)) || typeof r.owner !== "string" || !(r.lastRequest === null || typeof r.lastRequest === "string"))
            throw Error("Invalid sample record");
        return { ...draft, id: r.id, revision: r.revision, status: r.status as WorkStatus, updatedAt: r.updatedAt, owner: r.owner, lastRequest: r.lastRequest as string | null };
    },
    parseOutput(raw) {
        const r = object(raw);
        if (typeof r.summary !== "string" || !Array.isArray(r.actions) || r.actions.length > 50 || r.actions.some(a => typeof a !== "string" || a.length > 4000) || typeof r.completedAt !== "string" || !Number.isFinite(Date.parse(r.completedAt)))
            throw Error("Invalid sample output");
        let policy: WorkPolicy | undefined;
        if (r.policy !== undefined) {
            const p = object(r.policy);
            if (![p.productRevision,p.workspaceRevision,p.parallelLimit,p.timeoutSeconds].every(v => typeof v === "number" && Number.isSafeInteger(v) && v >= 0) || typeof p.reviewRequired !== "boolean") throw Error("Invalid policy snapshot");
            policy = p as unknown as WorkPolicy;
        }
        return { summary: r.summary, actions: r.actions as string[], completedAt: r.completedAt, ...(policy ? {policy} : {}) };
    },
    draft: item => ({ title: item.title, description: item.description, actions: item.actions }),
    validate(draft) {
        const errors: Record<string, string> = {};
        if (!draft.title.trim())
            errors.title = "\u8bf7\u586b\u5199\u5de5\u4f5c\u540d\u79f0";
        if (!draft.description.trim())
            errors.description = "\u8bf7\u8bf4\u660e\u8fd9\u9879\u5de5\u4f5c\u7684\u76ee\u6807";
        const actions = draft.actions.split("\n").map(a => a.trim()).filter(Boolean);
        if (!actions.length || actions.length > 50)
            errors.actions = "\u8bf7\u586b\u5199 1 \u81f3 50 \u6761\u884c\u52a8\uff0c\u6bcf\u884c\u4e00\u6761";
        return errors;
    },
};
/** Same objects back the home cards, collection, form and receipts. */
export function seedWork(): WorkRecord[] {
    const rows = [
        ["plan", "\u628a\u672c\u5468\u8ba1\u5212\u62c6\u6210\u4eca\u5929\u7684\u884c\u52a8", "\u7406\u6e05\u76ee\u6807\u4e0e\u4f18\u5148\u7ea7\uff0c\u5b89\u6392\u63a5\u4e0b\u6765\u7684\u884c\u52a8\u3002", "\u786e\u8ba4\u672c\u5468\u76ee\u6807\n\u6574\u7406\u4eca\u5929\u7684\u4f18\u5148\u4e8b\u9879\n\u5217\u51fa\u4ea4\u4ed8\u68c0\u67e5\u6e05\u5355", "ready"],
        ["review", "\u6574\u7406\u9879\u76ee\u8fdb\u5c55\u4e0e\u4ea4\u4ed8\u7ed3\u679c", "\u5f52\u96c6\u5b8c\u6210\u4e8b\u9879\uff0c\u4fdd\u7559\u4e0b\u4e00\u6b21\u7ee7\u7eed\u7684\u7ebf\u7d22\u3002", "\u6574\u7406\u4ea4\u4ed8\u4e8b\u9879\n\u8bb0\u5f55\u540e\u7eed\u884c\u52a8", "ready"],
        ["brief", "\u51c6\u5907\u4e0b\u4e00\u6b21\u534f\u4f5c\u8ba8\u8bba", "\u8865\u5145\u6750\u6599\uff0c\u4fdd\u5b58\u5f53\u524d\u601d\u8def\u3002", "\u6574\u7406\u8ba8\u8bba\u6750\u6599", "draft"],
        ["notes", "\u4ece\u4f1a\u8bae\u8bb0\u5f55\u63d0\u53d6\u5f85\u529e", "\u7edf\u4e00\u5f85\u529e\u3001\u8d23\u4efb\u4eba\u4e0e\u9884\u671f\u65f6\u95f4\u3002", "\u63d0\u53d6\u5f85\u529e\n\u6838\u5bf9\u8d23\u4efb\u4eba", "ready"],
        ["draft", "\u5b8c\u5584\u65b9\u6848\u521d\u7a3f", "\u4fdd\u7559\u601d\u8def\uff0c\u4ece\u5df2\u6709\u5927\u7eb2\u7ee7\u7eed\u3002", "\u8865\u5145\u65b9\u6848\u5927\u7eb2", "draft"],
        ["checklist", "\u68c0\u67e5\u4ea4\u4ed8\u524d\u7684\u6700\u540e\u4e00\u6b65", "\u9010\u9879\u6838\u5bf9\u5b8c\u6210\u6761\u4ef6\uff0c\u786e\u8ba4\u7ed3\u679c\u3002", "\u6838\u5bf9\u5b8c\u6210\u6761\u4ef6\n\u786e\u8ba4\u4ea4\u4ed8\u7ed3\u679c", "ready"],
    ] as const;
    return rows.map(([id, title, description, actions, status], i) => ({ id, title, description, actions, status, revision: "1", owner: "Stone", updatedAt: new Date(Date.UTC(2026, 11, 14, 1, 40 - i * 5)).toISOString(), lastRequest: null }));
}

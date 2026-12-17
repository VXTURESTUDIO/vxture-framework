import { createHash, randomUUID } from "node:crypto";
import type { AtlasContract } from "@vxturestudio/app-framework-server/platform";

/** Protocol simulator only. No supplier, external tool, model generation or resource search. */
export function createOfflineIntelligentService() {
  const state = { incompleteStream: false, wrongModel: false, badToolOutput: false, reportUnconfirmed: false, visible: true, modelVersion: "1.0.0", toolVersion: "1.0.0" };
  const requestsLog: { task: string; request: string; operation: string }[] = [];
  const record = (entry: typeof requestsLog[number]) => { if (requestsLog.length >= 2048) requestsLog.shift(); requestsLog.push(entry); };
  // Fixture subset of the published request-presence rules; never a production contract snapshot.
  const requests: Record<string, AtlasContract["requests"][string]> = {};
  for (const [path, field, code] of [["chat", "messages", "CHAT_MESSAGES_REQUIRED"], ["embed", "texts", "EMBED_TEXTS_REQUIRED"], ["parse", "pages", "PARSE_PAGES_REQUIRED"], ["rerank", "candidates", "RERANK_CANDIDATES_REQUIRED"]]) {
    const rows: AtlasContract["requests"][string][number][] = [
      { kind: "always", fields: ["taskId"], code: "TASK_ID_REQUIRED" },
      { kind: "always", fields: [path === "chat" ? "tenantId" : "workspaceId"], code: path === "chat" ? "TENANT_ID_REQUIRED" : "WORKSPACE_ID_REQUIRED" },
      { kind: "oneOf", fields: ["modelCode", "endpointCode", "taskProfile"], code: "TARGET_SELECTOR_REQUIRED" },
      { kind: "always", fields: [field!], code: code! },
    ];
    if (path === "parse") rows.push({ kind: "always", fields: ["task"], code: "PARSE_TASK_REQUIRED" });
    if (path === "rerank") rows.push({ kind: "always", fields: ["query"], code: "RERANK_QUERY_REQUIRED" });
    requests["/v1/" + path] = rows;
  }
  const errorCodes = [...new Set(Object.values(requests).flatMap(rules => rules.map(rule => rule.code)))].map(code => ({ code, retryable: false }));
  const ruleLines = Object.keys(requests).sort().flatMap(path => requests[path]!.map(rule => path + " " + rule.kind + " " + [...rule.fields].sort().join("|") + " -> " + rule.code));
  const publishedContract: AtlasContract = { requests, errorCodes, fingerprint: "c1-" + createHash("sha256").update([...errorCodes.map(error => error.code + ":0"), ...ruleLines].join("\n")).digest("hex").slice(0, 12) };
  const schema = { type: "object", properties: { value: { type: "string", maxLength: 256 } }, required: ["value"], additionalProperties: false };
  const capabilities = [
    { capability_id: "fixture.echo", title: "Offline echo", primitive_type: "executor", operations: [{ operation: "echo" }] },
    { capability_id: "fixture.skill", title: "Offline skill distribution", primitive_type: "skill", operations: [{ operation: "distribute" }] },
  ];
  const tools = ["runos_discover", "runos_resolve", "runos_invoke", "runos_report_outcome"];
  return Object.freeze({ state, contract: publishedContract, requests: requestsLog,
    async handle(request: Request, attribution: { product: string; workspace: string }): Promise<Response | null> {
      const path = new URL(request.url).pathname, json = (value: unknown) => Response.json(value, { headers: { "x-framework-fixture": "offline-only", "cache-control": "no-store" } });
      if (path === "/.well-known/vxture-contract") return json(publishedContract);
      if (path === "/v1/models") return json(["chat", "embedding", "rerank"].map(type => ({ modelCode: "fixture." + type, modelName: "Offline " + type, modelType: type, provider: "offline", protocol: "fixture", capabilities: [], state: "active", deprecatedAt: null, behaviorVersion: state.modelVersion })));
      if (path === "/v1/model-routes") return json({ maxRequestBytes: 8388608, endpoints: [{ endpointCode: "fixture.chat-route", category: "chat", state: "active", contextWindow: 8192, maxOutputTokens: 512, thinkingModes: ["on", "off"], toolSupport: { tools: true, toolChoice: true } }] });
      if (path === "/platform/sharing/visible-set") return json({ workspace_id: attribution.workspace, product: attribution.product, refreshed_at: new Date().toISOString(), resources: state.visible ? [{ resource_type: "knowledge_base", resource_product: attribution.product, resource_workspace_id: attribution.workspace, resource_ref: "fixture.kb", scope: "retrieve", expires_at: null }] : [] });
      if (path === "/.well-known/vxture-tools") return json({ service: "runos", transport: { kind: "mcp-streamable-http", path: "/v1/mcp", mcp_versions: ["2025-11-25"] }, tools: tools.map(name => ({ name })) });
      if (path === "/v1/mcp" && request.method === "POST") {
        const rpc = await request.json(), params = rpc.params, tool = params?.name, args = params?.arguments, meta = params?._meta?.vxture;
        if (rpc.method !== "tools/call" || !tools.includes(tool) || !meta?.task_id) return Response.json({ error: "fixture_invalid_rpc" }, { status: 400 });
        record({ task: String(meta.task_id), request: String(meta.call_id ?? ""), operation: tool });
        const extra = { _meta: { vxture: { call_id: meta.call_id, version_resolved: state.toolVersion, result_kind: "executed" } } };
        let data: Record<string, unknown>, content: unknown[] = [];
        if (tool === "runos_discover") data = { capabilities, total: capabilities.length, next_cursor: null };
        else if (tool === "runos_resolve") {
          const selected = capabilities.find(c => c.capability_id === args.capability_id); if (!selected) return Response.json({ error: "fixture_unknown_capability" }, { status: 404 });
          data = { capability_id: selected.capability_id, version: state.toolVersion, contract: { operations: selected.operations.map(op => ({ operation: op.operation, inputSchema: schema, outputSchema: schema })) } };
        } else if (tool === "runos_report_outcome") data = { acknowledged: !state.reportUnconfirmed };
        else if (args.capability_id === "fixture.skill") {
          const text = "Offline instructions only; no business execution.";
          content = [{ type: "text", text }]; data = {};
          Object.assign(extra._meta.vxture, { result_kind: "distributed", delivery_digest_format: "skill-package-v1", resource_count: 0,
            delivery_digest: createHash("sha256").update(JSON.stringify({ content: text, resources: [] })).digest("hex") });
        } else data = state.badToolOutput ? { wrong: true } : { value: args.arguments?.value };
        return json({ jsonrpc: "2.0", id: rpc.id, result: { content, structuredContent: { ...data, ...extra } } });
      }
      if (!["/v1/chat", "/v1/embed", "/v1/parse", "/v1/rerank"].includes(path) || request.method !== "POST") return null;
      const body = await request.json();
      if (!body.taskId || [body.modelCode, body.endpointCode, body.taskProfile].filter(Boolean).length !== 1) return Response.json({ error: "fixture_attribution_required" }, { status: 400 });
      record({ task: body.taskId, request: body.requestId ?? "", operation: path });
      const modelCode = state.wrongModel ? "fixture.wrong" : body.modelCode ?? (path === "/v1/chat" ? "fixture.chat" : "fixture." + path.slice(4));
      if (path === "/v1/embed") return json({ modelCode, modelVersion: state.modelVersion, dimension: 2, vectors: body.texts.map(() => [0.25, 0.75]) });
      if (path === "/v1/rerank") return json({ modelCode, scores: body.candidates.map((c: { id: string }, index: number) => ({ id: c.id, score: 1 / (index + 1) })) });
      if (path === "/v1/parse") return json({ modelCode, task: body.task, pages: body.pages.map((page: { pageIndex: number }) => ({ pageIndex: page.pageIndex,
        ...(body.task === "ocr" ? { spans: [{ bbox: [0, 0, 1, 1], text: "Offline OCR" }] } : body.task === "layout" ? { blocks: [{ bbox: [0, 0, 1, 1], blockType: "text" }] } : body.task === "table" ? { rows: 0, cols: 0, cells: [] } : { latex: "x", bbox: [0, 0, 1, 1] }),
      })) });
      const tool = body.tools?.[0], hasToolResult = body.messages.some((m: { role: string }) => m.role === "tool");
      const toolCalls = tool && body.toolChoice !== "none" && !hasToolResult ? [{ id: "fixture-call", name: tool.name, arguments: { value: "framework-acceptance-echo" } }] : undefined;
      const content = hasToolResult ? "framework-acceptance-echo" : toolCalls ? "" : "Offline completion";
      const reasoning = body.thinking === "on" ? { fixtureOpaqueState: "continuation-only" } : undefined;
      if (!body.stream) return json({ id: randomUUID(), modelCode, message: { role: "assistant", content, ...(toolCalls ? { toolCalls } : {}), ...(reasoning ? { reasoning } : {}) }, latencyMs: 1, thinking: body.thinking ?? "off" });
      const events: unknown[] = [...(content ? [{ type: "text", delta: content }] : []), ...(toolCalls ?? []).map(toolCall => ({ type: "tool_call", toolCall })), { type: "done", modelCode, thinking: body.thinking ?? "off", ...(reasoning ? { reasoning } : {}) }];
      const data = events.map(event => "data: " + JSON.stringify(event) + "\n\n").join("") + (state.incompleteStream ? "" : "data: [DONE]\n\n");
      return new Response(data, { headers: { "content-type": "text/event-stream", "x-framework-fixture": "offline-only" } });
    },
  });
}

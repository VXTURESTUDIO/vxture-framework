import { assertAtlasErrorClassification, requireAtlasStatus, snapshotAtlasContract } from "./atlas-contract.js";
import type { AtlasContract } from "./atlas-parsers.js";
import { parseAtlasModels, parseAtlasRoutes, parseAtlasContract } from "./atlas-parsers.js";
import { atlasDataMethods } from "./atlas-data.js";
import { PlatformProtocolError, platformJson, protocolRecord, type PlatformCall, type PlatformOperation, type PlatformTransport, snapshotProtocolJson, withinPlatformSignal } from "./transport.js";
export type AtlasRoute = { readonly modelCode: string; readonly endpointCode?: never; readonly taskProfile?: never } | { readonly endpointCode: string; readonly modelCode?: never; readonly taskProfile?: never } | { readonly taskProfile: string; readonly modelCode?: never; readonly endpointCode?: never };
export interface AtlasToolCall { readonly id: string; readonly name: string; readonly arguments: Readonly<Record<string, unknown>> }
/** Server-only opaque continuation envelope; never flatten into displayed text. */
export type AtlasReasoning = Readonly<Record<string, unknown>>;
export interface AtlasMessage { readonly role: "system" | "user" | "assistant" | "tool"; readonly content: string; readonly toolCalls?: readonly AtlasToolCall[]; readonly toolCallId?: string; readonly name?: string; readonly reasoning?: AtlasReasoning }
export interface AtlasTool { readonly name: string; readonly description: string; readonly parameters: Readonly<Record<string, unknown>> }
export type AtlasToolChoice = "auto" | "none" | "required" | { readonly type: "function"; readonly name: string };
export type AtlasAttribution = { readonly requestId?: string; readonly taskId: string; readonly featureId?: string; readonly businessId?: string; readonly usageType?: "normal" | "retry" | "test" };
export type AtlasChatInput = AtlasRoute & AtlasAttribution & { readonly messages: readonly AtlasMessage[]; readonly temperature?: number; readonly maxTokens?: number; readonly topP?: number; readonly thinking?: "on" | "off"; readonly timeoutMs?: number; readonly tools?: readonly AtlasTool[]; readonly toolChoice?: AtlasToolChoice };
export interface AtlasUsage { readonly promptTokens: number; readonly completionTokens: number; readonly totalTokens: number; readonly cachedInputTokens?: number; readonly reasoningTokens?: number; readonly cacheWriteInputTokens?: number; readonly cacheWrite1hInputTokens?: number }
export interface AtlasCompletion { readonly id: string; readonly modelCode: string; readonly message: AtlasMessage; readonly usage: AtlasUsage | null; readonly latencyMs: number; readonly finishReason: string | null; readonly thinking: "on" | "off" | null }
export type AtlasStreamEvent = { readonly type: "text" | "reasoning"; readonly delta: string } | { readonly type: "tool_call"; readonly toolCall: AtlasToolCall } | { readonly type: "done"; readonly modelCode: string; readonly usage: AtlasUsage | null; readonly finishReason: string | null; readonly thinking: "on" | "off" | null; readonly reasoning?: AtlasReasoning } | { readonly type: "error"; readonly code: string; readonly retryable: boolean; readonly terminal: boolean };
const identifier = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 256 && !/[\u0000-\u0020\u007f]/.test(v);
const count = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0;
function route(input: AtlasRoute) {
  const keys = ["modelCode", "endpointCode", "taskProfile"].filter(key => (input as unknown as Record<string, unknown>)[key] !== undefined);
  if (keys.length !== 1 || !identifier((input as unknown as Record<string, unknown>)[keys[0]!])) throw Error("Invalid model route");
}
function usage(raw: unknown): AtlasUsage | null {
  if (raw === null || raw === undefined) return null;
  const r = protocolRecord(raw);
  if (![r.promptTokens,r.completionTokens,r.totalTokens].every(count)) throw Error("Invalid usage");
  const result: Record<string, number> = { promptTokens: Number(r.promptTokens), completionTokens: Number(r.completionTokens), totalTokens: Number(r.totalTokens) };
  for (const key of ["cachedInputTokens", "reasoningTokens", "cacheWriteInputTokens", "cacheWrite1hInputTokens"]) if (r[key] !== undefined) { if (!count(r[key])) throw Error("Invalid usage"); result[key] = Number(r[key]); }
  return Object.freeze(result) as unknown as AtlasUsage;
}
function toolCall(raw: unknown): AtlasToolCall {
  const r = protocolRecord(raw); if (!identifier(r.id) || !identifier(r.name)) throw Error("Invalid tool call");
  return Object.freeze({ id: r.id, name: r.name, arguments: Object.freeze({ ...protocolRecord(r.arguments) }) });
}
function message(raw: unknown): AtlasMessage {
  const r = protocolRecord(raw);
  if (!["system","user","assistant","tool"].includes(String(r.role)) || typeof r.content !== "string") throw Error("Invalid message");
  if (r.toolCalls !== undefined && (!Array.isArray(r.toolCalls) || r.toolCalls.length > 128) || r.toolCallId !== undefined && !identifier(r.toolCallId) || r.name !== undefined && !identifier(r.name)) throw Error("Invalid message");
  return Object.freeze({ role: r.role as AtlasMessage["role"], content: r.content,
    ...(Array.isArray(r.toolCalls) ? { toolCalls: Object.freeze(r.toolCalls.map(toolCall)) } : {}),
    ...(typeof r.toolCallId === "string" ? { toolCallId: r.toolCallId } : {}), ...(typeof r.name === "string" ? { name: r.name } : {}),
    ...(r.reasoning !== undefined ? { reasoning: Object.freeze({ ...protocolRecord(r.reasoning) }) } : {}),
  });
}
function mode(raw: unknown): "on" | "off" | null { if (raw === undefined || raw === null) return null; if (raw !== "on" && raw !== "off") throw Error("Invalid thinking mode"); return raw; }
export function parseAtlasCompletion(raw: unknown): AtlasCompletion {
  const r = protocolRecord(raw);
  if (!identifier(r.id) || !identifier(r.modelCode) || typeof r.latencyMs !== "number" || !Number.isFinite(r.latencyMs) || r.latencyMs < 0 || r.finishReason !== undefined && typeof r.finishReason !== "string") throw Error("Invalid completion");
  const m = message(r.message); if (m.role !== "assistant") throw Error("Invalid completion role");
  return Object.freeze({ id: r.id, modelCode: r.modelCode, message: m, usage: usage(r.usage), latencyMs: r.latencyMs, finishReason: typeof r.finishReason === "string" ? r.finishReason : null, thinking: mode(r.thinking) });
}
function parseStreamEvent(raw: unknown): AtlasStreamEvent {
  const r = protocolRecord(raw);
  if ((r.type === "text" || r.type === "reasoning") && typeof r.delta === "string") return { type: r.type, delta: r.delta };
  if (r.type === "tool_call") return { type: "tool_call", toolCall: toolCall(r.toolCall) };
  if (r.type === "error" && identifier(r.code) && typeof r.retryable === "boolean") return { type: "error", code: r.code, retryable: r.retryable, terminal: r.code !== "UPSTREAM_FRAME_UNPARSEABLE" };
  if (r.type === "done" && identifier(r.modelCode) && (r.finishReason === undefined || typeof r.finishReason === "string")) return { type: "done", modelCode: r.modelCode, usage: usage(r.usage), finishReason: typeof r.finishReason === "string" ? r.finishReason : null, thinking: mode(r.thinking), ...(r.reasoning !== undefined ? { reasoning: Object.freeze({ ...protocolRecord(r.reasoning) }) } : {}) };
  throw Error("Invalid stream event");
}
function chatBody(input: AtlasChatInput, stream: boolean) {
  input = snapshotProtocolJson(input, 8 * 1024 * 1024) as unknown as AtlasChatInput;
  route(input);
  if (!identifier(input.taskId)) throw Error("Task attribution required");
  const r = protocolRecord(input);
  const allowed = new Set(["modelCode","endpointCode","taskProfile","messages","temperature","maxTokens","topP","thinking","timeoutMs","tools","toolChoice","requestId","taskId","featureId","businessId","usageType"]);
  if (Object.keys(r).some(key => !allowed.has(key)) || !Array.isArray(input.messages) || !input.messages.length || input.messages.length > 1000) throw Error("Invalid chat input");
  if (input.temperature !== undefined && (!Number.isFinite(input.temperature) || input.temperature < 0 || input.temperature > 2) || input.topP !== undefined && (!Number.isFinite(input.topP) || input.topP <= 0 || input.topP > 1) || input.maxTokens !== undefined && (!count(input.maxTokens) || input.maxTokens < 1) || input.timeoutMs !== undefined && (!count(input.timeoutMs) || input.timeoutMs < 1 || input.timeoutMs > 300000)) throw Error("Invalid chat options");
  if (input.thinking !== undefined) mode(input.thinking);
  for (const key of ["requestId","taskId","featureId","businessId"]) if (r[key] !== undefined && !identifier(r[key])) throw Error("Invalid attribution");
  if (input.usageType !== undefined && !["normal","retry","test"].includes(input.usageType)) throw Error("Invalid usage type");
  if (input.tools !== undefined && (!Array.isArray(input.tools) || input.tools.length > 128 || input.tools.some(t => !identifier(t.name) || typeof t.description !== "string" || !t.parameters || typeof t.parameters !== "object" || Array.isArray(t.parameters)))) throw Error("Invalid tools");
  if (input.toolChoice !== undefined && !["auto","none","required"].includes(String(input.toolChoice))) { const c = protocolRecord(input.toolChoice); if (c.type !== "function" || !identifier(c.name)) throw Error("Invalid tool choice"); }
  const body = { ...input, messages: input.messages.map(message), stream };
  if (Buffer.byteLength(JSON.stringify(body)) > 8 * 1024 * 1024) throw Error("Chat request too large");
  return body;
}
/** Atlas performs its own usage reporting. This client never reports tokens again. */
export function createAtlasClient(transport: PlatformTransport, expectedContract?: AtlasContract) {
  const contract = expectedContract === undefined ? undefined : snapshotAtlasContract(expectedContract);
  async function json(id: PlatformOperation, body?: unknown, options: PlatformCall = {}) {
    const lease = await transport.request(id, { timeoutMs: 120000, ...options, ...(body === undefined ? {} : { body }) });
    await requireAtlasStatus(lease, id, contract);
    return platformJson(lease, id, 16 * 1024 * 1024);
  }
  return Object.freeze({
    ...atlasDataMethods(json),
    async models(options: Pick<PlatformCall,"signal"> = {}) {
      try { return parseAtlasModels(await json("atlas.models", undefined, { ...options, query: { scope: "caller" } })); }
      catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("invalid_response", "atlas.models"); }
    },
    async routes(options: Pick<PlatformCall,"signal"> = {}) {
      try { return parseAtlasRoutes(await json("atlas.routes", undefined, options)); }
      catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("invalid_response", "atlas.routes"); }
    },
    async contract(options: Pick<PlatformCall,"signal"> = {}) {
      try { return snapshotAtlasContract(parseAtlasContract(await json("atlas.contract", undefined, options))); }
      catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("invalid_response", "atlas.contract"); }
    },
    async chat(input: AtlasChatInput, options: Pick<PlatformCall,"signal"> = {}) {
      let body: ReturnType<typeof chatBody>; try { body = chatBody(input, false); } catch { throw new PlatformProtocolError("invalid_input","atlas.chat"); }
      try { return parseAtlasCompletion(await json("atlas.chat", body, { ...options, timeoutMs: body.timeoutMs ?? 120000 })); }
      catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("unknown_outcome","atlas.chat"); }
    },
    async *stream(input: AtlasChatInput, options: Pick<PlatformCall,"signal"> = {}): AsyncGenerator<AtlasStreamEvent> {
      let body: ReturnType<typeof chatBody>; try { body = chatBody(input, true); } catch { throw new PlatformProtocolError("invalid_input","atlas.chat"); }
      const lease = await transport.request("atlas.chat", { ...options, body, timeoutMs: body.timeoutMs ?? 120000, headers: { accept: "text/event-stream", "content-type": "application/json" } });
      await requireAtlasStatus(lease,"atlas.chat",contract);
      const reader = lease.response.body?.getReader();
      if (!reader || !lease.response.headers.get("content-type")?.includes("text/event-stream")) { lease.cancel(); throw new PlatformProtocolError("unknown_outcome","atlas.chat"); }
      const decoder = new TextDecoder("utf-8", { fatal: true });
      let buffer = "", total = 0, terminal = false;
      let doneEvent: Extract<AtlasStreamEvent,{type:"done"}> | null = null;
      const abort = () => { void reader.cancel().catch(() => {}); };
      lease.signal.addEventListener("abort", abort, {once:true});
      try {
        while (true) {
          lease.signal.throwIfAborted(); const next = await withinPlatformSignal(() => reader.read(), lease.signal); lease.signal.throwIfAborted(); await lease.assertCurrent();
          total += next.value?.byteLength ?? 0; if (total > 64 * 1024 * 1024) throw Error("Stream too large");
          buffer += next.done ? decoder.decode() : decoder.decode(next.value,{stream:true});
          while (true) {
            const boundary = /\r?\n\r?\n/.exec(buffer); if (!boundary) break;
            const frame = buffer.slice(0,boundary.index); buffer = buffer.slice(boundary.index+boundary[0].length);
            if (frame.length > 1048576) throw Error("Frame too large");
            const data = frame.split(/\r?\n/).filter(line => line.startsWith("data:")).map(line => line.slice(5).replace(/^ /, "")).join("\n");
            if (!data) continue;
            await lease.assertCurrent();
            if (data === "[DONE]") { if (!doneEvent) throw Error("Missing terminal receipt"); terminal = true; yield doneEvent; return; }
            const event = parseStreamEvent(JSON.parse(data));
            if (doneEvent) throw Error("Event after done");
            if (event.type === "error") {
              assertAtlasErrorClassification(event.code,event.retryable,contract);
              yield event;
              if(event.terminal){terminal = true; return;}
              continue;
            }
            if (event.type === "done") doneEvent = event; else yield event;
          }
          if (buffer.length > 1048576) throw Error("Frame too large");
          if (next.done) break;
        }
        if (!terminal) throw Error("Truncated model stream");
      } catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("unknown_outcome","atlas.chat"); }
      finally { lease.signal.removeEventListener("abort",abort); void reader.cancel().catch(()=>{}); lease.release(); }
    },
  });
}

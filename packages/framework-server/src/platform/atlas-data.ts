import { parseAtlasPage } from "./atlas-parsers.js";
import type { AtlasAttribution, AtlasRoute } from "./atlas.js";
import { PlatformProtocolError, protocolRecord, snapshotProtocolJson, type PlatformCall, type PlatformOperation } from "./transport.js";
export type AtlasDataInput = AtlasRoute & Pick<AtlasAttribution,"requestId"|"taskId">;
export interface AtlasParsePage { readonly pageIndex: number; readonly imageRef?: string; readonly imageBase64?: string; readonly regions?: readonly unknown[] }
export type AtlasParseTask = "layout" | "ocr" | "table" | "formula";
export interface AtlasEmbedding { readonly modelCode: string; readonly modelVersion: string; readonly dimension: number; readonly vectors: readonly (readonly number[])[] }
type Json = (id: PlatformOperation, body?: unknown, options?: PlatformCall) => Promise<unknown>;
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 256 && !/[\u0000-\u0020\u007f]/.test(v);
function validate(raw: unknown, extra: readonly string[], operation: PlatformOperation) {
  let r:Record<string,unknown>;try{r=protocolRecord(raw);}catch{throw new PlatformProtocolError("invalid_input",operation);}
  const route = ["modelCode","endpointCode","taskProfile"].filter(k => r[k] !== undefined);
  if (!id(r.taskId) || route.length !== 1 || !id(r[route[0]!]) || Object.keys(r).some(k => !["modelCode","endpointCode","taskProfile","requestId","taskId",...extra].includes(k)) || ["requestId","taskId"].some(k => r[k] !== undefined && !id(r[k]))) throw new PlatformProtocolError("invalid_input",operation);
  if (Buffer.byteLength(JSON.stringify(r)) > 16 * 1024 * 1024) throw new PlatformProtocolError("invalid_input",operation);
}
function snapshot<T>(raw:T,operation:PlatformOperation):T {
  try{return snapshotProtocolJson(raw,16*1024*1024) as T;}catch{throw new PlatformProtocolError("invalid_input",operation);}
}
export function atlasDataMethods(json: Json) {
  return {
    async embed(input: AtlasDataInput & { readonly texts: readonly string[] }, options: Pick<PlatformCall,"signal"> = {}): Promise<AtlasEmbedding> {
      input=snapshot(input,"atlas.embed");
      validate(input,["texts"],"atlas.embed");
      if (!Array.isArray(input.texts) || !input.texts.length || input.texts.length > 10000 || input.texts.some(t => typeof t !== "string" || !t.length)) throw new PlatformProtocolError("invalid_input","atlas.embed");
      try {
        const r = protocolRecord(await json("atlas.embed",input,options));
        if (!id(r.modelCode) || input.modelCode!==undefined&&r.modelCode!==input.modelCode || !id(r.modelVersion) || !Number.isSafeInteger(r.dimension) || Number(r.dimension) < 1 || Number(r.dimension) > 65536 || !Array.isArray(r.vectors) || r.vectors.length !== input.texts.length) throw Error();
        const vectors = r.vectors.map(v => { if (!Array.isArray(v) || v.length !== r.dimension || v.some(n => typeof n !== "number" || !Number.isFinite(n))) throw Error(); return Object.freeze([...v] as number[]); });
        return Object.freeze({ modelCode:r.modelCode, modelVersion:r.modelVersion, dimension:Number(r.dimension), vectors:Object.freeze(vectors) });
      } catch(error) { if(error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("unknown_outcome","atlas.embed"); }
    },
    async rerank(input: AtlasDataInput & { readonly query: string; readonly candidates: readonly { readonly id: string; readonly text: string }[] }, options: Pick<PlatformCall,"signal"> = {}) {
      input=snapshot(input,"atlas.rerank");
      validate(input,["query","candidates"],"atlas.rerank");
      if (!Array.isArray(input.candidates) || input.candidates.some(c => !c || typeof c !== "object")) throw new PlatformProtocolError("invalid_input","atlas.rerank");
      const ids = new Set(input.candidates.map(c => c.id));
      if (typeof input.query !== "string" || !input.query.length || !Array.isArray(input.candidates) || !input.candidates.length || input.candidates.length > 100 || ids.size !== input.candidates.length || input.candidates.some(c => !id(c.id) || typeof c.text !== "string")) throw new PlatformProtocolError("invalid_input","atlas.rerank");
      try {
        const r = protocolRecord(await json("atlas.rerank",input,options));
        if (!id(r.modelCode) || input.modelCode!==undefined&&r.modelCode!==input.modelCode || !Array.isArray(r.scores) || r.scores.length !== ids.size) throw Error();
        const seen = new Set<string>();
        const scores = r.scores.map(value => { const s = protocolRecord(value); if (!id(s.id) || !ids.has(s.id) || seen.has(s.id) || typeof s.score !== "number" || !Number.isFinite(s.score)) throw Error(); seen.add(s.id); return Object.freeze({id:s.id,score:s.score}); });
        return Object.freeze({modelCode:r.modelCode,scores:Object.freeze(scores)});
      } catch(error) { if(error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("unknown_outcome","atlas.rerank"); }
    },
    async parse(input: AtlasDataInput & { readonly task: AtlasParseTask; readonly pages: readonly AtlasParsePage[] }, options: Pick<PlatformCall,"signal"> = {}) {
      input=snapshot(input,"atlas.parse");
      validate(input,["task","pages"],"atlas.parse");
      if (!["layout","ocr","table","formula"].includes(input.task) || !Array.isArray(input.pages) || !input.pages.length || input.pages.length > 1000) throw new PlatformProtocolError("invalid_input","atlas.parse");
      const indexes = new Set<number>();
      for (const p of input.pages) {
        if (!p || typeof p !== "object" || !Number.isSafeInteger(p.pageIndex) || p.pageIndex < 0 || indexes.has(p.pageIndex) || !(typeof p.imageRef === "string" && p.imageRef.trim().length > 0) && !(typeof p.imageBase64 === "string" && p.imageBase64.trim().length > 0) || p.regions !== undefined && !Array.isArray(p.regions)) throw new PlatformProtocolError("invalid_input","atlas.parse");
        indexes.add(p.pageIndex);
      }
      try {
        const r = protocolRecord(await json("atlas.parse",input,options));
        if (!id(r.modelCode) || input.modelCode!==undefined&&r.modelCode!==input.modelCode || r.task !== input.task || !Array.isArray(r.pages) || r.pages.length !== indexes.size) throw Error();
        const seen = new Set<number>();
        const pages = r.pages.map(value => { const p = protocolRecord(value); if (!Number.isSafeInteger(p.pageIndex) || !indexes.has(Number(p.pageIndex)) || seen.has(Number(p.pageIndex))) throw Error(); seen.add(Number(p.pageIndex)); return parseAtlasPage(p,input.task); });
        // Page payload is a task-specific server envelope; never expose upstream provider records.
        return Object.freeze({modelCode:r.modelCode,task:input.task,pages:Object.freeze(pages)});
      } catch(error) { if(error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("unknown_outcome","atlas.parse"); }
    },
  };
}

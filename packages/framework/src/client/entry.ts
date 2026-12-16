import { parseAccessDecision, isProductPlanePath, productLocalPath, productPlane, type Plane, type AccessDecision } from "../contracts/index.js";

/** Reads a server entry projection. It never creates a session or authorizes business calls. */
export function createEntryAccessClient(plane: Plane, options: { readonly endpoint?: string; readonly request?: typeof fetch } = {}) {
  const config = productPlane(plane), endpoint = productLocalPath(options.endpoint ?? config.accessPath);
  if (!isProductPlanePath(plane, endpoint.href) || endpoint.href !== endpoint.pathname) throw new Error("Entry endpoint plane mismatch");
  const request = options.request ?? fetch;
  let disposed = false, revision = 0;
  const pending = new Set<AbortController>();
  const clear = () => { revision++; for (const controller of pending) controller.abort(); pending.clear(); };
  const unavailable = (): AccessDecision => Object.freeze({ state: "unavailable", plane, reason: "identity-unavailable" });
  return Object.freeze({
    async read(signal?: AbortSignal): Promise<AccessDecision> {
      if (disposed) throw new Error("Entry client disposed");
      const epoch = ++revision, controller = new AbortController();
      for (const previous of pending) previous.abort();
      pending.clear(); pending.add(controller);
      try {
        const response = await request(endpoint.href, { method: "GET", credentials: "same-origin", cache: "no-store", redirect: "error", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000), ...(signal ? [signal] : [])]) });
        if (![200, 401, 403].includes(response.status)) return unavailable();
        if (response.headers.get("content-type")?.split(";")[0] !== "application/json" || !response.body) return unavailable();
        const reader = response.body.getReader(), decoder = new TextDecoder();
        let text = "", bytes = 0;
        try {
          while (true) {
            const item = await reader.read(); if (item.done) break;
            bytes += item.value.byteLength;
            if (bytes > 8192) return unavailable();
            text += decoder.decode(item.value, { stream: true });
          }
          text += decoder.decode();
        } finally { await reader.cancel().catch(() => {}); }
        const body = JSON.parse(text), decision = parseAccessDecision(body.decision);
        if (disposed || epoch !== revision || signal?.aborted || controller.signal.aborted) throw new Error("Stale entry response");
        if (decision.plane !== plane || decision.state === "allowed" && response.status !== 200) return unavailable();
        return decision;
      } catch {
        if (disposed || epoch !== revision || signal?.aborted || controller.signal.aborted) throw new Error("Stale entry response");
        return unavailable();
      } finally { pending.delete(controller); }
    }, clear,
    dispose() { disposed = true; clear(); },
  });
}

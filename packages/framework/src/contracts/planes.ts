/** Fixed product-plane boundaries shared by routing, entry UI and server adapters. */
export type ProductPlane = "customer" | "workforce";
export interface SharedProductRoute {
  readonly prefix: string;
  readonly parameter: string;
}
export type ProductRoutePolicy = readonly SharedProductRoute[];
/** Trusted host routing metadata. This classifies navigation, never session or business authority. */
export function parseProductRoutePolicy(raw: ProductRoutePolicy = []): ProductRoutePolicy {
  if (!Array.isArray(raw) || raw.length > 16) throw new Error('Invalid product route policy');
  const seen = new Set<string>();
  return Object.freeze(raw.map(rule => {
    if (!rule || Object.keys(rule).sort().join(',') !== 'parameter,prefix' || typeof rule.prefix !== 'string' ||
        !/^\/[a-z][a-z0-9-]*(?:\/[a-z][a-z0-9-]*)*$/.test(rule.prefix) ||
        /^\/(?:api|auth|gate|operations|_next)(?:\/|$)/.test(rule.prefix) || seen.has(rule.prefix) ||
        typeof rule.parameter !== 'string' || !/^[a-z][a-zA-Z0-9_-]{0,31}$/.test(rule.parameter)) throw new Error('Invalid product route policy');
    seen.add(rule.prefix); return Object.freeze({prefix:rule.prefix,parameter:rule.parameter});
  }));
}
const base = "https://product.invalid";
export function productPlane(plane: ProductPlane) {
  if (plane !== "customer" && plane !== "workforce") throw new Error("Invalid product plane");
  const operations = plane === "workforce";
  return Object.freeze({ plane, operations, home: operations ? "/operations" : "/", authPrefix: operations ? "/operations/auth" : "/auth", accessPath: operations ? "/api/operations/access" : "/api/access" });
}
/** Normalize once before classifying paths; encoded separators and nested escapes are ambiguous. */
export function productLocalPath(raw: string): { readonly href: string; readonly pathname: string } {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.startsWith("//") || /[\s\\\u0000-\u001f\u007f]/.test(raw)) throw new Error("Invalid product destination");
  const url = new URL(raw, base);
  if (url.origin !== base || /%(?:2f|5c|25|0[0-9a-f]|1[0-9a-f]|7f)/i.test(url.pathname)) throw new Error("Invalid product destination");
  const pathname = decodeURIComponent(url.pathname);
  if (/[\\\u0000-\u001f\u007f]/.test(pathname)) throw new Error("Invalid product destination");
  return Object.freeze({ href: url.pathname + url.search + url.hash, pathname });
}
/** Route ownership, never an authorization decision. API and page handlers still verify sessions. */
export function isProductPlanePath(plane: ProductPlane, raw: string, routePolicy: ProductRoutePolicy = []): boolean {
  const config = productPlane(plane);
  try {
    const { pathname, href } = productLocalPath(raw);
    const policy = parseProductRoutePolicy(routePolicy);
    const selected = policy.filter(rule => pathname === rule.prefix || pathname.startsWith(rule.prefix + '/')).sort((a,b)=>b.prefix.length-a.prefix.length)[0];
    if (selected) {
      const values = new URL(href,base).searchParams.getAll(selected.parameter);
      return values.length === 1 && values[0] === plane;
    }
    const operations = pathname === "/operations" || pathname.startsWith("/operations/") || pathname === "/api/operations" || pathname.startsWith("/api/operations/");
    return config.operations === operations;
  } catch { return false; }
}
export function safePlaneReturnTo(plane: ProductPlane, raw: string | null | undefined, routePolicy: ProductRoutePolicy = []): string {
  const config = productPlane(plane);
  try {
    const path = productLocalPath(raw ?? config.home);
    if (!isProductPlanePath(plane, path.href, routePolicy) || path.pathname === config.authPrefix || path.pathname.startsWith(config.authPrefix + "/") || path.pathname === "/api" || path.pathname.startsWith("/api/")) return config.home;
    return path.href;
  } catch { return config.home; }
}
/** Pure document identity. The host binds product names and existing DS favicon assets. */
export function productPlaneDocument(plane: ProductPlane, input: { readonly productName: string; readonly pageTitle: string; readonly favicon: string }) {
  const config = productPlane(plane);
  if ([input.productName, input.pageTitle].some(v => typeof v !== "string" || !v.trim() || v.length > 256 || /[\u0000-\u001f\u007f]/.test(v))) throw new Error("Invalid product document identity");
  const favicon = productLocalPath(input.favicon).href;
  return Object.freeze({ plane, title: [config.operations ? "ADMIN" : null, input.pageTitle, input.productName].filter(Boolean).join(" \u00b7 "), favicon });
}

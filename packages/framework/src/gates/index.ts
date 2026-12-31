import { parseAccessDecision, type AccessDecision } from "../contracts/access.js";
import { isProductPlanePath, productLocalPath, type ProductRoutePolicy } from "../contracts/planes.js";
import type { Plane, SessionSnapshot } from "../contracts/index.js";
import { gateText } from "./copy.js";

export { gateText } from "./copy.js";
export type GateLocale = "zh-CN" | "en-US";
export const CUSTOMER_GATE_STATES = Object.freeze(Object.keys(gateText) as CustomerGateState[]);
export type CustomerGateState = keyof typeof gateText;
export const WORKFORCE_GATE_STATES = Object.freeze([
  "checking", "signin", "recover", "unavailable", "connection", "offline", "limited", "inactive",
  "unconfigured", "cancelled", "callback", "changed", "permission-required",
] as const);
export type WorkforceGateState = typeof WORKFORCE_GATE_STATES[number];
export type GateSelection =
  | { readonly plane: "customer"; readonly state: CustomerGateState }
  | { readonly plane: "workforce"; readonly state: WorkforceGateState };
export type GateActionKey = "signin" | "recheck" | "workspace" | "activate" | "subscription" | "restart";
export type GateRoutes = Readonly<Partial<Record<Exclude<GateActionKey, "recheck">, string>>>;
export interface GateAction {
  readonly key: GateActionKey;
  readonly label: string;
  readonly href?: string;
  readonly newTab?: boolean;
}
export interface GatePresentation {
  readonly schemaVersion: 1;
  readonly plane: Plane;
  readonly state: CustomerGateState | WorkforceGateState;
  readonly title: string;
  readonly hint: string;
  readonly locale: GateLocale;
  readonly actions: readonly GateAction[];
  readonly busy: boolean;
}

/** Display destinations only. Host routes must still enforce their own authorization. */
export function safeGateHref(value: string): string {
  if (typeof value !== "string" || value !== value.trim() || /[\s\\\u0000-\u001f\u007f]/.test(value)) throw new Error("Unsafe gate destination");
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("Unsafe gate destination"); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Unsafe gate destination");
  return url.href;
}

/** Trusted external destinations are allowed; local links cannot switch product plane. */
export function safePlaneGateHref(plane: Plane, raw: string, routePolicy: ProductRoutePolicy = []): string {
  const href = safeGateHref(raw);
  if (href.startsWith("/")) {
    const local = productLocalPath(href);
    if (!isProductPlanePath(plane, local.href, routePolicy)) throw new Error("Gate destination plane mismatch");
    return local.href;
  }
  return href;
}

export function entryPlaneLabel(plane: Plane, locale: GateLocale): string {
  if (!["customer", "workforce"].includes(plane)) throw new Error("Invalid entry plane");
  return plane === "workforce" ? (locale === "zh-CN" ? "ADMIN \u00b7 \u4ea7\u54c1\u8fd0\u8425" : "ADMIN \u00b7 Product operations") : (locale === "zh-CN" ? "\u7528\u6237\u5de5\u4f5c\u53f0" : "User workspace");
}

/** Resolves visual presets; never derives a gate decision from a browser identity. */
export function resolveGate(selection: GateSelection, locale: GateLocale, routes: GateRoutes = {}, routePolicy: ProductRoutePolicy = []): GatePresentation {
  const states: readonly string[] = selection.plane === "customer" ? CUSTOMER_GATE_STATES : WORKFORCE_GATE_STATES;
  if (!["customer", "workforce"].includes(selection.plane) || !states.includes(selection.state) || !["zh-CN", "en-US"].includes(locale)) throw new Error("Invalid gate selection");
  const zh = locale === "zh-CN";
  const staff = selection.plane === "workforce";
  let copy: readonly [string, string, string, string];
  if (selection.state === "permission-required" && staff) copy = ["\u9700\u8981\u5de5\u4f5c\u4eba\u5458\u6743\u9650", "\u8bf7\u8054\u7cfb\u4ea7\u54c1\u7ba1\u7406\u5458\u786e\u8ba4\u4f60\u7684\u8bbf\u95ee\u8303\u56f4", "Staff permission required", "Ask the product administrator to review your access scope."];
  else copy = gateText[selection.state];
  if (staff && selection.state === "signin") copy = ["\u5de5\u4f5c\u4eba\u5458\u767b\u5f55", "\u4f7f\u7528\u5df2\u6388\u6743\u7684\u5de5\u4f5c\u4eba\u5458\u8d26\u53f7\u8fdb\u5165\u4ea7\u54c1\u7ba1\u7406\u7aef", "Staff sign in", "Use an authorized staff account to enter product administration."];
  if (staff && selection.state === "changed") copy = ["\u5de5\u4f5c\u4eba\u5458\u4f1a\u8bdd\u5df2\u53d8\u66f4", "\u539f\u64cd\u4f5c\u4e0a\u4e0b\u6587\u5df2\u9694\u79bb\uff0c\u8bf7\u91cd\u65b0\u6838\u9a8c\u8bbf\u95ee\u6743\u9650", "Staff session changed", "The previous operation context is isolated. Verify access again."];
  const defaults: Record<Exclude<GateActionKey, "recheck">, string> = {
    signin: staff ? "/operations/auth/login" : "/auth/login",
    workspace: "/gate", activate: "/gate", subscription: "/gate", restart: staff ? "/operations" : "/",
  };
  const actions: GateAction[] = [];
  function add(key: GateActionKey, labels: readonly [string, string], newTab = false) {
    const base = { key, label: labels[zh ? 0 : 1] };
    actions.push(Object.freeze(key === "recheck" ? base : { ...base, href: safePlaneGateHref(selection.plane, routes[key] ?? defaults[key], routePolicy), ...(newTab ? { newTab: true } : {}) }));
  }
  switch (selection.state) {
    case "checking": break;
    case "signin": case "cancelled": case "callback": add("signin", ["\u7ee7\u7eed\u767b\u5f55", "Continue sign in"]); break;
    case "recover": add("signin", ["\u91cd\u65b0\u767b\u5f55", "Sign in again"], true); add("recheck", ["\u91cd\u65b0\u68c0\u67e5", "Check again"]); break;
    case "workspace": add("workspace", ["\u9009\u62e9\u5de5\u4f5c\u7a7a\u95f4", "Choose workspace"]); add("recheck", ["\u91cd\u65b0\u68c0\u67e5", "Check again"]); break;
    case "subscription": add("activate", ["\u524d\u5f80\u5f00\u901a", "Activate product"]); add("recheck", ["\u91cd\u65b0\u68c0\u67e5", "Check again"]); break;
    case "renew": add("subscription", ["\u5904\u7406\u8ba2\u9605", "Review subscription"]); add("recheck", ["\u91cd\u65b0\u68c0\u67e5", "Check again"]); break;
    case "changed": add("restart", ["\u91cd\u65b0\u5f00\u59cb", "Start again"]); break;
    default: add("recheck", ["\u91cd\u65b0\u68c0\u67e5", "Check again"]);
  }
  return Object.freeze({ schemaVersion: 1, ...selection, locale, title: copy[zh ? 0 : 2], hint: copy[zh ? 1 : 3], actions: Object.freeze(actions), busy: selection.state === "checking" });
}

/** Only already-authenticated display snapshots can populate the optional identity slot. */
export function gateIdentity(snapshot: SessionSnapshot | undefined, plane: Plane): SessionSnapshot | undefined {
  if (snapshot && snapshot.plane !== plane) throw new Error("Gate identity plane mismatch");
  return snapshot?.status === "authenticated" ? snapshot : undefined;
}


/** Presentation projection only: the host still enforces page and API access. */
export function entryGateSelection(plane: Plane, decision: AccessDecision | null): GateSelection | null {
  if (plane !== "customer" && plane !== "workforce") throw new Error("Invalid entry plane");
  if (decision === null) return { plane, state: "checking" };
  try { decision = parseAccessDecision(decision); } catch { return { plane, state: "unavailable" }; }
  if (decision.plane !== plane) return { plane, state: "unavailable" };
  switch (decision.state) {
    case "allowed": return null;
    case "login": return { plane, state: "signin" };
    case "reauthentication-required": return { plane, state: "recover" };
    case "unavailable": return { plane, state: "unavailable" };
    case "denied":
      if (decision.reason === "plane-mismatch" || decision.reason === "invalid-context") return { plane, state: "unavailable" };
      if (plane === "workforce") return { plane, state: "permission-required" };
      if (decision.reason === "workspace") return { plane, state: "workspace" };
      if (["permission", "resource", "constraint"].includes(decision.reason)) return { plane, state: "permission-required" };
      if (decision.reason === "entitlement") return { plane, state: "subscription-member" };
      if (decision.reason === "product-access") return { plane, state: "seat-required" };
      return { plane, state: "unavailable" };
    default: return { plane, state: "unavailable" };
  }
}

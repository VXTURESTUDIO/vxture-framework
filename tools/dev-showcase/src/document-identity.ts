import { productPlaneDocument, type Plane } from "@vxturestudio/app-framework/contracts";
import { framePage, framePrefix, layouts } from "./frame-registry";
import { resolveGate, CUSTOMER_GATE_STATES, WORKFORCE_GATE_STATES, type GateSelection } from "@vxturestudio/app-framework/gates";

/** Host-owned sample brand and DS asset references; the shared framework holds neither. */
export function showcaseDocument(plane: Plane, view: readonly string[] = [], state?: string | null) {
  const id = view.at(-1) ?? "overview", staff = plane === "workforce";
  const path = framePrefix(plane) + "/" + (view.length ? view.join("/") : "overview");
  let title = framePage(plane, path)?.label ?? (view.length === 1 ? layouts.find(entry => entry.id === id)?.label : undefined) ?? (staff ? "\u4ea7\u54c1\u8fd0\u8425" : "\u7528\u6237\u5de5\u4f5c\u53f0");
  if (view.length === 1 && id === "landing") title = staff ? "\u8fd0\u8425\u5165\u53e3" : "\u7528\u6237\u5165\u53e3";
  if (view.length === 1 && (id === "access" || id === "callback")) title = staff ? "\u8fd0\u8425\u51c6\u5165" : "\u7528\u6237\u51c6\u5165";
  if (view.length === 1 && id === "gate") {
    const states: readonly string[] = staff ? WORKFORCE_GATE_STATES : CUSTOMER_GATE_STATES;
    title = resolveGate({ plane, state: state && states.includes(state) ? state : "signin" } as GateSelection, "zh-CN").title;
  }
  const identity = productPlaneDocument(plane, { productName: "\u5982\u5f71", pageTitle: title, favicon: "/__dev/identity/" + (staff ? "favicon-admin.ico" : "favicon-products.ico") });
  return { title: { absolute: identity.title }, icons: { icon: identity.favicon, shortcut: identity.favicon } };
}

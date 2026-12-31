import type { Plane } from "../contracts/index.js";
export { shellRecipe, nextShellPanel, shellAuxiliaryPlacement, shellAuxiliaryLayout, type ShellRecipe, type ShellPanelKey } from "./layout.js";
import { productLocalPath, isProductPlanePath, type ProductRoutePolicy } from "../contracts/index.js";
export { createProductCatalog, type ProductCatalogDefinition, type ProductModuleDefinition, type ProductPageDefinition, type ProductCatalogPage, type ProductCatalogContext, type ProductCatalogGroup, type ProductPageKind, type ProductShellRecipe } from "./catalog.js";
export interface HeaderButton { readonly id: string; readonly labelKey: string; readonly functionKey: string }
export interface HeaderMode {
  readonly id: string;
  readonly visible: Readonly<Record<"G4" | "G5" | "G6" | "G7", boolean>>;
  readonly buttons: readonly HeaderButton[];
  readonly region: { readonly from: "G4" | "G5" | "G6" | "G7"; readonly to: "G4" | "G5" | "G6" | "G7";
    readonly componentKey: string; readonly overflow: "collapse" | "horizontal-scroll" | "compact-variant" } | null;
  readonly searchConflict: "none" | "search-disabled" | "replace-region-preserve-state";
}
export interface ShellDestination { readonly id: string; readonly label: string; readonly href: string; readonly plane: Plane }
export function validateHeaderMode(mode: HeaderMode): HeaderMode {
  const fail = () => { throw new Error("Invalid product Header mode"); };
  if (!mode || !/^[a-z][a-z0-9-]*$/.test(mode.id) || !mode.visible || Object.keys(mode.visible).sort().join() !== "G4,G5,G6,G7" ||
    Object.values(mode.visible).some(v => typeof v !== "boolean") || !Array.isArray(mode.buttons) || mode.buttons.length > 8) fail();
  const ids = new Set<string>();
  for (const b of mode.buttons) {
    if (!b || Object.keys(b).sort().join() !== "functionKey,id,labelKey" || !/^[a-z][a-z0-9-]*$/.test(b.id) || ids.has(b.id) ||
      !/^[a-z][a-zA-Z0-9.-]*$/.test(b.labelKey) || !/^[a-z][a-z0-9-]*$/.test(b.functionKey) || ["login", "sign-in", "sign-up"].includes(b.functionKey)) fail();
    ids.add(b.id);
  }
  if (mode.region) {
    const groups = ["G4", "G5", "G6", "G7"] as const, start = groups.indexOf(mode.region.from), end = groups.indexOf(mode.region.to);
    if (start < 0 || end < start || groups.slice(start, end + 1).some(g => mode.visible[g]) ||
      !/^[a-z][a-z0-9-]*$/.test(mode.region.componentKey) || !["collapse", "horizontal-scroll", "compact-variant"].includes(mode.region.overflow) ||
      mode.searchConflict !== (mode.visible.G6 ? "replace-region-preserve-state" : "search-disabled")) fail();
  } else if (mode.searchConflict !== "none") fail();
  return mode;
}
/** Shell navigation is within the current product. External account/legal destinations are separate. */
export function safeShellHref(href: string): string {
  return productLocalPath(href).href;
}
export function validateShellDestinations(destinations: readonly ShellDestination[], plane: Plane, routePolicy: ProductRoutePolicy = []): void {
  const ids = new Set<string>();
  for (const item of destinations) {
    if (!item.id || ids.has(item.id) || item.plane !== plane || !item.label?.trim()) throw new Error("Invalid shell catalog");
    ids.add(item.id);
    const path = productLocalPath(item.href).pathname;
    if (!isProductPlanePath(plane, item.href, routePolicy)) throw new Error("Shell destination plane mismatch");
    if (path === "/api" || path.startsWith("/api/") || /\/(?:auth|gate|landing|access|callback)(?:\/|$)/.test(path)) throw new Error("Authentication belongs to gate or account actions");
  }
}
export const STANDARD_HEADER_MODE: HeaderMode = Object.freeze({ id: "standard", visible: Object.freeze({ G4: true, G5: true, G6: true, G7: true }), region: null, searchConflict: "none", buttons: Object.freeze([]) });

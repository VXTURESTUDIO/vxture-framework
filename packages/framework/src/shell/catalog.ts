import { isProductPlanePath, productLocalPath, type Plane } from "../contracts/index.js";

export type ProductPageKind = "home" | "overview" | "collection" | "detail" | "edit" | "workspace" | "execution" | "monitor" | "result";
export type ProductShellRecipe = "home" | "workspace" | "page" | "full" | "focus";
export interface ProductPageDefinition {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly description: string;
  readonly href: string;
  readonly kind: ProductPageKind;
  readonly shell: ProductShellRecipe;
  readonly parentId?: string;
  readonly navigation?: boolean;
  readonly aliases?: readonly string[];
  readonly permissions?: readonly string[];
}
export interface ProductModuleDefinition {
  readonly id: string;
  readonly label: string;
  readonly pages: readonly ProductPageDefinition[];
  readonly enabled?: boolean;
  readonly permissions?: readonly string[];
}
export interface ProductCatalogDefinition {
  readonly plane: Plane;
  readonly homePageId: string;
  readonly modules: readonly ProductModuleDefinition[];
}
export interface ProductCatalogContext {
  /** Display visibility only. Every API and page data adapter still authorizes server-side. */
  readonly permissions: readonly string[];
  readonly disabledModules?: readonly string[];
}
export interface ProductCatalogPage extends ProductPageDefinition {
  readonly plane: Plane;
  readonly moduleId: string;
  readonly aliases: readonly string[];
  readonly permissions: readonly string[];
}
export interface ProductCatalogGroup {
  readonly id: string;
  readonly label: string;
  readonly pages: readonly ProductCatalogPage[];
}
const kinds = ["home", "overview", "collection", "detail", "edit", "workspace", "execution", "monitor", "result"];
const shells = ["home", "workspace", "page", "full", "focus"];
function fail(): never { throw new Error("Invalid product page catalog"); }
const id = (v: unknown): v is string => typeof v === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(v);
const text = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= 512 && !/[\u0000-\u001f\u007f]/.test(v);
function permissions(values: readonly string[] = []) {
  if (!Array.isArray(values) || values.length > 128 || values.some(v => typeof v !== "string" || !/^[a-z][a-z0-9._:-]{0,127}$/.test(v)) || new Set(values).size !== values.length) fail();
  return Object.freeze([...values]);
}
function route(plane: Plane, href: string) {
  const path = productLocalPath(href);
  if (path.href !== path.pathname || path.href !== href || !isProductPlanePath(plane, href) || /\/(?:auth|gate|landing|access|callback)(?:\/|$)/.test(path.pathname) || path.pathname === "/api" || path.pathname.startsWith("/api/")) fail();
  return path.href;
}

/** Product-owned declarations, framework-owned relationships. No identity, credentials or authority. */
export function createProductCatalog(input: ProductCatalogDefinition) {
  if (!input || !["customer", "workforce"].includes(input.plane) || !id(input.homePageId) || !Array.isArray(input.modules) || !input.modules.length || input.modules.length > 128) fail();
  const plane = input.plane, moduleIds = new Set<string>(), pageIds = new Set<string>(), paths = new Set<string>();
  const modules = input.modules.map((module: ProductModuleDefinition) => {
    if (!module || !id(module.id) || moduleIds.has(module.id) || !text(module.label) || module.enabled !== undefined && typeof module.enabled !== "boolean" || !Array.isArray(module.pages) || !module.pages.length || module.pages.length > 256) fail();
    moduleIds.add(module.id);
    const modulePermissions = permissions(module.permissions);
    const pages = module.pages.map((page: ProductPageDefinition) => {
      if (!page || !id(page.id) || pageIds.has(page.id) || !text(page.label) || !id(page.icon) || !text(page.description) || !kinds.includes(page.kind) || !shells.includes(page.shell) || page.navigation !== undefined && typeof page.navigation !== "boolean" || page.parentId !== undefined && !id(page.parentId) || page.aliases !== undefined && (!Array.isArray(page.aliases) || page.aliases.length > 16)) fail();
      if (page.kind === "home" ? page.shell !== "home" || page.parentId !== undefined : page.shell === "home") fail();
      if (["detail", "edit"].includes(page.kind) && !page.parentId || page.parentId && page.navigation !== false) fail();
      pageIds.add(page.id);
      const href = route(plane, page.href), aliases = (page.aliases ?? []).map((value: string) => route(plane, value));
      for (const path of [href, ...aliases]) { if (paths.has(path)) fail(); paths.add(path); }
      return Object.freeze({ id: page.id, label: page.label, icon: page.icon, description: page.description, href, kind: page.kind, shell: page.shell,
        ...(page.parentId ? { parentId: page.parentId } : {}), navigation: page.navigation !== false,
        aliases: Object.freeze(aliases), permissions: permissions(page.permissions), plane, moduleId: module.id });
    });
    return Object.freeze({ id: module.id, label: module.label, enabled: module.enabled !== false, permissions: modulePermissions, pages: Object.freeze(pages) });
  });
  const pages = modules.flatMap(module => module.pages), byId = new Map(pages.map(page => [page.id, page]));
  const home = byId.get(input.homePageId);
  if (!home || !home.navigation || pages.filter(page => page.kind === "home").length > 1 || home.parentId) fail();
  for (const page of pages) {
    const seen = new Set([page.id]);
    let child: ProductCatalogPage = page;
    while (child.parentId) {
      const parent = byId.get(child.parentId);
      if (!parent || parent.moduleId !== page.moduleId || seen.has(parent.id)) fail();
      seen.add(parent.id); child = parent;
    }
  }
  const frozenPages: readonly ProductCatalogPage[] = Object.freeze(pages);
  return Object.freeze({
    plane, homePageId: home.id, modules: Object.freeze(modules), pages: frozenPages,
    /** Scope-aware display projection. A hidden or disabled route is not returned by resolve. */
    project(context: ProductCatalogContext) {
      const grants = new Set(permissions(context.permissions));
      const disabled = context.disabledModules ?? [];
      if (!Array.isArray(disabled) || disabled.some(value => !moduleIds.has(value)) || new Set(disabled).size !== disabled.length) fail();
      const allowed = (required: readonly string[]) => required.every(value => grants.has(value));
      const visibleIds = new Set<string>();
      for (const module of modules) if (module.enabled && !disabled.includes(module.id) && allowed(module.permissions)) {
        const visible = (page: ProductCatalogPage): boolean => allowed(page.permissions) && (!page.parentId || visible(byId.get(page.parentId)!));
        for (const page of module.pages) if (visible(page)) visibleIds.add(page.id);
      }
      const visiblePages = Object.freeze(frozenPages.filter(page => visibleIds.has(page.id)));
      const navigation = Object.freeze(visiblePages.filter(page => page.navigation));
      const groups: readonly ProductCatalogGroup[] = Object.freeze(modules.map(module => Object.freeze({ id: module.id, label: module.label, pages: Object.freeze(navigation.filter(page => page.moduleId === module.id)) })).filter(group => group.pages.length));
      const resolve = (raw: string): ProductCatalogPage | null => {
        try {
          const path = productLocalPath(raw).pathname;
          if (!isProductPlanePath(plane, path)) return null;
          return visiblePages.find(page => page.href === path || page.aliases.includes(path)) ?? null;
        } catch { return null; }
      };
      return Object.freeze({ plane, home: visiblePages.find(page => page.id === home.id) ?? null, pages: visiblePages, navigation, groups, resolve,
        active(raw: string): ProductCatalogPage | null {
          let page = resolve(raw);
          while (page && !page.navigation) page = page.parentId ? byId.get(page.parentId) ?? null : null;
          return page;
        },
        ancestors(raw: string): readonly ProductCatalogPage[] {
          const chain: ProductCatalogPage[] = []; let page = resolve(raw);
          while (page) { chain.unshift(page); page = page.parentId ? byId.get(page.parentId) ?? null : null; }
          return Object.freeze(chain);
        },
      });
    },
  });
}

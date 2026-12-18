import type { IconName } from "@vxture/design-system";
import type { Plane } from "@vxturestudio/app-framework/contracts";
import { createProductCatalog, type ProductPageDefinition, type ProductModuleDefinition, type ProductCatalogPage } from "@vxturestudio/app-framework/shell";

export type Entry = { id: string; label: string; icon: IconName; description: string };
const customerDefinitions: Entry[] = [
  { id: "overview", label: "\u5de5\u4f5c\u53f0", icon: "home", description: "\u5e38\u7528\u5165\u53e3\u4e0e\u5f53\u524d\u5de5\u4f5c\u6982\u89c8" },
  { id: "work", label: "\u4e1a\u52a1\u7a7a\u95f4", icon: "workspace", description: "\u4ea7\u54c1\u4e1a\u52a1\u6a21\u5757\u7684\u7edf\u4e00\u5165\u53e3" },
  { id: "activity", label: "\u6700\u8fd1\u6d3b\u52a8", icon: "list", description: "\u4efb\u52a1\u3001\u64cd\u4f5c\u4e0e\u7ed3\u679c\u7684\u5165\u53e3" },
  { id: "settings", label: "\u7a7a\u95f4\u8bbe\u7f6e", icon: "settings", description: "\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u7684\u4ea7\u54c1\u8bbe\u7f6e" },
];
const operationsDefinitions: Entry[] = [
  { id: "overview", label: "\u8fd0\u8425\u6982\u89c8", icon: "home", description: "\u4ea7\u54c1\u81ea\u8eab\u7684\u8fd0\u8425\u5de5\u4f5c\u6982\u89c8" },
  { id: "capabilities", label: "\u4ea7\u54c1\u80fd\u529b", icon: "squares-four", description: "\u4ea7\u54c1\u63d0\u4f9b\u7684\u80fd\u529b\u4e0e\u6a21\u5757" },
  { id: "content", label: "\u4ea7\u54c1\u5185\u5bb9", icon: "list", description: "\u4ea7\u54c1\u5185\u5bb9\u7684\u7ef4\u62a4\u5165\u53e3" },
  { id: "permissions", label: "\u8fd0\u8425\u6743\u9650", icon: "shield-check", description: "\u672c\u5730\u4e1a\u52a1\u89d2\u8272\u3001\u52a8\u4f5c\u6743\u9650\u4e0e\u8d44\u6e90\u8303\u56f4" },
  { id: "config-general", label: "\u57fa\u7840\u8bbe\u7f6e", icon: "settings", description: "\u4ea7\u54c1\u5c55\u793a\u3001\u754c\u9762\u8bed\u8a00\u4e0e\u9ed8\u8ba4\u884c\u4e3a" },
  { id: "config-capabilities", label: "\u80fd\u529b\u8bbe\u7f6e", icon: "squares-four", description: "\u4ea7\u54c1\u4e1a\u52a1\u80fd\u529b\u4e0e\u670d\u52a1\u7ed1\u5b9a\u914d\u7f6e" },
  { id: "config-runtime", label: "\u8fd0\u884c\u7b56\u7565", icon: "list-checks", description: "\u8bf7\u6c42\u65f6\u9650\u3001\u4e8b\u4ef6\u6062\u590d\u4e0e\u89c2\u6d4b\u7b56\u7565" },
  { id: "config-versions", label: "\u7248\u672c\u8bb0\u5f55", icon: "clipboard", description: "\u914d\u7f6e\u53d1\u5e03\u3001\u5dee\u5f02\u4e0e\u5386\u53f2\u6062\u590d" },
  { id: "runtime", label: "\u8fd0\u884c\u72b6\u6001", icon: "workspace", description: "\u4ea7\u54c1\u6267\u884c\u4e0e\u8fd0\u884c\u5065\u5eb7" },
  { id: "audit", label: "\u64cd\u4f5c\u5ba1\u8ba1", icon: "shield-check", description: "\u4ea7\u54c1\u64cd\u4f5c\u7684\u5ba1\u8ba1\u5165\u53e3" },
  { id: "integration", label: "\u5e73\u53f0\u63a5\u5165", icon: "plugs-connected", description: "\u5e73\u53f0\u8fde\u63a5\u4e0e\u63a5\u5165\u72b6\u6001" },
];
export const layouts: Entry[] = [
  { id: "list", label: "\u5217\u8868\u5e03\u5c40", icon: "list", description: "\u6807\u9898\u3001\u7b5b\u9009\u3001\u8868\u683c\u4e0e\u5206\u9875\u7684\u533a\u57df\u5173\u7cfb" },
  { id: "detail", label: "\u8be6\u60c5\u5e03\u5c40", icon: "workspace", description: "\u4e3b\u8981\u4fe1\u606f\u4e0e\u5173\u8054\u4fe1\u606f\u7684\u533a\u57df\u5173\u7cfb" },
  { id: "edit", label: "\u7f16\u8f91\u5e03\u5c40", icon: "settings", description: "\u8868\u5355\u5206\u7ec4\u4e0e\u64cd\u4f5c\u533a\u7684\u533a\u57df\u5173\u7cfb" },
];
export function framePrefix(plane: Plane): string { return plane === "customer" ? "/frame" : "/operations/frame"; }
const auxiliary: readonly Entry[] = [
  { id: "verification", label: "\u63a5\u5165\u9a8c\u8bc1", icon: "terminal", description: "\u6309\u8ba1\u91cf\u3001\u989d\u5ea6\u3001\u8d44\u6e90\u3001\u6a21\u578b\u4e0e\u5de5\u5177\u5b8c\u6210\u771f\u5b9e\u9a8c\u8bc1" },
  { id: "help", label: "\u5e2e\u52a9\u4e2d\u5fc3", icon: "help", description: "\u4ea7\u54c1\u5e2e\u52a9\u4e0e\u4f7f\u7528\u652f\u6301" },
];
const page = (plane: Plane, entry: Entry, definition: Partial<ProductPageDefinition> = {}): ProductPageDefinition => ({ ...entry, href: framePrefix(plane) + "/" + entry.id, kind: "overview", shell: "workspace", ...definition });
function definitions(plane: Plane): readonly ProductModuleDefinition[] {
  const entries = plane === "customer" ? customerDefinitions : operationsDefinitions;
  const get = (id: string) => entries.find(entry => entry.id === id)!;
  const group = (id: string, label: string, ids: readonly string[], kinds: Partial<Record<string, ProductPageDefinition["kind"]>> = {}): ProductModuleDefinition => ({ id, label, pages: ids.map(id => page(plane, get(id), { kind: kinds[id] ?? "overview", ...(id === "config-general" ? { aliases: [framePrefix(plane) + "/configuration"] } : {}) })) });
  const support = { id: "support", label: "\u4f7f\u7528\u652f\u6301", pages: [page(plane, auxiliary.find(entry => entry.id === "help")!, { navigation: false, kind: "result" }), page(plane, { id: "shell-lab", label: "\u5916\u58f3\u4ea4\u4e92", icon: "workspace", description: "\u6062\u590d\u3001\u9762\u677f\u4e0e\u533a\u57df\u5360\u4f4d" }, { navigation: false, kind: "workspace" }), page(plane, { id: "focus", label: "\u4e13\u6ce8\u5916\u58f3", icon: "workspace", description: "\u4fdd\u7559\u54c1\u724c\u4e0e\u8d26\u53f7\u7684\u4e13\u6ce8\u4efb\u52a1" }, { navigation: false, kind: "workspace", shell: "focus" }),
    ...([['shell-page','\u65e0\u5bfc\u9650\u5bbd','page'],['shell-full','\u65e0\u5bfc\u5168\u5bbd','full']] as const).map(([id,label,shell])=>page(plane,{id,label,icon:'workspace',description:'\u53ef\u9009\u5e94\u7528\u5916\u58f3\u914d\u65b9'},{navigation:false,kind:'workspace',shell})),
  ] };
  if (plane === "customer") return [
    { id: "workspace", label: "\u5de5\u4f5c\u7a7a\u95f4", pages: [page(plane, get("overview"), { kind: "home", shell: "home" }), page(plane, get("work"), { kind: "collection", aliases:[framePrefix(plane)+'/list'] }),
      ...([['detail','\u5de5\u4f5c\u8be6\u60c5','detail'],['edit','\u7f16\u8f91\u5de5\u4f5c','edit'],['execution','\u6267\u884c\u5de5\u4f5c','execution'],['result','\u6267\u884c\u7ed3\u679c','result']] as const).map(([view,label,kind])=>page(plane,{id:'work-'+view,label,icon:'clipboard',description:'\u540c\u4e00\u5de5\u4f5c\u5bf9\u8c61\u7684\u5b8c\u6574\u94fe\u8def'},{href:framePrefix(plane)+'/work/'+view,parentId:'work',navigation:false,kind,...(view==='detail'||view==='edit'?{aliases:[framePrefix(plane)+'/'+view]}:{})})),
    ] },
    group("activity", "\u5de5\u4f5c\u8bb0\u5f55", ["activity"], { activity: "monitor" }),
    { id: "space-management", label: "\u7a7a\u95f4\u7ba1\u7406", pages: [page(plane, get("settings"), { kind: "workspace", permissions: ["workspace.settings.read"] }),page(plane,{id:"settings-roles",label:"\u7a7a\u95f4\u6743\u9650",icon:"shield-check",description:"\u5f53\u524d\u7a7a\u95f4\u4e1a\u52a1\u89d2\u8272\u4e0e\u64cd\u4f5c\u6743\u9650"},{kind:"collection",permissions:["workspace.roles.read"]}),page(plane,{id:"settings-versions",label:"\u7248\u672c\u8bb0\u5f55",icon:"clipboard",description:"\u7a7a\u95f4\u914d\u7f6e\u7684\u53d1\u5e03\u4e0e\u6062\u590d\u8bb0\u5f55"},{href:"/frame/settings/versions",parentId:"settings",navigation:false,kind:"monitor"}),page(plane,{id:"settings-audit",label:"\u53d8\u66f4\u8bb0\u5f55",icon:"clipboard",description:"\u5f53\u524d\u7a7a\u95f4\u914d\u7f6e\u4e0e\u89d2\u8272\u53d8\u66f4"},{href:"/frame/settings/audit",parentId:"settings",navigation:false,kind:"monitor"})] },
    {id:"assistant",label:"\u667a\u80fd\u52a9\u624b",pages:[page(plane,{id:"assistant",label:"\u667a\u80fd\u52a9\u624b",icon:"sparkles",description:"\u5f53\u524d\u8303\u56f4\u7684\u72ec\u7acb\u5bf9\u8bdd"},{kind:"workspace",shell:"focus"})]},
    support,
  ];
  return [
    group("overview", "\u8fd0\u8425\u603b\u89c8", ["overview"]),
    group("management", "\u4ea7\u54c1\u7ba1\u7406", ["capabilities", "content", "permissions"], { capabilities: "collection", content: "collection", permissions: "collection" }),
    group("configuration", "\u4ea7\u54c1\u914d\u7f6e", ["config-general", "config-capabilities", "config-runtime", "config-versions"], { "config-general": "workspace", "config-capabilities": "workspace", "config-runtime": "workspace", "config-versions": "monitor" }),
    { id: "assurance", label: "\u8fd0\u884c\u4fdd\u969c", pages: [
      ...group("assurance-pages", "Runtime", ["runtime", "audit", "integration"], { runtime: "monitor", audit: "monitor" }).pages,
      page(plane, auxiliary.find(entry => entry.id === "verification")!, { href: framePrefix(plane) + "/integration/verification", parentId: "integration", navigation: false, kind: "execution" }),
    ] },
    {id:"assistant",label:"\u667a\u80fd\u52a9\u624b",pages:[page(plane,{id:"assistant",label:"\u667a\u80fd\u52a9\u624b",icon:"sparkles",description:"\u5f53\u524d\u8303\u56f4\u7684\u72ec\u7acb\u5bf9\u8bdd"},{kind:"workspace",shell:"focus"})]},
    support,
  ];
}
export const frameCatalogs = {
  customer: createProductCatalog({ plane: "customer", homePageId: "overview", modules: definitions("customer") }),
  workforce: createProductCatalog({ plane: "workforce", homePageId: "overview", modules: definitions("workforce") }),
};
/** Explicit sample grants affect display only; there is no platform or business authority. */
export function frameProjection(plane: Plane, context = { permissions: ["workspace.settings.read","workspace.roles.read"] as readonly string[] }) { return frameCatalogs[plane].project(context); }
export function frameEntries(plane: Plane): readonly Entry[] { return frameProjection(plane).navigation as readonly (ProductPageDefinition & { icon: IconName })[]; }
export const customer = frameEntries("customer"), operations = frameEntries("workforce");
export function frameNavigationGroups(plane: Plane): readonly { readonly id: string; readonly title: string; readonly entries: readonly (ProductCatalogPage & { icon: IconName })[] }[] {
  return frameProjection(plane).groups.map(group => ({ id: group.id, title: group.label, entries: group.pages as readonly (ProductCatalogPage & { icon: IconName })[] }));
}
export function framePage(plane: Plane, href: string) { return frameProjection(plane).resolve(href); }

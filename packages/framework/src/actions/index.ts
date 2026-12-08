/**
 * Common action vocabulary; no callbacks, permissions or platform requests.
 * @package @vxturestudio/app-framework
 * @layer Presentation
 * @category actions
 * @author AI-Generated
 * @date 2026-12-08
 */
const definitions = {
  viewDetails: { group: "access", icon: "eye", labels: { en: "View details", "zh-CN": "\u67e5\u770b\u8be6\u60c5" } },
  openNewTab: { group: "access", icon: "external-link", labels: { en: "Open in new tab", "zh-CN": "\u5728\u65b0\u7a97\u53e3\u6253\u5f00" } },
  edit: { group: "modify", icon: "edit", labels: { en: "Edit", "zh-CN": "\u7f16\u8f91" } },
  rename: { group: "modify", icon: "text-t", labels: { en: "Rename", "zh-CN": "\u91cd\u547d\u540d" } },
  copy: { group: "share", icon: "copy", labels: { en: "Copy", "zh-CN": "\u590d\u5236" } },
  duplicate: { group: "share", icon: "copy", labels: { en: "Create a copy", "zh-CN": "\u521b\u5efa\u526f\u672c" } },
  copyLink: { group: "share", icon: "link", labels: { en: "Copy link", "zh-CN": "\u590d\u5236\u94fe\u63a5" } },
  share: { group: "share", icon: "share", labels: { en: "Share", "zh-CN": "\u5171\u4eab" } },
  download: { group: "share", icon: "download", labels: { en: "Download", "zh-CN": "\u4e0b\u8f7d" } },
  moveUp: { group: "order", icon: "arrow-up", labels: { en: "Move up", "zh-CN": "\u4e0a\u79fb" } },
  moveDown: { group: "order", icon: "arrow-down", labels: { en: "Move down", "zh-CN": "\u4e0b\u79fb" } },
  moveToTop: { group: "order", icon: "arrow-line-up", labels: { en: "Move to top", "zh-CN": "\u79fb\u81f3\u9876\u90e8" } },
  moveToBottom: { group: "order", icon: "arrow-line-down", labels: { en: "Move to bottom", "zh-CN": "\u79fb\u81f3\u5e95\u90e8" } },
  pin: { group: "pin", icon: "push-pin", labels: { en: "Pin to top", "zh-CN": "\u7f6e\u9876" } },
  unpin: { group: "pin", icon: "push-pin-slash", labels: { en: "Unpin", "zh-CN": "\u53d6\u6d88\u7f6e\u9876" } },
  archive: { group: "lifecycle", icon: "archive", labels: { en: "Archive", "zh-CN": "\u5f52\u6863" } },
  unarchive: { group: "lifecycle", icon: "undo", labels: { en: "Unarchive", "zh-CN": "\u53d6\u6d88\u5f52\u6863" } },
  delete: { group: "danger", icon: "trash", labels: { en: "Delete", "zh-CN": "\u5220\u9664" } }
} as const;
export type CommonActionId = keyof typeof definitions;
export const COMMON_ACTION_GROUP_ORDER = Object.freeze(['access','modify','share','order','pin','lifecycle','danger'] as const);
export type CommonActionGroup = typeof COMMON_ACTION_GROUP_ORDER[number];
export type ActionLocale = 'en' | 'zh-CN';
export const COMMON_ACTIONS = Object.freeze(Object.fromEntries(Object.entries(definitions).map(([id, value]) => [id, Object.freeze({...value, labels: Object.freeze({...value.labels})})]))) as Readonly<typeof definitions>;
export interface CommonActionRequest { readonly action: CommonActionId; readonly key?: string; readonly label?: string; readonly disabled?: boolean; }
export interface CommonActionOptions { readonly locale?: ActionLocale; readonly order?: 'standard' | 'provided'; readonly groupOrder?: readonly CommonActionGroup[]; }
export interface ResolvedCommonAction { readonly id: string; readonly action: CommonActionId; readonly label: string; readonly icon: typeof definitions[CommonActionId]['icon']; readonly group: CommonActionGroup; readonly disabled?: boolean; }
/** Only requested actions are returned. Visibility and permission are always host decisions. */
export function resolveCommonActions(requests: readonly CommonActionRequest[], options: CommonActionOptions = {}): readonly ResolvedCommonAction[] {
  const { locale = 'en', order = 'standard', groupOrder = COMMON_ACTION_GROUP_ORDER } = options;
  if (!['en','zh-CN'].includes(locale) || !['standard','provided'].includes(order)) throw new Error('Invalid action options');
  if (new Set(groupOrder).size !== groupOrder.length || groupOrder.some(group => !COMMON_ACTION_GROUP_ORDER.includes(group))) throw new Error('Invalid action group order');
  const keys = new Set<string>();
  const resolved = requests.map(request => {
    if (!Object.hasOwn(COMMON_ACTIONS, request.action)) throw new Error('Unknown common action');
    const definition = COMMON_ACTIONS[request.action];
    const id = request.key ?? request.action;
    if (!/^[a-zA-Z][a-zA-Z0-9-]{0,63}$/.test(id) || keys.has(id)) throw new Error('Invalid or duplicate action key');
    keys.add(id);
    const label = request.label ?? definition.labels[locale];
    if (!label.trim()) throw new Error('Empty action label');
    if (!groupOrder.includes(definition.group)) throw new Error('Configured action group missing from order');
    return Object.freeze({id, action: request.action, label, icon: definition.icon, group: definition.group, ...(request.disabled !== undefined ? {disabled:request.disabled} : {})});
  });
  if (order === 'standard') {
    const ids = Object.keys(COMMON_ACTIONS);
    resolved.sort((a,b) => groupOrder.indexOf(a.group) - groupOrder.indexOf(b.group) || ids.indexOf(a.action) - ids.indexOf(b.action));
  }
  return Object.freeze(resolved);
}

const groupLabels = {
  access: { en: "Access", "zh-CN": "\u8bbf\u95ee" },
  modify: { en: "Modify", "zh-CN": "\u4fee\u6539" },
  share: { en: "Copy and share", "zh-CN": "\u590d\u5236\u4e0e\u5171\u4eab" },
  order: { en: "Ordering", "zh-CN": "\u6392\u5e8f" },
  pin: { en: "Pinning", "zh-CN": "\u56fa\u5b9a" },
  lifecycle: { en: "Lifecycle", "zh-CN": "\u751f\u547d\u5468\u671f" },
  danger: { en: "Destructive", "zh-CN": "\u5371\u9669\u64cd\u4f5c" }
} as const;
/** Optional presentation labels; the default menu still shows separators without headings. */
export function getCommonActionGroupLabels(locale: ActionLocale = 'en'): Readonly<Record<CommonActionGroup,string>> {
  if (!['en','zh-CN'].includes(locale)) throw new Error('Invalid action locale');
  return Object.freeze(Object.fromEntries(COMMON_ACTION_GROUP_ORDER.map(group => [group, groupLabels[group][locale]]))) as Readonly<Record<CommonActionGroup,string>>;
}

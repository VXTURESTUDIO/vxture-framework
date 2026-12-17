"use client";
/**
 * Bind the common vocabulary to DS without granting permission or executing actions.
 * @package @vxturestudio/app-framework
 * @layer Presentation
 * @category actions
 * @author AI-Generated
 * @date 2026-12-08
 */
import type { ActionMenuItem } from '@vxture/design-system';
import { resolveCommonActions } from './index.js';
import type { CommonActionRequest, CommonActionOptions, CommonActionId } from './index.js';
type WithoutPresentation<T> = T extends unknown ? Omit<T, 'id' | 'label' | 'icon' | 'group' | 'disabled'> : never;
type DeleteBinding = CommonActionRequest & { readonly action: 'delete' } & WithoutPresentation<Extract<ActionMenuItem, {danger:true}>>;
type RegularBinding = CommonActionRequest & { readonly action: Exclude<CommonActionId,'delete'> } & WithoutPresentation<ActionMenuItem>;
export type CommonActionMenuBinding = DeleteBinding | RegularBinding;
/** Delete keeps the DS confirmation contract; the vocabulary never invents a confirmation. */
export function createCommonActionMenuItems(bindings: readonly CommonActionMenuBinding[], options?: CommonActionOptions): readonly ActionMenuItem[] {
  const resolved = resolveCommonActions(bindings, options);
  const byKey = new Map(bindings.map(binding => [binding.key ?? binding.action, binding]));
  return Object.freeze(resolved.map(item => {
    const binding = byKey.get(item.id)!;
    if (binding.action === 'delete' && (binding.danger !== true || !(binding.confirm || binding.confirmExempt?.trim()))) throw new Error('Delete requires explicit confirmation or a justified exemption');
    if (binding.action === 'openNewTab' && !('href' in binding && binding.href)) throw new Error('Open in new tab requires an explicit destination');
    const { action: _action, key: _key, label: _label, disabled: _disabled, ...behavior } = binding;
    const icon: NonNullable<ActionMenuItem['icon']> = item.icon;
    return Object.freeze({...behavior, ...(binding.action === 'openNewTab' ? {target:'_blank' as const} : {}), ...item, icon}) as ActionMenuItem;
  }));
}

# Product framework - boundary and controlled gate foundation

Private, local-only package at 0.0.0. It is not approved for registry publication or production adoption.

```ts
import { parseSessionSnapshot } from '@vxturestudio/app-framework/contracts';
import { createScopeCoordinator } from '@vxturestudio/app-framework/client';
import { FrameworkProvider, useFrameworkSnapshot } from '@vxturestudio/app-framework/react';
```

The root, contracts and gates entries are pure ESM with no React, Node or DS dependency at runtime. React19 is an optional peer needed by /react and /gates/react; only /gates/react needs the optional DS17 peer. Next App Router consumers use moduleResolution: bundler. Client entry points retain their use-client directives. Header and network adapters are not implemented.

Snapshots are strict version1 presentation DTOs. Parse failures do not echo input. Customer/workforce are distinct branches; unknown resource values stay null. These DTOs and opaque scope keys never grant API authority. The host supplies controlled state, owns authorization and decides when to enter/clear/dispose a scope coordinator. A lease is valid only in its creating coordinator and generation; late responses must be discarded. No write is replayed automatically.

See the workspace PF01 implementation guide for real tarball, browser, SSR, RSC and Next consumer checks.

PF02 exports GateCard, GatePage and GateRecovery from /gates/react. Import /styles/gates.css alongside the published DS styles and Tailwind source scanning. One card serves standalone, landing and recovery modes. Product configuration supplies branding, locale, verified presentation identity, copy, action labels, same-origin host routes and recheck callbacks. The gates entry resolves 18 customer states and a separate staff subset; rendering never grants API access. Default routes are host conventions, not newly invented platform endpoints. Member presets expose no billing action. All recovery destinations open a new tab, keeping the mounted draft intact; Escape cannot dismiss a blocking recovery gate. Native dialog handles top-layer focus and inert content, while DS provides buttons, avatar, locale control, brand and legal footer.

The validated Next15 fixture pins react-resizable-panels 4.12.3, matching vxtpl. Newer 4.27.0 imports React Activity, absent from Next15.5.29's bundled React canary despite React19.2.7 being installed. This is a host compatibility constraint, not permission to remove DS or skip its build. DS package read credentials are independently required for clean CI; never place them in source or package payloads.
# PF07 commands

`/mutations` exports browser-safe staff command, precondition, receipt and ordered
event parsers. `/client` exports `createStaffMutationClient`. Bind it to the
verified workforce session's scope key. It never retries a write or derives
authority from a receipt/event. Products supply stable intent keys and explicitly
resolve conflicts/unknown outcomes. No new visual component is introduced.

See `docs/40-implementation/90-pf07-writes-events.md` in the repository.


### Common actions

`@vxturestudio/app-framework/actions` exposes the immutable action vocabulary and `resolveCommonActions`. It has no React/DS dependency and never grants permission or executes actions. Only actions explicitly supplied by the product are returned. Use `locale: "zh-CN"` for Chinese defaults, a binding `label` to override text, `groupOrder` to override standard groups, or `order: "provided"` to preserve host order.

```tsx
import { ActionMenu } from '@vxture/design-system';
import { createCommonActionMenuItems } from '@vxturestudio/app-framework/actions/react';
const items = createCommonActionMenuItems([
  { action: 'edit', onSelect: () => openEditor() },
  { action: 'openNewTab', href: '/details' },
  { action: 'delete', danger: true, confirm: {
    verb: 'Delete', target: 'Selected item', consequence: 'This cannot be undone.',
    onConfirm: () => deleteItem(),
  } },
]);
<ActionMenu items={items} />;
```

The product implements the callbacks and destinations and performs server authorization. The adapter never supplies a shared platform route or product credential. `delete` requires the DS confirmation/exemption contract; the preset cannot bypass it. `pin` means persistent pinning; `moveToTop` changes ordering. `copy` copies content; `duplicate` creates an independent copy.

Use `getCommonActionGroupLabels(locale)` from `/actions` only when headings are needed, then pass the result to `ActionMenu.groupLabels`. Default menus omit group headings while retaining separators.


## Product tenant panel

Use `useProductTenantPanel` from `/shell/react` in the shared customer shell,
then pass its result as `scope.tenantPanel`. This is the product recipe. The
Framework assembles the DS resource panel with AI credits, storage, app center,
tenant information and an inline tenant/workspace selector. The product
supplies its approved destinations and authorized resource reader. Use
`productTenantQuotas` with the bound C2 `quota_pools`. Missing readings have
an explicit unavailable state. The product recipe has no billing section.

Mount `GET /api/tenant-context/options` and `POST /auth/switch-tenant` on the
registered customer app. The former reads Accounts membership choices using
the current RP session. The latter rechecks the selected membership, performs
top-level Accounts authorization, and replaces the local session only when the
same subject and central session return the exact selected scope. Give the
hook the current customer scope key so old results cannot follow a switch.

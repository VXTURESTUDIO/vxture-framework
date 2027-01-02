# Product framework - boundary and controlled gate foundation

Private, local-only package at 0.0.0. It is not approved for registry publication or production adoption.

```ts
import { parseSessionSnapshot } from '@vxturestudio/app-framework/contracts';
import { createScopeCoordinator } from '@vxturestudio/app-framework/client';
import { FrameworkProvider, useFrameworkSnapshot } from '@vxturestudio/app-framework/react';
```

The root, contracts and gates entries are pure ESM with no React, Node or DS dependency at runtime. React19 is an optional peer needed by /react and /gates/react; only /gates/react needs the optional DS17 peer. Next App Router consumers use moduleResolution: bundler. Client entry points retain their use-client directives. Header and network adapters are not implemented.

Snapshots are strict version1 presentation DTOs. Parse failures do not echo input. Customer/workforce are distinct branches; unknown resource values stay null. These DTOs and opaque scope keys never grant API authority. The host supplies controlled state, owns authorization and decides when to enter/clear/dispose a scope coordinator. A lease is valid only in its creating coordinator and generation; late responses must be discarded. No write is replayed automatically.

Initialize the /client session client with `initialSnapshot` when your server
already projected the current session. Use `client.current()` to render the
first view, then `client.read()` to refresh through the existing session route.
Subscribe on client mount to begin listening for revocation while the refresh
is in flight. A failed read can leave that display seed available, while a
successful anonymous response, revocation or reset clears the authenticated
display. The host still resolves each access decision on the server.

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


## Standard product Header panels

Mount `ProductShellConfigurationProvider` at the product host and use
`ProductShellPage` for every application route. The host binds verified session
data, destinations and actions. The page selects a layout and a declared
Header mode. FW composes the panels with DS controls.

- Customer `scope.tenantPanel` is required. The verified workspace snapshot
  supplies the organization and workspace names. The panel uses the DS tenant
  logo fallback when the host has no authorized `scope.logoSrc`. It includes AI
  credits, storage, app center, tenant information and the DS adjacent scope
  picker. Tenant and account action rows use DS sizing. Bind tenant switching
  for every supported customer session source through `/api/tenant-context/options`
  and `/auth/switch-tenant`, with current membership checked again at selection.
  Read shared AI credits and storage from the authorized Platform
  `GET /platform/workspace-resources` endpoint using the active user's
  workspace ticket. The product server validates the response with
  `parseWorkspaceResourceQuotas` from `@vxturestudio/app-framework-server/platform`.
  Bind those quotas and the authorized C2 tier through `useProductTenantPanel`.
  Missing resource readings are shown as unavailable. FW displays one of `FREE`, `STRT`, `PRO`,
  `BIZ` or `ENT` next to the product identity for a signed-in customer with a
  confirmed tier.
- Workforce `scope` binds `permissionsHref` and `integrationHref` to authorized
  staff routes. The workforce panel has its own fixed composition.
- `account` supplies `centerHref`, optional identity details and badge data, and
  session actions. FW renders the account center, a five-position badge region,
  the personal preferences and session actions. The account name comes from
  the verified session snapshot. Standard platform links for App Center, Tenant
  Information and Account Center use the DS external-link icon and open a new
  tab when the product binds an absolute HTTPS destination.
- Launcher shortcuts and groups reference destination IDs in the authorized catalog.
  Set `launcherShortcuts` for the ordered horizontal first row. When omitted,
  FW shows the first ungrouped destination there. Set `newTab: true` on a
  shortcut or group item for an independent page. FW binds the same-plane
  catalog URL to a native link and resolves labels and active state. Each
  destination can be assigned only once.

Pass `headerContext={{ details: [projectName] }}` to a customer subpage to
show its active catalog section and optional labels in the Header. Set
`activePath` to the owning catalog destination on detail pages. A page may
supply `sectionLabel` for explicitly named workspaces. FW shows the context
beside the brand at 768 px and above. Narrower screens use one Header row
with the Launcher as the section switcher. In the wide Header, closing
the search overlay restores the context labels.
Home, operations and routes using an explicit Header region retain their
configured Header.

Use root-level `customPanels.scope` or `customPanels.account` with a nonblank
`reason` and explicitly supplied `configuration` for a deliberate panel
exception. Use low-level `ProductShell` with a nonblank `customizationReason`
for deliberately custom Header composition. Existing callers upgrading from
1.0 that previously supplied DS panels, arbitrary account extras or links
must migrate those inputs to the standard data bindings or explicitly declare
the customization.

Mount `GET /api/tenant-context/options` and `POST /auth/switch-tenant` on the
registered customer app. The former reads Accounts membership choices using
the current RP session. The latter rechecks the selected membership, performs
top-level Accounts authorization, and replaces the local session only when the
same subject and central session return the exact selected scope. Give the
hook the current customer scope key so old results cannot follow a switch.
When a signed-in customer is blocked by workspace entitlement, subscription or
seat requirements, `CustomerGatePage` reuses the tenant picker. It sends the
original business destination and lets the server recheck admission there.

## Product session navigation

Standard product headers select `account.logout: "standard"` for a real
session or `"disabled"` for a local sample. A custom surface can use
`useProductLogout(plane)` with `ProductSessionActionFeedback`. The FW client
submits the same-origin request and navigates after FW Server confirms it.
The registered server configuration supplies the logout destination.

`createProductAccessNavigation` builds the login, gate and recovery routes for
each plane. `CustomerGatePage` coordinates checks and retries. A product
supplies its default destination, its server decision, and its workspace and
subscription links. The server still checks access to every protected page
and API.

### Settings pages

Set `settingsHref` on the product shell to expose the standard settings tool.
Framework opens the protected same-plane route in a new browser tab. Links
between settings sections navigate in that tab.

`SettingsPageTemplate` renders grouped section links on the right when the
content area is wide enough. On narrow layouts they appear above the content,
in the same keyboard order. Supply `navigationGroups` with labels, destinations
and the current item. The product owns section content, routes and permissions.

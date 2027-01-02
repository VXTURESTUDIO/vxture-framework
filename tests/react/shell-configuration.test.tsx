import { render, screen, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { ThemeProvider, ShellScopePanel, Icon } from '@vxture/design-system';
import { ProductShellConfigurationProvider, ProductShellPage, productTenantQuotas, type ProductShellConfiguration } from '../../packages/framework/src/shell/react';
import { AppPreferencesProvider } from '../../packages/framework/src/shell/preferences-react';
import { createPreferenceAdapter } from '../../packages/framework/src/shell/preferences';
import { ProtectedInteractionContext } from '../../packages/framework/src/gates/session-context';
afterEach(cleanup);
const mode = { id: 'standard', visible: { G4: true, G5: false, G6: true, G7: true }, region: null, searchConflict: 'none', buttons: [] } as const;
function configuration(): ProductShellConfiguration & { readonly scope: Extract<ProductShellConfiguration["scope"], { plane: "customer" }> } {
  return {
    productCode: 'example', plane: 'customer',
    snapshot: { schemaVersion: 1, plane: 'customer', status: 'authenticated', scopeKey: 'workspace', person: { displayName: 'Member' },
      workspace: { organizationName: 'Example Organization', organizationShortName: 'Example Org', workspaceName: 'default workspace' } },
    brand: { label: 'Example', logoSrc: '/logo.svg', home: '/home' },
    scope: { plane: 'customer', kind: 'organization', tenantPanel: {
      tier: 'pro', appCenterHref: '/applications', tenantInfoHref: 'https://console.example/tenant',
      quotas: { aiCredits: { limit: 100, remaining: 80 }, storageBytes: null }, switcher: { state: 'unavailable' },
    } },
    catalog: [{ id: 'home', href: '/home', label: 'Home', plane: 'customer' }, { id: 'work', href: '/work', label: 'Work', plane: 'customer' }],
    onNavigate: vi.fn(), buttons: {}, assistant: { staticSrc: '/a.png', onOpen: vi.fn() },
    account: { onSignOut: vi.fn(), onSwitchUser: vi.fn(), onSignIn: vi.fn(), identity: { uniqueLine: 'Verified member' },
      centerHref: '/profile', badges: [
        { key: 'growth', label: 'Growth level one', src: '/level-one.svg' },
        { key: 'participation', label: 'Participation', src: '/participation.svg' },
        { key: 'growth', label: 'Growth level two', src: '/level-two.svg' },
      ] },
    locales: ['en-US'],
  };
}
it('shows catalog context with current page labels and restores it after search', async () => {
  const user = userEvent.setup(), config = configuration();
  const tree = (path: string, details: readonly string[]) => <ThemeProvider>
    <ProductShellConfigurationProvider configuration={config}>
      <ProductShellPage activePath={path} mode={mode} onAction={vi.fn()} headerContext={{ details }}>
        <h1>Record detail</h1>
      </ProductShellPage>
    </ProductShellConfigurationProvider>
  </ThemeProvider>;
  const view = render(tree('/work', [' Supplier project ', ' ', 'Contract']));
  const context = screen.getByRole('group', { name: 'Current section' });
  expect(within(context).getByText('Work')).toBeInTheDocument();
  expect(within(context).getByText('Supplier project')).toHaveAttribute('title', 'Supplier project');
  expect(within(context).getAllByText('/')).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Current scope' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Search results' }));
  expect(await screen.findByRole('dialog', { name: 'Search results' })).toBeVisible();
  expect(context.closest('[data-page-context]')).toHaveAttribute('aria-hidden', 'true');
  await user.keyboard('{Escape}');
  await vi.waitFor(() => expect(screen.getByRole('group', { name: 'Current section' })).toBe(context));
  view.rerender(tree('/work', ['Updated project']));
  expect(within(context).queryByText('Supplier project')).not.toBeInTheDocument();
  expect(within(context).getByText('Updated project')).toBeInTheDocument();
  view.rerender(tree('/home', []));
  expect(screen.queryByRole('group', { name: 'Current section' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Current scope' })).toBeInTheDocument();
});

it('keeps an explicit Header region and omits context when no section can be resolved', () => {
  const config = configuration();
  const tree = (withRegion: boolean) => <ThemeProvider>
    <ProductShellConfigurationProvider configuration={config}>
      <ProductShellPage activePath={withRegion ? '/work' : '/missing'} onAction={vi.fn()}
        headerContext={{ details: ['Project'] }}
        mode={withRegion ? {
          ...mode, visible: { ...mode.visible, G4: false },
          region: { from: 'G4', to: 'G4', componentKey: 'custom', overflow: 'horizontal-scroll' },
          searchConflict: 'replace-region-preserve-state',
        } : mode}
        {...(withRegion ? { region: <span>Custom region</span> } : {})} />
    </ProductShellConfigurationProvider>
  </ThemeProvider>;
  const view = render(tree(true));
  expect(screen.getByText('Custom region')).toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Current section' })).not.toBeInTheDocument();
  view.rerender(tree(false));
  expect(screen.queryByText('Custom region')).not.toBeInTheDocument();
  expect(screen.queryByRole('group', { name: 'Current section' })).not.toBeInTheDocument();
});

it('changes all four appearance parameters only in User Panel and preserves them across shell recipes and reload',async()=>{
  const user=userEvent.setup(),config=configuration(),saved=new Map<string,string>();
  const initial={mode:'light',density:'default',fontSize:'default',contentWidth:'default',locale:'en-US'} as const;
  const adapter=()=>createPreferenceAdapter({namespace:'product:appearance',locales:['en-US'],defaults:initial,storage:{getItem:key=>saved.get(key)??null,setItem:(key,value)=>{saved.set(key,value);}}});
  const store=adapter();
  const tree=(shell:'workspace'|'page'|'full',preferences=store)=><AppPreferencesProvider initial={initial} locales={['en-US']} adapter={preferences}><ProductShellConfigurationProvider configuration={config}><ProductShellPage activePath={'/'+shell} mode={mode} page={{id:shell,kind:'workspace',shell}} onAction={vi.fn()}><h1>Content</h1></ProductShellPage></ProductShellConfigurationProvider></AppPreferencesProvider>;
  const view=render(tree('workspace'));
  expect(screen.queryByRole('button',{name:'Dark mode'})).not.toBeInTheDocument();
  await user.click(screen.getByRole('button',{name:'Account menu'}));
  await user.click(screen.getByRole('radio',{name:'Dark',exact:true}));
  await user.click(screen.getByRole('radio',{name:'Comfortable',exact:true}));
  await user.click(screen.getByRole('radio',{name:'Large',exact:true}));
  await user.click(screen.getByRole('radio',{name:'Wide',exact:true}));
  expect(document.documentElement).toHaveClass('dark','density-comfortable','vx-font-large');
  expect(JSON.parse(saved.get('product:appearance')!)).toMatchObject({mode:'dark',density:'comfortable',fontSize:'large',contentWidth:'wide'});
  view.rerender(tree('full'));expect(view.container.querySelector('[data-content-width]')).toBeNull();
  view.rerender(tree('page'));expect(view.container.querySelector('[data-content-width]')).toHaveAttribute('data-content-width','wide');
  view.unmount();store.dispose();
  const reloaded=adapter();const fresh=render(tree('page',reloaded));
  await vi.waitFor(()=>expect(fresh.container.querySelector('[data-content-width]')).toHaveAttribute('data-content-width','wide'));
  expect(document.documentElement).toHaveClass('dark','density-comfortable','vx-font-large');
  fresh.unmount();reloaded.dispose();
});
it('keeps shared scope/account panels identical when route content and sidebar change', async () => {
  const user = userEvent.setup(), config = configuration();
  const tree = (path: string) => <ThemeProvider><ProductShellConfigurationProvider configuration={config}><ProductShellPage activePath={path} mode={mode} onAction={vi.fn()} {...(path === '/work' ? { sidebar: { sections: [], collapsed: false, onToggle: vi.fn() } } : {})}><h1>{path}</h1></ProductShellPage></ProductShellConfigurationProvider></ThemeProvider>;
  const { rerender } = render(tree('/home'));
  await user.click(screen.getByRole('button', { name: 'Current scope' }));
  const scope = screen.getByRole('dialog', { name: 'Current scope' }).textContent;
  expect(scope).toContain('AI Credits');
  expect(scope).toContain('Example Org');
  expect(within(screen.getByRole('dialog', { name: 'Current scope' })).getByText('Example Org', { exact: true }))
    .toHaveAccessibleDescription('Example Organization');
  expect(scope).toContain('default workspace');
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('button', { name: 'Account menu' }));
  const account = screen.getByRole('dialog').textContent;
  expect(account).toContain('Account center');
  const badges = within(screen.getByRole('group', { name: 'Account badges' }));
  expect(badges.getAllByRole('img')).toHaveLength(2);
  expect(badges.getByRole('img', { name: 'Growth level two' })).toBeInTheDocument();
  expect(badges.getByRole('img', { name: 'Participation' })).toBeInTheDocument();
  await user.keyboard('{Escape}');
  rerender(tree('/work'));
  await user.click(screen.getByRole('button', { name: 'Current scope' }));
  expect(screen.getByRole('dialog', { name: 'Current scope' }).textContent).toBe(scope);
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('button', { name: 'Account menu' }));
  expect(screen.getByRole('dialog').textContent).toBe(account);
});
it('removes authenticated scope and account details on logout, even with stale host display props', async () => {
  const user = userEvent.setup(), config = configuration();
  const tree = (value: ProductShellConfiguration) => <ThemeProvider><ProductShellConfigurationProvider configuration={value}><ProductShellPage activePath="/home" mode={mode} onAction={vi.fn()}><h1>Home</h1></ProductShellPage></ProductShellConfigurationProvider></ThemeProvider>;
  const { rerender } = render(tree(config));
  expect(screen.getByText('PRO')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Account menu' }));
  expect(within(screen.getByRole('dialog')).getByText('Verified member')).toBeInTheDocument();
  rerender(tree({ ...config, snapshot: { schemaVersion: 1, plane: 'customer', status: 'anonymous', scopeKey: null, person: null, workspace: null } }));
  expect(screen.queryByRole('button', { name: 'Current scope' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Account menu' })).not.toBeInTheDocument();
  expect(screen.queryByText('Verified member')).not.toBeInTheDocument();
  expect(screen.queryByText('PRO')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(config.account.onSignIn).toHaveBeenCalledOnce();
});

it('keeps the catalog page recipe and rejects undeclared launcher destinations', () => {
  const config = configuration();
  const tree = (value: ProductShellConfiguration) => <ThemeProvider><ProductShellConfigurationProvider configuration={value}><ProductShellPage activePath="/home" page={{ id: 'home', kind: 'home', shell: 'home' }} mode={mode} onAction={vi.fn()}><h1>Home</h1></ProductShellPage></ProductShellConfigurationProvider></ThemeProvider>;
  const { container, unmount } = render(tree(config));
  const shell = container.querySelector('.vx-product-shell')!;
  expect(shell.getAttribute('data-shell-recipe')).toBe('home');
  expect(shell.getAttribute('data-page-kind')).toBe('home');
  expect(shell.querySelector('footer')).toBeNull();
  unmount();
  expect(() => render(tree({ ...config, launcherGroups: [{ key: 'foreign', label: 'Foreign', items: [{ key: 'undeclared', icon: 'home' }] }] }))).toThrow('Launcher item is outside the product catalog');
});

it('places ordered launcher shortcuts before groups and uses a native new tab for independent pages', async () => {
  const user = userEvent.setup();
  const base = configuration();
  const config: ProductShellConfiguration = {
    ...base,
    catalog: [
      ...base.catalog,
      { id: 'assistant', href: '/assistant', label: 'Assistant', plane: 'customer' },
      { id: 'play', href: '/play', label: 'Play', plane: 'customer' },
    ],
    launcherShortcuts: [{ key: 'home', icon: 'home' }, { key: 'assistant', icon: 'workspace' }],
    launcherGroups: [{ key: 'work', label: 'Workspace', items: [{ key: 'play', icon: 'play', newTab: true }] }],
  };
  render(<ThemeProvider><ProductShellConfigurationProvider configuration={config}><ProductShellPage activePath="/home" mode={mode} onAction={vi.fn()} /></ProductShellConfigurationProvider></ThemeProvider>);

  const launcher = screen.getByRole('button', { name: 'Function Launcher' });
  await user.click(launcher);
  const dialog = screen.getByRole('dialog', { name: 'Launcher catalog' });
  const shortcuts = within(dialog.querySelector<HTMLElement>('[data-slot="launcher-shortcuts"]')!);
  expect(shortcuts.getAllByRole('button').map(item => item.textContent)).toEqual(['Home', 'Assistant']);
  const groups = within(dialog.querySelector<HTMLElement>('[data-slot="launcher-groups"]')!);
  expect(groups.queryByText('Assistant')).toBeNull();
  expect(groups.getByRole('button', { name: 'Work' })).toBeInTheDocument();
  const play = groups.getByRole('link', { name: 'Play' });
  expect(play).toHaveAttribute('href', '/play');
  expect(play).toHaveAttribute('target', '_blank');
  expect(play.getAttribute('rel')?.split(' ')).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
  play.addEventListener('click', event => event.preventDefault());
  await user.click(play);
  expect(config.onNavigate).not.toHaveBeenCalled();

  await user.click(launcher);
  await user.click(screen.getByRole('button', { name: 'Assistant', exact: true }));
  expect(config.onNavigate).toHaveBeenCalledExactlyOnceWith('/assistant');
});


it('coordinates header panels and keeps scope switching in the same anchored dialog', async () => {
  const user = userEvent.setup();
  const config = { ...configuration(), customPanels: { scope: {
    reason: 'Test a deliberately customized workspace selector',
    configuration: { plane: 'customer', label: 'Org', detail: 'Workspace', title: 'Organization', rows: [],
      switcher: { label: 'Switch workspace', render: complete => <ShellScopePanel ariaLabel="Select workspace" value="one" onSelect={() => complete()} groups={[{ key: 'organization', title: 'Organization', options: [{ key: 'one', label: 'First workspace' }, { key: 'two', label: 'Second workspace' }] }]} /> },
    },
  } } } satisfies ProductShellConfiguration;
  render(<ThemeProvider><ProductShellConfigurationProvider configuration={config}><ProductShellPage activePath="/work" mode={{ ...mode, visible: { ...mode.visible, G5: true } }} onAction={vi.fn()}><h1>Work</h1></ProductShellPage></ProductShellConfigurationProvider></ThemeProvider>);
  await user.click(screen.getByRole('button', { name: 'Current scope' }));
  const dialog = screen.getByRole('dialog', { name: 'Current scope' });
  await user.click(within(dialog).getByRole('button', { name: 'Switch workspace' }));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(screen.getByRole('dialog')).toBe(dialog);
  expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.click(screen.getByRole('button', { name: 'Account menu' }));
  await vi.waitFor(() => {
    const accountDialog = screen.getByRole('dialog');
    expect(within(accountDialog).getByRole('link', { name: 'Account center' })).toHaveAttribute('href', '/profile');
  });
  await user.click(screen.getByRole('button', { name: 'Product navigation' }));
  await vi.waitFor(() => {
    const navigationDialog = screen.getByRole('dialog', { name: 'Navigation destinations' });
    expect(screen.getAllByRole('dialog')).toEqual([navigationDialog]);
  });
  await user.keyboard('{Escape}');
  await user.keyboard('{Control>}k{/Control}'); expect(await screen.findByRole('combobox')).toBeInTheDocument();
});

it('assembles the same product tenant resources, links and dedicated selector', async () => {
  const user = userEvent.setup(), base = configuration(), select = vi.fn();
  const config = { ...base, scope: { ...base.scope, tenantPanel: {
    tier: "pro", appCenterHref: "/applications", tenantInfoHref: "https://console.example/tenant",
    quotas: { aiCredits: { limit: 1000, remaining: 800 }, storageBytes: null },
    switcher: { state: "ready", activeKey: "one", select, groups: [
      { key: "org", title: "Organization", kind: "organization", options: [{ key: "one", label: "First workspace", isDefault: true }, { key: "two", label: "Second workspace" }] },
    ] },
  } } } satisfies ProductShellConfiguration;
  const tree = (path: string) => <ThemeProvider><ProductShellConfigurationProvider configuration={config}>
    <ProductShellPage activePath={path} mode={mode} onAction={vi.fn()}><h1>Content</h1></ProductShellPage>
  </ProductShellConfigurationProvider></ThemeProvider>;
  const view = render(tree("/home"));
  for (const path of ["/home", "/work"]) {
    view.rerender(tree(path));
    await user.click(screen.getByRole("button", { name: "Current scope" }));
    const dialog = within(screen.getByRole("dialog", { name: "Current scope" }));
    expect(dialog.getByRole("img", { name: "Example Org" })).toBeInTheDocument();
    expect(dialog.getByText("AI Credits")).toBeInTheDocument();
    expect(dialog.getAllByText("workspace", { exact: true })).toHaveLength(2);
    expect(dialog.queryByText("Used 200 · 20%")).not.toBeInTheDocument();
    expect(dialog.getByRole("progressbar", { name: "AI Credits" })).toHaveAttribute("aria-valuenow", "20");
    expect(dialog.getByLabelText("Used 200 · 20%")).toHaveAttribute("tabindex", "0");
    expect(dialog.getByText("Storage")).toBeInTheDocument();
    expect(dialog.getByText("Unavailable")).toBeInTheDocument();
    const appCenter = dialog.getByRole("link", { name: /^App center/ });
    expect(appCenter).toHaveAttribute("href", "/applications");
    expect(appCenter).not.toHaveAttribute("target");
    expect(within(appCenter).getByText("Browse available apps")).toBeVisible();
    const tenantInfo = dialog.getByRole("link", { name: /^Tenant information/ });
    expect(tenantInfo).toHaveAttribute("href", "https://console.example/tenant");
    expect(within(tenantInfo).getByText("View tenant profile and verification")).toBeVisible();
    const switchTenant = dialog.getByRole("button", { name: /^Switch tenant/ });
    expect(within(switchTenant).getByText("Choose a tenant and workspace")).toBeVisible();
    await user.click(switchTenant);
    const picker = within(await screen.findByRole("dialog", { name: "Switch tenant" }));
    expect(dialog.getByText("AI Credits")).toBeVisible();
    expect(picker.getByRole("radio", { name: /^First workspace/ })).toBeChecked();
    expect(picker.getByText("Default after sign-in")).toBeVisible();
    await user.click(picker.getByText("Second workspace"));
    expect(select).toHaveBeenLastCalledWith("two");
    await vi.waitFor(() => expect(screen.queryByRole("dialog", { name: "Current scope" })).toBeNull());
  }
  expect(select).toHaveBeenCalledTimes(2);
});

it('keeps the standard panel layout across products and ignores old panel overrides', async () => {
  const user = userEvent.setup(), base = configuration();
  const config = {
    ...base,
    productCode: 'another',
    brand: { ...base.brand, tier: 'enterprise' },
    scope: { ...base.scope, rows: [{ id: 'legacy', label: 'Legacy row', value: 'Override' }] },
    account: { ...base.account, user: { displayName: 'Legacy name' }, extras: <p>Legacy slot</p> },
    launcherGroups: [{ key: 'work', label: 'Workspace', items: [{ key: 'work', icon: 'workspace' as const, label: 'Legacy label', href: '/operations' }] }],
  };
  render(<ThemeProvider><ProductShellConfigurationProvider configuration={config}>
    <ProductShellPage activePath="/home" mode={mode} onAction={vi.fn()} />
  </ProductShellConfigurationProvider></ThemeProvider>);
  expect(screen.getByText('PRO')).toBeInTheDocument();
  expect(screen.queryByText('ENT')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Current scope' }));
  const scope = within(screen.getByRole('dialog', { name: 'Current scope' }));
  expect(scope.getByText('AI Credits')).toBeInTheDocument();
  expect(scope.getByRole('link', { name: /^Tenant information/ })).toBeInTheDocument();
  expect(scope.queryByText('Legacy row')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Account menu' }));
  await screen.findByRole('link', { name: 'Account center' });
  const account = within(screen.getByRole('dialog'));
  expect(account.getByText('Member')).toBeInTheDocument();
  expect(account.getByRole('group', { name: 'Account badges' })).toBeInTheDocument();
  expect(account.queryByText('Legacy slot')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Function Launcher' }));
  const launcher = within(screen.getByRole('dialog', { name: 'Launcher catalog' }));
  expect(launcher.getByText('Workspace')).toBeInTheDocument();
  expect(launcher.queryByText('Legacy label')).toBeNull();
  await user.click(launcher.getByText('Work'));
  expect(base.onNavigate).toHaveBeenCalledWith('/work');
});

it.each([
  ['free', 'FREE'], ['starter', 'STRT'], ['pro', 'PRO'], ['business', 'BIZ'], ['enterprise', 'ENT'],
  ['constructor', null], [null, null],
])('renders only the standard plan abbreviation for %s', (tier, label) => {
  const base = configuration();
  const config = { ...base, scope: { ...base.scope, tenantPanel: { ...base.scope.tenantPanel, tier } } };
  const { container } = render(<ThemeProvider><ProductShellConfigurationProvider configuration={config}>
    <ProductShellPage activePath="/home" mode={mode} onAction={vi.fn()} />
  </ProductShellConfigurationProvider></ThemeProvider>);
  expect(container.querySelector('[data-group="G2"] [data-slot="header-superscript"]')?.textContent ?? null).toBe(label);
});

it('shows workforce tools and the signed-in employee profile without a scope trigger', async () => {
  const user = userEvent.setup(), base = configuration();
  const config: ProductShellConfiguration = {
    ...base, plane: 'workforce',
    snapshot: { schemaVersion: 1, plane: 'workforce', status: 'authenticated', scopeKey: 'staff',
      person: { displayName: 'Staff member', avatarSrc: 'https://accounts.example/avatar/staff', phoneNumber: '+12025550123' } },
    brand: { ...base.brand, home: '/operations' }, catalog: [],
    scope: { plane: 'workforce', helpHref: '/operations/help' },
    locales: ['en-US', 'zh-CN'],
  };
  render(<ThemeProvider defaultMode="light"><ProductShellConfigurationProvider configuration={config}>
    <ProductShellPage activePath="/operations/integration" mode={mode} onAction={vi.fn()} />
  </ProductShellConfigurationProvider></ThemeProvider>);
  expect(screen.queryByRole('button', { name: 'Current scope' })).toBeNull();
  expect(screen.getByText('ADMIN')).toHaveAttribute('data-header-domain-badge', 'operations');
  const tools = screen.getByRole('group', { name: 'Tools' });
  expect(Array.from(tools.children, child => child.querySelector('[aria-label]')?.getAttribute('aria-label') ?? child.getAttribute('aria-label')))
    .toEqual(['Dark mode', 'Language', 'Full screen', 'Help']);
  expect(within(tools).getByRole('link', { name: 'Help' })).toHaveAttribute('href', '/operations/help');
  expect(within(tools).getByRole('link', { name: 'Help' })).toHaveAttribute('target', '_blank');
  await user.click(within(tools).getByRole('button', { name: 'Dark mode' }));
  expect(document.documentElement).toHaveClass('dark');
  await user.click(screen.getByRole('button', { name: 'Account menu' }));
  const account = screen.getByRole('dialog');
  expect(within(account).getByText('Staff member')).toBeInTheDocument();
  expect(within(account).getByText('+12025550123')).toBeInTheDocument();
});

it('requires a tenant binding and a reason for deliberate overrides', () => {
  const base = configuration();
  const tree = (config: ProductShellConfiguration) => <ThemeProvider><ProductShellConfigurationProvider configuration={config}>
    <ProductShellPage activePath="/home" mode={mode} onAction={vi.fn()} />
  </ProductShellConfigurationProvider></ThemeProvider>;
  expect(() => render(tree({ ...base, scope: { plane: 'customer' } as typeof base.scope })))
    .toThrow('Standard customer header requires tenant panel bindings');
  expect(() => render(tree({ ...base, customPanels: { account: {
    reason: ' ', configuration: { onSwitchUser: vi.fn(), onSignOut: vi.fn() },
  } } }))).toThrow('Product panel customization requires a reason and configuration');
});

it('keeps the C2 workspace credit and storage amounts in their original scope', () => {
  expect(productTenantQuotas([
    { metric: "ai.credit", limit: 200, remaining: 80 },
    { metric: "ai.credit", limit: 100, remaining: 40 },
    { metric: "storage.bytes", limit: 1024, remaining: -64 },
    { metric: "other", limit: 999, remaining: 999 },
  ])).toEqual({ aiCredits: { limit: 300, remaining: 120 }, storageBytes: { limit: 1024, remaining: -64 } });
  expect(productTenantQuotas([])).toEqual({ aiCredits: null, storageBytes: null });
});

it('keeps AI Credits first and shows storage usage on hover', async () => {
  const user = userEvent.setup(), base = configuration();
  const GiB = 1024 ** 3;
  const config = { ...base, scope: { ...base.scope, tenantPanel: {
    ...base.scope.tenantPanel,
    quotas: { aiCredits: null, storageBytes: { limit: 100 * GiB, remaining: 98.5 * GiB } },
  } } } satisfies ProductShellConfiguration;
  render(<ThemeProvider><ProductShellConfigurationProvider configuration={config}>
    <ProductShellPage activePath="/home" mode={mode} onAction={vi.fn()} />
  </ProductShellConfigurationProvider></ThemeProvider>);
  await user.click(screen.getByRole('button', { name: 'Current scope' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Current scope' }));
  const section = dialog.getByText('Resources').parentElement!;
  expect(section.children).toHaveLength(3);
  expect(section.children[1]).toHaveTextContent('AI Credits');
  expect(section.children[1]).toHaveTextContent('Unavailable');
  expect(section.children[1]).not.toContainElement(dialog.getByRole('progressbar', { name: 'Storage' }));
  expect(section.children[2]).toHaveTextContent('Storage');
  expect(section.children[2]).toHaveTextContent(/100\s*GB/);
  expect(section.children[2]).not.toHaveTextContent('Total');
  expect(dialog.queryByText('Used 1.5 GB · 1.5%')).not.toBeInTheDocument();
  await user.hover(dialog.getByLabelText('Used 1.5 GB · 1.5%'));
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Used 1.5 GB · 1.5%');
});

it('keeps zero-limit use in a keyboard-accessible tooltip without showing a percentage bar', async () => {
  const user = userEvent.setup(), base = configuration();
  const config = { ...base, scope: { ...base.scope, tenantPanel: {
    ...base.scope.tenantPanel,
    quotas: { aiCredits: { limit: 0, remaining: -5 }, storageBytes: null },
  } } } satisfies ProductShellConfiguration;
  render(<ThemeProvider><ProductShellConfigurationProvider configuration={config}>
    <ProductShellPage activePath="/home" mode={mode} onAction={vi.fn()} />
  </ProductShellConfigurationProvider></ThemeProvider>);
  await user.click(screen.getByRole('button', { name: 'Current scope' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Current scope' }));
  expect(dialog.queryByRole('progressbar', { name: 'AI Credits' })).not.toBeInTheDocument();
  expect(dialog.queryByText('Used 5 · —')).not.toBeInTheDocument();
  await user.tab();
  expect(document.activeElement).toHaveTextContent(/^Example Org$/);
  expect(await screen.findByRole('tooltip', { name: 'Example Organization' })).toBeVisible();
  await user.tab();
  expect(document.activeElement).toHaveTextContent(/^0$/);
  expect(await screen.findByRole('tooltip', { name: 'Used 5 · —' })).toBeVisible();
});

it('opens the configured system settings in a new tab from the authenticated tools group', async () => {
  const user = userEvent.setup();
  const config = { ...configuration(), settingsHref: '/settings' };
  const tree = (value: ProductShellConfiguration, blocked = false) => <ThemeProvider>
    <ProtectedInteractionContext.Provider value={blocked}>
      <ProductShellConfigurationProvider configuration={value}>
        <ProductShellPage activePath="/home" mode={mode} onAction={vi.fn()} />
      </ProductShellConfigurationProvider>
    </ProtectedInteractionContext.Provider>
  </ThemeProvider>;
  const view = render(tree(config));
  const tools = screen.getByRole('group', { name: 'Tools' });
  const settings = within(tools).getByRole('link', { name: 'System settings' });
  expect(tools.lastElementChild).toBe(settings);
  expect(settings).toHaveAttribute('href', '/settings');
  expect(settings).toHaveAttribute('target', '_blank');
  expect(settings).toHaveAttribute('rel', 'noopener noreferrer');
  await user.click(settings);
  expect(config.onNavigate).not.toHaveBeenCalled();
  view.rerender(tree(config, true));
  expect(screen.queryByRole('link', { name: 'System settings' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'System settings' })).toBeDisabled();
  view.rerender(tree({ ...config, snapshot: {
    schemaVersion: 1, plane: 'customer', status: 'anonymous', scopeKey: null, person: null, workspace: null,
  } }));
  expect(screen.queryByLabelText('System settings')).not.toBeInTheDocument();
});

it("opens the standard platform links in a new tab with the DS external-link icon", async () => {
  const user = userEvent.setup();
  const base = configuration();
  const config = {
    ...base,
    scope: { ...base.scope, tenantPanel: {
      ...base.scope.tenantPanel,
      appCenterHref: "https://ruyin.work/apps",
      tenantInfoHref: "https://console.vxture.com/tenant",
    } },
    account: { ...base.account, centerHref: "https://accounts.vxture.com/account" },
  } satisfies ProductShellConfiguration;
  const reference = render(<Icon name="external-link" />);
  const icon = reference.container.querySelector("svg")?.innerHTML;
  expect(icon).toBeTruthy();
  reference.unmount();
  render(<ThemeProvider><ProductShellConfigurationProvider configuration={config}>
    <ProductShellPage activePath="/home" mode={mode} onAction={vi.fn()} />
  </ProductShellConfigurationProvider></ThemeProvider>);
  function assertPlatformLink(link: HTMLElement, href: string) {
    expect(link).toHaveAttribute("href", href);
    expect(link).toHaveAttribute("target", "_blank");
    expect((link as HTMLAnchorElement).relList.contains("noopener")).toBe(true);
    expect((link as HTMLAnchorElement).relList.contains("noreferrer")).toBe(true);
    expect([...link.querySelectorAll("svg")].at(-1)?.innerHTML).toBe(icon);
  }
  await user.click(screen.getByRole("button", { name: "Current scope" }));
  assertPlatformLink(screen.getByRole("link", { name: /^App center/ }), "https://ruyin.work/apps");
  assertPlatformLink(screen.getByRole("link", { name: /^Tenant information/ }), "https://console.vxture.com/tenant");
  await user.keyboard("{Escape}");
  await user.click(screen.getByRole("button", { name: "Account menu" }));
  assertPlatformLink(screen.getByRole("link", { name: "Account center" }), "https://accounts.vxture.com/account");
});

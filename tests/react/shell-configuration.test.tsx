import { render, screen, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { ThemeProvider, ShellScopePanel } from '@vxture/design-system';
import { ProductShellConfigurationProvider, ProductShellPage, productTenantQuotas, type ProductShellConfiguration } from '../../packages/framework/src/shell/react';
import { AppPreferencesProvider } from '../../packages/framework/src/shell/preferences-react';
import { createPreferenceAdapter } from '../../packages/framework/src/shell/preferences';
afterEach(cleanup);
const mode = { id: 'standard', visible: { G4: true, G5: false, G6: true, G7: true }, region: null, searchConflict: 'none', buttons: [] } as const;
function configuration(): ProductShellConfiguration {
  return { productCode: 'example', plane: 'customer', snapshot: { schemaVersion: 1, plane: 'customer', status: 'authenticated', scopeKey: 'workspace', person: { displayName: 'Member' }, workspace: null },
    brand: { label: 'Example', logoSrc: '/logo.svg', home: '/home' }, scope: { plane: 'customer', label: 'Org', detail: 'Workspace', title: 'Organization', rows: [], panel: { resourcesTitle: 'Resources', resources: [{ label: 'Credits', value: '100', icon: 'sparkles' }] } }, catalog: [{ id: 'home', href: '/home', label: 'Home', plane: 'customer' }, { id: 'work', href: '/work', label: 'Work', plane: 'customer' }], onNavigate: vi.fn(), buttons: {}, assistant: { staticSrc: '/a.png', onOpen: vi.fn() }, account: { onSignOut: vi.fn(), onSwitchUser: vi.fn(), onSignIn: vi.fn(), user: { displayName: 'Member', uniqueLine: 'Verified member' }, links: [{ key: 'account', label: 'Account profile', href: '/profile' }] }, locales: ['en-US'] };
}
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
  expect(scope).toContain('Credits');
  await user.keyboard('{Escape}');
  await user.click(screen.getByRole('button', { name: 'Account menu' }));
  const account = screen.getByRole('dialog').textContent;
  expect(account).toContain('Account profile');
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
  await user.click(screen.getByRole('button', { name: 'Account menu' }));
  expect(within(screen.getByRole('dialog')).getByText('Verified member')).toBeInTheDocument();
  rerender(tree({ ...config, snapshot: { schemaVersion: 1, plane: 'customer', status: 'anonymous', scopeKey: null, person: null, workspace: null } }));
  expect(screen.queryByRole('button', { name: 'Current scope' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Account menu' })).not.toBeInTheDocument();
  expect(screen.queryByText('Verified member')).not.toBeInTheDocument();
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
  expect(() => render(tree({ ...config, launcherGroups: [{ key: 'foreign', label: 'Foreign', items: [{ key: 'undeclared', label: 'Other plane' }] }] }))).toThrow('Launcher item is outside the product catalog');
});

it('coordinates header panels and keeps scope switching in the same anchored dialog', async () => {
  const user = userEvent.setup(), config = configuration();
  config.scope = { ...config.scope, switcher: { label: 'Switch workspace', render: complete => <ShellScopePanel ariaLabel="Select workspace" value="one" onSelect={() => complete()} groups={[{ key: 'organization', title: 'Organization', options: [{ key: 'one', label: 'First workspace' }, { key: 'two', label: 'Second workspace' }] }]} /> } };
  render(<ThemeProvider><ProductShellConfigurationProvider configuration={config}><ProductShellPage activePath="/work" mode={{ ...mode, visible: { ...mode.visible, G5: true } }} onAction={vi.fn()}><h1>Work</h1></ProductShellPage></ProductShellConfigurationProvider></ThemeProvider>);
  await user.click(screen.getByRole('button', { name: 'Current scope' }));
  const dialog = screen.getByRole('dialog', { name: 'Current scope' });
  await user.click(within(dialog).getByRole('button', { name: 'Switch workspace' }));
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  expect(screen.getByRole('dialog')).toBe(dialog);
  expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.click(screen.getByRole('button', { name: 'Account menu' }));
  await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'Current scope' })).toBeNull());
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  await user.click(screen.getByRole('button', { name: 'Product navigation' }));
  await vi.waitFor(() => expect(screen.queryByRole('dialog', { name: 'Account menu' })).toBeNull());
  expect(screen.getByRole('dialog', { name: 'Navigation destinations' })).toBeInTheDocument();
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  await user.keyboard('{Escape}');
  await user.keyboard('{Control>}k{/Control}'); expect(await screen.findByRole('combobox')).toBeInTheDocument();
});

it('assembles the same product tenant resources, links and dedicated selector', async () => {
  const user = userEvent.setup(), config = configuration(), select = vi.fn();
  config.scope = { ...config.scope, tenantPanel: {
    appCenterHref: "/applications", tenantInfoHref: "https://console.example/tenant",
    quotas: { aiCredits: { limit: 1000, remaining: 800 }, storageBytes: null },
    switcher: { state: "ready", activeKey: "one", select, groups: [
      { key: "org", title: "Organization", options: [{ key: "one", label: "First workspace" }, { key: "two", label: "Second workspace" }] },
    ] },
  } };
  const tree = (path: string) => <ThemeProvider><ProductShellConfigurationProvider configuration={config}>
    <ProductShellPage activePath={path} mode={mode} onAction={vi.fn()}><h1>Content</h1></ProductShellPage>
  </ProductShellConfigurationProvider></ThemeProvider>;
  const view = render(tree("/home"));
  for (const path of ["/home", "/work"]) {
    view.rerender(tree(path));
    await user.click(screen.getByRole("button", { name: "Current scope" }));
    const dialog = within(screen.getByRole("dialog", { name: "Current scope" }));
    expect(dialog.getByText("AI credits")).toBeInTheDocument();
    expect(dialog.getByText("1,000")).toBeInTheDocument();
    expect(dialog.getByText("Storage")).toBeInTheDocument();
    expect(dialog.getByText("Unavailable")).toBeInTheDocument();
    expect(dialog.getByRole("link", { name: "App center" })).toHaveAttribute("href", "/applications");
    expect(dialog.getByRole("link", { name: "Tenant information" })).toHaveAttribute("href", "https://console.example/tenant");
    await user.click(dialog.getByRole("button", { name: "Switch tenant" }));
    await user.click(dialog.getByText("Second workspace"));
    expect(select).toHaveBeenLastCalledWith("two");
    await vi.waitFor(() => expect(screen.queryByRole("dialog", { name: "Current scope" })).toBeNull());
  }
  expect(select).toHaveBeenCalledTimes(2);
});

it('keeps the C2 product-credit and workspace-storage amounts in their original scope', () => {
  expect(productTenantQuotas([
    { metric: "ai.credit", limit: 200, remaining: 80 },
    { metric: "ai.credit", limit: 100, remaining: 40 },
    { metric: "storage.bytes", limit: 1024, remaining: -64 },
    { metric: "other", limit: 999, remaining: 999 },
  ])).toEqual({ aiCredits: { limit: 300, remaining: 120 }, storageBytes: { limit: 1024, remaining: -64 } });
  expect(productTenantQuotas([])).toEqual({ aiCredits: null, storageBytes: null });
});

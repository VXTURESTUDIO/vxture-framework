import {render,screen,waitFor,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {it,expect,vi} from 'vitest';
import {ThemeProvider,ContentWidthProvider} from '@vxture/design-system';
import {AppPreferencesProvider} from '../../packages/framework/src/shell/preferences-react';
import {createPreferenceAdapter} from '../../packages/framework/src/shell/preferences';
import {ProductShell,type ProductShellProps} from '../../packages/framework/src/shell/react';
function fixture():ProductShellProps & {customizationReason: string}{return {customizationReason:"Exercise the low-level shell",productCode:'example',plane:'customer',snapshot:{schemaVersion:1,plane:'customer',status:'authenticated',scopeKey:'customer-scope',person:{displayName:'Member'},workspace:null},mode:{id:'standard',visible:{G4:true,G5:true,G6:true,G7:true},region:null,searchConflict:'none',buttons:[]},brand:{label:'Example',logoSrc:'/logo.svg',home:'/home'},scope:{plane:'customer',label:'Org',detail:'Workspace',title:'Scope',rows:[]},catalog:[{id:'home',label:'Home',href:'/home',plane:'customer'}],activePath:'/home',onNavigate:vi.fn(),onAction:vi.fn(),buttons:{},assistant:{animatedSrc:'/a.gif',staticSrc:'/a.png',onOpen:vi.fn()},account:{onSwitchUser:vi.fn(),onSignOut:vi.fn()},locales:['en-US','fr-FR'],search:async()=>[{id:'result',label:'Result',href:'/result',plane:'customer'}],children:<h1>Content</h1>};}
it('header assistant toggles controlled visibility and reflects both states without dispatching legacy open',async()=>{
 const user=userEvent.setup(),props=fixture(),change=vi.fn();
 const tree=(open:boolean)=><ThemeProvider><ProductShell {...props} assistant={{...props.assistant,open,onOpenChange:change}}/></ThemeProvider>;
 const {rerender}=render(tree(false));const button=screen.getByRole('button',{name:'AI assistant'});
 expect(button).toHaveAttribute('aria-pressed','false');await user.click(button);expect(change).toHaveBeenLastCalledWith(true);
 rerender(tree(true));expect(button).toHaveAttribute('aria-pressed','true');await user.click(button);expect(change).toHaveBeenLastCalledWith(false);expect(props.assistant.onOpen).not.toHaveBeenCalled();expect(props.onNavigate).not.toHaveBeenCalled();
});
it('keeps the shared header and restores the width preference when returning from a full application shell',()=>{
 const props=fixture(),sidebar={sections:[],collapsed:false,onToggle:vi.fn()};
 const view=(shell:'workspace'|'page'|'full',width:'narrow'|'default'|'wide')=><ThemeProvider><ContentWidthProvider value={width}><ProductShell {...props} sidebar={sidebar} page={{id:'sample',kind:'workspace',shell}}/></ContentWidthProvider></ThemeProvider>;
 const {container,rerender}=render(view('workspace','narrow'));
 expect(container.querySelector('[data-content-width]')).toHaveAttribute('data-content-width','narrow');
 expect(screen.getByRole('navigation',{name:'Product navigation'})).toBeInTheDocument();
 rerender(view('page','wide'));
 expect(screen.queryByRole('navigation',{name:'Product navigation'})).not.toBeInTheDocument();
 expect(container.querySelector('[data-content-width]')).toHaveAttribute('data-content-width','wide');
 expect(container.querySelector('[data-content-gutter="page"]')).toBeInTheDocument();
 rerender(view('full','narrow'));
 expect(container.querySelector('[data-content-width]')).toBeNull();
 expect(container.querySelector('main > [data-slot="shell-content-region"]')).toHaveAttribute('data-inset','none');
 expect(container.querySelector('[data-shell-content]')).toHaveAttribute('data-shell-content','canvas');
 expect(container.querySelector('[data-slot="shell-header"]')).toBeInTheDocument();
 rerender(view('page','narrow'));
 expect(container.querySelector('[data-content-width]')).toHaveAttribute('data-content-width','narrow');
 expect(screen.getByRole('heading',{name:'Content'})).toBeInTheDocument();
});
it('marks only explicitly redundant sidebars for mobile hiding',()=>{
 const props=fixture();
 const sidebar={sections:[],collapsed:false,onToggle:vi.fn()};
 const view=(hideOnMobile?:boolean)=><ThemeProvider><ProductShell {...props} sidebar={{...sidebar,hideOnMobile}}/></ThemeProvider>;
 const {container,rerender}=render(view());
 const frame=()=>container.querySelector('[data-slot="shell-sidebar-frame"]');
 expect(frame()).not.toHaveClass('vx-shell-sidebar-mobile-hidden');
 rerender(view(true));
 expect(frame()).toHaveClass('vx-shell-sidebar-mobile-hidden');
 rerender(view(false));
 expect(frame()).not.toHaveClass('vx-shell-sidebar-mobile-hidden');
});
it('shared controls own search/IME close, assistant callbacks and product locale choices',async()=>{
 const user=userEvent.setup(),props=fixture();render(<ThemeProvider><ProductShell {...props}/></ThemeProvider>);
 await user.click(screen.getByRole('button',{name:'AI assistant'}));expect(props.assistant.onOpen).toHaveBeenCalledOnce();expect(props.onNavigate).not.toHaveBeenCalled();
 await user.click(screen.getByRole('button',{name:'Search results'}));const input=screen.getByRole('combobox');await waitFor(()=>expect(input).toHaveFocus());await user.type(input,'query');await user.click(await screen.findByRole('option',{name:'Result'}));expect(props.onNavigate).toHaveBeenCalledWith('/result');await waitFor(()=>expect(screen.queryByRole('combobox')).not.toBeInTheDocument());
 await user.click(screen.getByRole('button',{name:'Search results'}));expect(screen.getByRole('combobox')).toBeInTheDocument();
 await user.keyboard('{Escape}');await waitFor(()=>expect(screen.queryByRole('combobox')).not.toBeInTheDocument());await user.click(screen.getByRole('button',{name:'Account menu'}));await user.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Language'}));expect(await screen.findByRole('radio',{name:/Fran/})).toBeInTheDocument();
});

it('consumes DS header, launcher and scope defaults without a duplicate header skin',async()=>{
 const user=userEvent.setup(),props=fixture();const {container}=render(<ThemeProvider><ProductShell {...props}/></ThemeProvider>);
 const header=container.querySelector('[data-slot="shell-header"]');expect(header).toHaveClass('h-header-md','bg-background','border-stroke-subtle','shadow-none');
 expect(container.querySelector('.vx-shell-wordmark')).toBeNull();
 expect(container.querySelector('.vx-identity-product')).toBeInTheDocument();
 await user.click(screen.getByRole('button',{name:'Function Launcher'}));
 expect(await screen.findByRole('dialog',{name:'Launcher catalog'})).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Home'})).toBeEnabled();await user.click(screen.getByRole('button',{name:'Home'}));expect(props.onNavigate).toHaveBeenCalledWith('/home');
 await user.keyboard('{Escape}');
 await user.click(screen.getByRole('button',{name:'Current scope'}));
 expect(await screen.findByRole('dialog',{name:'Current scope'})).toBeInTheDocument();
 expect(screen.getByText('Scope').closest('[data-slot="shell-panel-header"]')).toBeInTheDocument();
});

it('renders declared shared workforce navigation through the shell without changing its fixed identity plane',async()=>{
 const user=userEvent.setup(),props=fixture();
 const href='/shared-work?as=workforce';
 const navigate=vi.fn();
 render(<ThemeProvider><ProductShell {...props} plane="workforce"
   routePolicy={[{prefix:'/shared-work',parameter:'as'}]}
   snapshot={{schemaVersion:1,plane:'workforce',status:'authenticated',scopeKey:'staff-scope',person:{displayName:'Employee'}}}
   scope={{...props.scope,plane:'workforce'}}
   brand={{...props.brand,home:href}}
   catalog={[{id:'work',label:'Shared work',href,plane:'workforce'}]}
   activePath={href} onNavigate={navigate} search={async()=>[]}/></ThemeProvider>);
 await user.click(screen.getByRole('button',{name:'Function Launcher'}));
 await user.click(await screen.findByRole('button',{name:'Shared work'}));
 expect(navigate).toHaveBeenCalledWith(href);
});

it('uses the host preference provider for shell language instead of overwriting it with a second stored default',async()=>{
 const user=userEvent.setup(),props=fixture();
 const initial={mode:'light' as const,density:'default' as const,fontSize:'default' as const,contentWidth:'default' as const,locale:'zh-CN'};
 localStorage.setItem('vx-shell:example:customer',JSON.stringify({locale:'en-US'}));
 const adapter=createPreferenceAdapter({namespace:'host:preferences',locales:['zh-CN','en-US'],defaults:initial});
 const {container,unmount}=render(<AppPreferencesProvider initial={initial} locales={['zh-CN','en-US']} adapter={adapter}><ProductShell {...props} locales={['zh-CN','en-US']}/></AppPreferencesProvider>);
 expect(container.querySelector('[data-plane="customer"]')).toHaveAttribute('lang','zh-CN');
 await user.click(screen.getByRole('button',{name:'语言'}));
 await user.click(await screen.findByRole('radio',{name:'English'}));
 await waitFor(()=>expect(adapter.read().locale).toBe('en-US'));
 expect(container.querySelector('[data-plane="customer"]')).toHaveAttribute('lang','en-US');
 expect(JSON.parse(localStorage.getItem('vx-shell:example:customer')!).locale).toBe('en-US');
 unmount();adapter.dispose();
});

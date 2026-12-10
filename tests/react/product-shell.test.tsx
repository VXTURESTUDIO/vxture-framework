import {render,screen,waitFor,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {it,expect,vi} from 'vitest';
import {ThemeProvider} from '@vxture/design-system';
import {ProductShell,type ProductShellProps} from '../../packages/framework/src/shell/react';
function fixture():ProductShellProps{return {productCode:'example',plane:'customer',snapshot:{schemaVersion:1,plane:'customer',status:'authenticated',scopeKey:'customer-scope',person:{displayName:'Member'},workspace:null},mode:{id:'standard',visible:{G4:true,G5:true,G6:true,G7:true},region:null,searchConflict:'none',buttons:[]},brand:{label:'Example',logoSrc:'/logo.svg',home:'/home'},scope:{plane:'customer',label:'Org',detail:'Workspace',title:'Scope',rows:[]},catalog:[{id:'home',label:'Home',href:'/home',plane:'customer'}],activePath:'/home',onNavigate:vi.fn(),onAction:vi.fn(),buttons:{},assistant:{animatedSrc:'/a.gif',staticSrc:'/a.png',onOpen:vi.fn()},account:{onSwitchUser:vi.fn(),onSignOut:vi.fn()},locales:['en-US','fr-FR'],search:async()=>[{id:'result',label:'Result',href:'/result',plane:'customer'}],children:<h1>Content</h1>};}
it('shared controls own search/IME close, assistant callbacks and product locale choices',async()=>{
 const user=userEvent.setup(),props=fixture();render(<ThemeProvider><ProductShell {...props}/></ThemeProvider>);
 await user.click(screen.getByRole('button',{name:'AI assistant'}));expect(props.assistant.onOpen).toHaveBeenCalledOnce();expect(props.onNavigate).not.toHaveBeenCalled();
 await user.click(screen.getByRole('button',{name:'Search results'}));const input=screen.getByRole('combobox');await waitFor(()=>expect(input).toHaveFocus());await user.type(input,'query');await user.click(await screen.findByRole('option',{name:'Result'}));expect(props.onNavigate).toHaveBeenCalledWith('/result');await waitFor(()=>expect(screen.queryByRole('combobox')).not.toBeInTheDocument());
 await user.click(screen.getByRole('button',{name:'Search results'}));expect(screen.getByRole('combobox')).toBeInTheDocument();
 await user.keyboard('{Escape}');await waitFor(()=>expect(screen.queryByRole('combobox')).not.toBeInTheDocument());await user.click(screen.getByRole('button',{name:'Account menu'}));await user.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Language'}));expect(await screen.findByRole('radio',{name:/Fran/})).toBeInTheDocument();
});

it('consumes DS header, launcher and scope defaults without a duplicate header skin',async()=>{
 const user=userEvent.setup(),props=fixture();const {container}=render(<ThemeProvider><ProductShell {...props}/></ThemeProvider>);
 const header=container.querySelector('[data-slot="shell-header"]');expect(header).toHaveClass('h-header-md','bg-card','shadow-sticky');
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

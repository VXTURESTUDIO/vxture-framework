import { useTheme, useContentWidth } from '@vxture/design-system';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import { AppPreferencesProvider } from '../../packages/framework/src/shell/preferences-react';
import { createPreferenceAdapter, type DisplayPreferences } from '../../packages/framework/src/shell/preferences';
import { createPreferenceBootstrap } from '../../packages/framework/src/shell/preference-bootstrap';
const initial:DisplayPreferences={mode:'light',density:'default',fontSize:'default',locale:'en-US',contentWidth:'default'};
function Probe(){const t=useTheme(),w=useContentWidth();return <><button onClick={()=>t.setFontSize('large')}>{t.fontSize}</button><button onClick={()=>w.setValue('wide')}>{w.value}</button></>;}
it('persists only inside the host namespace and keeps width and typography in one snapshot',async()=>{
 const user=userEvent.setup(),storage=new Map<string,string>(),ready=vi.fn();
 const adapter=createPreferenceAdapter({namespace:'product:customer',locales:['en-US'],defaults:initial,storage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>{storage.set(key,value);}}});
 const view=render(<AppPreferencesProvider initial={initial} locales={['en-US']} adapter={adapter} onReady={ready}><Probe/></AppPreferencesProvider>);
 await user.click(screen.getAllByRole('button',{name:'default'})[0]!);
 await user.click(screen.getByRole('button',{name:'default'}));
 await waitFor(()=>expect(document.documentElement).toHaveClass('vx-font-large'));
 expect(JSON.parse(storage.get('product:customer')!)).toMatchObject({fontSize:'large',contentWidth:'wide'});
 expect([...storage.keys()]).toEqual(['product:customer']);expect(ready).toHaveBeenCalledOnce();
 view.unmount();adapter.dispose();
});
it('SSR bootstrap rejects namespace injection and tolerates blocked storage',()=>{
 expect(()=>createPreferenceBootstrap({namespace:'</script>',initial,locales:['en-US']})).toThrow();
 const storage=vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw Error('denied');});
 const cookie=vi.spyOn(document,'cookie','set');
 const script=createPreferenceBootstrap({namespace:'product:workforce',initial:{...initial,fontSize:'small',mode:'dark'},locales:['en-US']});
 new Function(script)();expect(document.documentElement).toHaveClass('dark','vx-font-small');expect(cookie).not.toHaveBeenCalled();storage.mockRestore();
});

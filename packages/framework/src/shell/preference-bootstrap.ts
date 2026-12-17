import { parseDisplayPreferences, type DisplayPreferences } from './preferences.js';
import { CONTENT_WIDTH_LIMITS } from '@vxture/design-system/server';
/** Pure SSR script; hosts choose a product/plane namespace and nonce policy. */
export function createPreferenceBootstrap(options:{namespace:string;initial:DisplayPreferences;locales:readonly string[]}):string {
  if(!/^[A-Za-z0-9][A-Za-z0-9:_.-]{0,255}$/.test(options.namespace))throw Error('Invalid preference namespace');
  const initial=parseDisplayPreferences(options.initial,options.locales);
  const encode=(value:unknown)=>JSON.stringify(value).replaceAll('<','\\u003c');
  return `(function(){var p=${encode(initial)};try{var s=JSON.parse(localStorage.getItem(${encode(options.namespace)})||'null');if(s&&['system','light','dark'].includes(s.mode)&&['compact','default','comfortable'].includes(s.density)&&['small','default','large'].includes(s.fontSize)&&['narrow','default','wide'].includes(s.contentWidth)&&${encode(options.locales)}.includes(s.locale))p=s;}catch(_){}var r=document.documentElement,d=p.mode==='dark'||p.mode==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';for(var c of Array.from(r.classList))if(/^(density-(compact|default|comfortable)|vx-font-(small|default|large))$/.test(c))r.classList.remove(c);r.classList.add('density-'+p.density,'vx-font-'+p.fontSize);r.dataset.vxFontSize=p.fontSize;r.style.setProperty('--vx-content-width-boot',${encode(CONTENT_WIDTH_LIMITS)}[p.contentWidth]+'px');})();`;
}

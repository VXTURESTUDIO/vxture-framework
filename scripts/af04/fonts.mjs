import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

/** Keep the isolated fixture self-contained; a 200 HTML fallback is not a font. */
export async function inlineFonts(css, directory) {
  const urls=[...new Set([...css.matchAll(/url\(([^)]+\.woff2?)\)/g)].map(m=>m[1]))];
  for(const url of urls){
    const path=url.replace(/^["']|["']$/g,'');
    const bytes=await readFile(resolve(directory,path));
    const mime=path.endsWith('.woff2')?'font/woff2':'font/woff';
    css=css.replaceAll(`url(${url})`,`url(data:${mime};base64,${bytes.toString('base64')})`);
  }
  return css;
}

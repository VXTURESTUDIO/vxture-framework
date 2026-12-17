async(page)=>{
 const checks=[],errors=[],consoleErrors=[],http=[],origin='http://127.0.0.1:4117';
 const fail=e=>errors.push(e.message),log=m=>{if(m.type()==='error')consoleErrors.push(m.text());},response=r=>{if(r.status()>=400)http.push({url:r.url(),status:r.status()});};
 page.on('pageerror',fail);page.on('console',log);page.on('response',response);
 const assert=(value,message)=>{if(!value)throw Error(message);},button=name=>page.getByRole('button',{name,exact:true}),input=page.getByRole('textbox',{name:'\u8f93\u5165\u6d88\u606f',exact:true});
 const routes=['/frame/overview','/frame/work/edit?record=plan','/frame/assistant','/operations/frame/config-general','/operations/frame/assistant','/operations/frame/integration/verification?workbench=models&check=atlas.chat'];
 const mode=async(label)=>{await page.getByRole('button',{name:/^\u786e\u8ba4\u6a21\u5f0f:/}).click();await page.getByRole('menuitemradio',{name:new RegExp('^'+label)}).click();await page.getByRole('menu').waitFor({state:'hidden'});};
 try{
  for(const width of [1868,390]){
   await page.setViewportSize({width,height:893});
   for(const route of routes){
    await page.goto(origin+route);await button('AI \u52a9\u624b').waitFor();
    if(!route.endsWith('/assistant'))await button('AI \u52a9\u624b').click();
    await input.waitFor();await page.getByRole('button',{name:/^\u786e\u8ba4\u6a21\u5f0f:/}).click();await page.getByRole('menuitemradio').first().waitFor();assert(await page.getByRole('menuitemradio').count()===3,'Missing mode '+route);await page.keyboard.press('Escape');
    await button('\u6280\u80fd').click();await page.getByRole('checkbox',{name:'\u4ea4\u4ed8\u6838\u5bf9',exact:true}).waitFor();assert(await page.getByRole('checkbox').count()===3,'Skill catalogue '+route);await page.keyboard.press('Escape');
    const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,panels:document.querySelectorAll('.vx-ai-panel').length,visible:[...document.querySelectorAll('.vx-ai-panel')].filter(n=>n.getBoundingClientRect().width>0).length,header:document.querySelector('.vx-product-shell>header').getBoundingClientRect().height,footers:document.querySelectorAll('.vx-product-shell footer').length,presentation:document.querySelector('[data-presentation]')?.getAttribute('data-presentation')??null,inspector:[...document.querySelectorAll('aside[aria-label="\u9a8c\u8bc1\u8fdb\u5c55"]')].some(el=>el.getBoundingClientRect().width>0)}));
    if(route.includes('/verification?')){assert(geometry.presentation==='page','Inspector must retain priority');if(width===390){const original=await input.elementHandle();await page.getByRole('radio',{name:'\u4e1a\u52a1\u4e0e\u8fdb\u5c55',exact:true}).click();const progress=page.getByRole('complementary',{name:'\u9a8c\u8bc1\u8fdb\u5c55',exact:true});await progress.waitFor();await progress.scrollIntoViewIfNeeded();geometry.inspector=true;assert(!await input.isVisible(),'Hidden conversation still interactive');await page.screenshot({path:'output/playwright/fw70-mobile-inspector.png',animations:'disabled'});await page.getByRole('radio',{name:'\u5c0f\u5f71\u52a9\u624b',exact:true}).click();assert(await input.evaluate((el,previous)=>el===previous,original),'Inspector switch remounted AI');}assert(geometry.inspector,'AI displaced verification inspector');}
    assert(!geometry.overflow&&geometry.panels===1&&geometry.visible===1&&geometry.header===48&&geometry.footers===0,route+JSON.stringify(geometry));checks.push({kind:'view',route,width,geometry,passed:true});
   }
  }
  await page.setViewportSize({width:1868,height:893});
  for(const route of ['/frame/overview','/frame/work/edit?record=plan','/frame/assistant','/operations/frame/assistant']){
   await page.goto(origin+route);await button('AI \u52a9\u624b').waitFor();if(!route.endsWith('/assistant'))await button('AI \u52a9\u624b').click();await input.waitFor();await button('\u65b0\u5efa\u5bf9\u8bdd').click();await mode('\u9010\u9879\u786e\u8ba4');
   await button('\u6280\u80fd').click();const clear=button('\u6e05\u9664\u9009\u62e9');if(await clear.count())await clear.click();await page.getByRole('checkbox',{name:'\u4ea4\u4ed8\u6838\u5bf9',exact:true}).click();await page.keyboard.press('Escape');
   await input.fill('FW70 local delivery check');await button('\u53d1\u9001').click();await button('\u786e\u8ba4').waitFor({timeout:20000});assert(await button('\u6280\u80fd').isDisabled(),'Option lock');await button('\u786e\u8ba4').click();await page.locator('.vx-ai-run').getByText('\u5df2\u5b8c\u6210',{exact:true}).waitFor({timeout:20000});await page.locator('.vx-ai-transcript').getByText(/\u6838\u5bf9\u4ea4\u4ed8\u8303\u56f4\u548c\u5b8c\u6210\u6761\u4ef6/).waitFor();checks.push({kind:'execution',route,policy:'ask_always',skills:['checklist'],passed:true});
  }
  await page.screenshot({path:'output/playwright/fw70-employee-result.png',animations:'disabled'});
  assert(!errors.length&&!consoleErrors.length&&!http.length,JSON.stringify({errors,consoleErrors,http}));return {passed:true,checks,errors,consoleErrors,http,scope:'Local development sample; dual-plane controls and four host presentations, no real platform or production model'};
 }finally{page.off('pageerror',fail);page.off('console',log);page.off('response',response);}
}

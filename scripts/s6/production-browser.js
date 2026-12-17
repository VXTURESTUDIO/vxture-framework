async(page)=>{
 const origin='http://127.0.0.1:4127',checks=[],errors=[],consoleErrors=[],http=[],devCalls=[];
 const error=e=>errors.push(String(e)),log=m=>{if(m.type()==='error')consoleErrors.push(m.text());},response=r=>{if(r.status()>=400)http.push({url:r.url(),status:r.status()});},request=r=>{if(/\/api\/(?:operations\/)?dev\//.test(r.url()))devCalls.push(r.url());};
 page.on('pageerror',error);page.on('console',log);page.on('response',response);page.on('request',request);
 try{
  for(const width of [1868,390]){await page.setViewportSize({width,height:893});for(const route of ['/overview','/operations/overview','/components','/ai']){
   const r=await page.goto(origin+route,{waitUntil:'networkidle'});await page.locator(route==='/ai'?'.vx-ai-panel':'main').waitFor();await page.evaluate(()=>document.fonts.ready);
   const geometry=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,navigator:!!document.getElementById('vxf-dev-navigator'),styled:!!getComputedStyle(document.documentElement).getPropertyValue('--background').trim(),header:document.querySelector('.vx-product-shell>header')?.getBoundingClientRect().height,footers:document.querySelectorAll('.vx-product-shell footer').length}));
   const passed=r.status()===200&&!geometry.overflow&&!geometry.navigator&&geometry.styled&&geometry.footers===0;checks.push({width,route,...geometry,passed});if(!passed)throw Error(JSON.stringify(checks.at(-1)));
   if(route==='/components'||route==='/overview')await page.screenshot({path:'output/playwright/s6/packed-'+route.slice(1)+'-'+width+'.png'});
  }}
  await page.goto(origin+'/frame/landing',{waitUntil:'networkidle'});checks.push({id:'development-frame-not-mounted-in-production',passed:await page.locator('.vxf-gate-page,.vx-product-shell').count()===0});
  if(devCalls.length)throw Error('Production host requested development API: '+devCalls);
  return {checks,errors,consoleErrors,http,devCalls,passed:checks.every(c=>c.passed)&&!errors.length&&!consoleErrors.length&&!http.length};
 }finally{page.off('pageerror',error);page.off('console',log);page.off('response',response);page.off('request',request);}
}

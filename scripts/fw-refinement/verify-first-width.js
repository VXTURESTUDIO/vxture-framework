async (page) => {
 const origin='http://127.0.0.1:4117',key='frame:display';
 const original=await page.evaluate(key=>localStorage.getItem(key),key);
 let probe;
 try{
  await page.evaluate(({key,original})=>{const p=original?JSON.parse(original):{mode:'light',density:'default',fontSize:'default',locale:'zh-CN'};localStorage.setItem(key,JSON.stringify({...p,contentWidth:'wide'}));},{key,original});
  probe=await page.context().newPage();await probe.setViewportSize({width:2440,height:893});
  await probe.addInitScript(()=>{window.__widthReadings=[];const observe=()=>{const node=document.querySelector('.vx-shell-content');if(!node)return;const style=getComputedStyle(node),width=node.getBoundingClientRect().width;if(style.maxWidth==='none'||width===0)return;const last=window.__widthReadings.at(-1);if(!last||last.width!==width||last.attribute!==node.getAttribute('data-content-width'))window.__widthReadings.push({width,attribute:node.getAttribute('data-content-width'),boot:document.documentElement.style.getPropertyValue('--vx-content-width-boot')});};new MutationObserver(observe).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['style','data-content-width']});});
  await probe.goto(origin+'/frame/overview',{waitUntil:'networkidle',timeout:90000});await probe.locator('.vx-shell-content[data-content-width=wide]').waitFor();
  const readings=await probe.evaluate(()=>window.__widthReadings),actual=await probe.locator('.vx-shell-content').evaluate(n=>n.getBoundingClientRect().width);
  if(actual!==1920||!readings.length||readings.some(r=>r.width!==1920))throw Error('First width changed: '+JSON.stringify({actual,readings}));
  return {viewport:2440,readings,actual,passed:true};
 }finally{if(probe)await probe.close();await page.evaluate(({key,original})=>{if(original===null)localStorage.removeItem(key);else localStorage.setItem(key,original);},{key,original});}
}
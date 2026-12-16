async(page)=>{
 const checks=[],errors=[],handler=e=>errors.push(String(e));page.on('pageerror',handler);
 try{
  await page.setViewportSize({width:1868,height:893});
  await page.goto('http://127.0.0.1:4117/operations/frame/capabilities',{waitUntil:'networkidle'});
  const row=page.getByRole('row').filter({has:page.getByRole('button',{name:'\u5de5\u4f5c\u6267\u884c',exact:true})});await row.getByRole('button',{name:'\u914d\u7f6e\u80fd\u529b'}).click();
  await page.getByRole('combobox',{name:'\u542f\u7528\u5de5\u4f5c\u6267\u884c'}).waitFor();
  if(!page.url().includes('capability=work-execution'))throw Error('Capability configuration destination lost');
  if(await page.getByRole('textbox',{name:'\u5de5\u4f5c\u5f15\u5bfc\u8bf4\u660e'}).count())throw Error('Unrelated settings not filtered');
  checks.push({name:'capability-to-focused-configuration',passed:true});
  await page.goto('http://127.0.0.1:4117/frame/activity',{waitUntil:'networkidle'});
  const first=page.locator('main button').filter({hasText:'\u628a\u672c\u5468\u8ba1\u5212\u62c6\u6210\u4eca\u5929\u7684\u884c\u52a8'}).first();await first.click();await page.waitForURL(url=>url.searchParams.get('record')==='plan');
  if(!page.url().includes('record=plan'))throw Error('Activity lost record identity');checks.push({name:'activity-to-same-work-record',passed:true});
  await page.goto('http://127.0.0.1:4117/operations/frame/help',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'\u5185\u5bb9\u8349\u7a3f\u3001\u53d1\u5e03\u4e0e\u6062\u590d'}).click();await page.getByRole('button',{name:'\u7ba1\u7406\u4ea7\u54c1\u5185\u5bb9'}).click();await page.waitForURL('**/operations/frame/content');
  if(!page.url().endsWith('/operations/frame/content'))throw Error('Help destination invalid');checks.push({name:'help-article-to-content',passed:true});
  await page.goto('http://127.0.0.1:4117/operations/frame/overview?scenario=denied',{waitUntil:'networkidle'});await page.getByText('\u65e0\u67e5\u770b\u6743\u9650',{exact:true}).first().waitFor();
  const values=await page.getByRole('group',{name:'\u8fd0\u8425\u5173\u952e\u6307\u6807'}).getByRole('link').allTextContents();if(values.some(v=>v.trim()!=='\u2014'))throw Error('Denied source leaked numbers');checks.push({name:'overview-denied-no-data',passed:true});
  await page.goto('http://127.0.0.1:4117/operations/frame/runtime',{waitUntil:'networkidle'});const unknown=await page.getByText('\u5c1a\u672a\u89c2\u6d4b',{exact:true}).count();if(unknown!==5)throw Error('External health fabricated');checks.push({name:'runtime-independent-probes',unknown,passed:true});
  await page.goto('http://127.0.0.1:4117/operations/frame/overview',{waitUntil:'networkidle'});
  return {checks,errors,passed:errors.length===0};
 }finally{page.off('pageerror',handler);}
}
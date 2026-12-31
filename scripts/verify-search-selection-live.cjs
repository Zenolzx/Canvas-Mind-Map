const { chromium }=require('./lib/browser.cjs').requireTooling('Search selection');
const path=require('node:path');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9237');
 try {
  const page=browser.contexts()[0].pages().find(p=>p.url().includes('index.html'));
  page.setDefaultTimeout(6000);
  await page.evaluate(async base=>{
   if(app.vault.adapter.getBasePath()!==base)throw Error('Test vault required');
   const plugin=app.plugins.plugins['canvas-mind-map'];
   const file=await app.vault.create('Search-check-'+Date.now()+'.md','# Root\n## Same\nBody A\n## Same\nBody B\n');
   await plugin.openOrganic(file);
   const v=window.searchCheck=app.workspace.getLeavesOfType('canvas-mind-map-organic').find(l=>l.view.file===file).view;
   v.contentEl.setAttribute('data-search-check','true');
   await v.toggleWriting();v.openSearch();
  },path.resolve('tmp/obsidian-writing-live'));
  const view=page.locator('[data-search-check=true]:visible');
  const input=view.locator('.cmm-organic-search input');
  await input.fill('Same');
  const check=body=>page.waitForFunction(body=>{
   const v=window.searchCheck,s=v.interaction.search;
   return s.current===v.state.selectedNode && s.current===v.writing.selected && v.writing.editor.raw.includes(body);
  },body);
  await check('Body A');
  await view.getByRole('button',{name:/下一项|Next result/}).click();
  await check('Body B');
  await input.press('Escape');
  await page.evaluate(async()=>{
   const v=window.searchCheck;
   await app.vault.process(v.file,text=>text.replace('## Same\nBody B','## Renamed\nBody B'));
   if(!v.settings().autoRefresh)await v.refresh();
  });
  await page.waitForFunction(()=>{
   const v=window.searchCheck;
   return v.writing.document.sections.get(v.state.selectedNode)?.headingText==='Renamed' && v.writing.editor.raw.includes('Body B');
  });
  console.log('PASS live Obsidian search, rename, auto-refresh:',await page.evaluate(()=>window.searchCheck.settings().autoRefresh));
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

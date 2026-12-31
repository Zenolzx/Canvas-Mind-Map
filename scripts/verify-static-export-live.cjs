const { chromium }=require('./lib/browser.cjs').requireTooling('Static export');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9237');
 try {
  const page=browser.contexts()[0].pages().find(p=>p.url().includes('index.html'));
  page.setDefaultTimeout(5000);
  const name=await page.evaluate(async base=>{
   if(app.vault.adapter.getBasePath()!==base)throw Error('Test vault required');
   const f=await app.vault.create('Export-check-'+Date.now()+'.md','# Root\n## Parent\n### Child\n## Other\n## Last');
   await app.plugins.plugins['canvas-mind-map'].openOrganic(f);
   const v=app.workspace.getLeavesOfType('canvas-mind-map-organic').find(l=>l.view.file===f).view;
   await v.toggleBranch(v.model.nodes.find(n=>n.title==='Parent').id);
   return f.basename+'-mind-map';
  },path.resolve('tmp/obsidian-writing-live'));
  for(const format of ['svg','png'])for(const marked of [false,true]){
   await page.getByRole('button',{name:/^(导出|Export)$/}).click();
   const dialog=page.locator('.cmm-export-dialog');
   await dialog.locator('select').first().selectOption(format);
   await dialog.locator('select').last().selectOption('all');
   assert.equal(await dialog.locator('.cmm-organic-toggle').count(),0);
   if(marked){
    await dialog.getByRole('checkbox',{name:/保留折叠箭头|Include fold arrows/}).check();
    assert.equal(await dialog.locator('.cmm-organic-toggle').count(),2);
   }
   await dialog.locator('.mod-cta').click();
   await dialog.waitFor({state:'detached'});
   const file=name+(marked?'-1':'')+'.'+format;
   const result=await page.evaluate(async file=>{
    const f=app.vault.getAbstractFileByPath(file);
    if(file.endsWith('svg')){
     const s=await app.vault.read(f);
     const doc=new DOMParser().parseFromString(s,'image/svg+xml');
     return ['[data-node-id]','[data-child-id]','.cmm-organic-toggle','[tabindex],[role=button]'].map(q=>doc.querySelectorAll(q).length);
    }
    const bitmap=await createImageBitmap(new Blob([await app.vault.readBinary(f)],{type:'image/png'}));
    return [bitmap.width,bitmap.height];
   },file);
   if(format==='svg')assert.deepEqual(result,[5,4,marked?2:0,0]);
   else assert.ok(result.every(n=>n>0));
   console.log(file,result);
  }
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

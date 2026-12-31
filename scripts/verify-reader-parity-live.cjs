const { chromium } = require('./lib/browser.cjs').requireTooling('Reader parity');
const assert = require('node:assert/strict');
const path = require('node:path');
(async()=>{
 const browser=await chromium.connectOverCDP('http://127.0.0.1:9237');
 try {
  const page=browser.contexts()[0].pages().find(p=>p.url().includes('index.html'));
  page.on('pageerror',error=>console.error(error.message));
  const base=path.resolve('tmp/obsidian-writing-live');
  const result=await page.evaluate(async base=>{
   if(app.vault.adapter.getBasePath()!==base)throw Error('Test vault required');
   const file=await app.vault.create('Reader-parity-'+Date.now()+'.md','# Example\n\n## Math\n\nBracket \\[x^2\\]\n\nDollar $x^2$\n\n## Other\n\nText');
   const leaf=app.workspace.getLeaf('tab');
   await leaf.openFile(file,{state:{mode:'preview'}});
   const wait=()=>new Promise(resolve=>setTimeout(resolve,800));
   const inspect=el=>({math:el.querySelectorAll('mjx-container').length,bracket:el.textContent.includes('[x^2')});
   await wait();
   const native=inspect(leaf.view.contentEl.querySelector('.markdown-preview-view'));
   await app.plugins.plugins['canvas-mind-map'].openOrganic(file);
   const v=app.workspace.getLeavesOfType('canvas-mind-map-organic').find(l=>l.view.file===file).view;
   v.readSection(v.model.nodes.find(n=>n.title==='Math').id);
   await wait();
   const reader=inspect(v.readerPane);
   await v.toggleWriting();
   await app.vault.trash(file,false);
   await wait();
   return {native,reader,blocked:!!v.contentEl.querySelector('.cmm-source-recovery')&&!v.svg.clientWidth&&!await v.writing.editor.flush()};
  },base);
  console.log(result);
  assert.equal(result.native.math,1);
  assert.deepEqual(result.native,result.reader);
  assert.ok(result.blocked);
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

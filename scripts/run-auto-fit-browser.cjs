const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('./lib/browser.cjs').requireTooling('Auto-fit browser');
const {launchOptions}=require('./lib/browser.cjs');
(async()=>{const browser=await chromium.launch(launchOptions());try{
 for(const kind of ['composer','writing']) {
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve(`tmp/${kind}-browser/index.html`)).href);
  await page.waitForFunction(kind=>kind==='composer'?window.ready:window.testDone||window.testError,kind);
  await page.evaluate(async kind=>{
   const v=kind==='composer'?window.composerTest.view:window.writingTest.view;window.autoFitView=v;
   if(kind==='writing'){if(v.isWriting)await v.toggleWriting();v.readerVisible=false;v.applySplit();}
   v.outlineVisible=false;kind==='composer'?v.render():v.draw();
   kind==='composer'?v.fit():v.resumeAutoFit();
  },kind);
  const settle=()=>page.evaluate(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);});
  const check=async()=>assert.equal(await page.evaluate(()=>{
   const v=window.autoFitView,{bounds:b}=v.result,p=v.viewport,w=v.svg.clientWidth,h=v.svg.clientHeight;
   return b.x*p.scale+p.offset.x>=-.5&&b.y*p.scale+p.offset.y>=-.5&&(b.x+b.width)*p.scale+p.offset.x<=w+.5&&(b.y+b.height)*p.scale+p.offset.y<=h+.5;
  }),true,`${kind}: auto fit must contain the entire map`);
  await page.setViewportSize({width:1050,height:800});await settle();await check();
  await page.evaluate(()=>window.autoFitView.zoom(1.5));
  const scale=await page.evaluate(()=>window.autoFitView.viewport.scale);
  await page.setViewportSize({width:1250,height:850});await settle();
  assert.equal(await page.evaluate(()=>window.autoFitView.viewport.scale),scale,`${kind}: manual zoom survives resize`);
  assert.equal(await page.evaluate(()=>window.autoFitView.fitPolicy.enabled),false);
  await page.evaluate(kind=>{const v=window.autoFitView;kind==='composer'?v.fit():v.resumeAutoFit();},kind);
  await page.setViewportSize({width:1100,height:780});await settle();await check();
  assert.equal(await page.evaluate(()=>window.autoFitView.getState().autoFit),true,'workspace saves follow mode');
  await page.evaluate(kind=>{
   const v=window.autoFitView;
   if(kind==='composer') {
    v.draft.selection=v.draft.root.id;v.draft.selections=[];v.draft.focusNode=null;v.draft.mode='structured';
    v.draft.root.children=Array.from({length:56},(_,i)=>({id:'long-'+i,title:'Section '+(i+1),body:'Body',children:[],type:'heading',collapsed:false,metadata:{}}));
    v.draft.layout='organic-horizontal';v.render();v.fit();
   } else {
    const root={...v.model.nodes[0],parentId:undefined,depth:0,children:Array.from({length:56},(_,i)=>'long-'+i)};
    const child=v.model.nodes.find(n=>n.depth>0);
    v.model={...v.model,rootId:root.id,nodes:[root,...root.children.map((id,i)=>({...child,id,key:id,title:'Section '+(i+1),parentId:root.id,depth:1,children:[]}))]};
    v.state.selectedNode=null;v.state.focusNode=null;v.state.layout='organic-horizontal';v.collapsed.clear();v.layoutEpoch++;v.interaction.update(v.model);v.draw();v.resumeAutoFit();
   }
  },kind);
  await settle();await check();
  const hint=page.locator('.cmm-readability-hint');
  assert.equal(await hint.isVisible(),true,`${kind}: long overview offers readable navigation`);
  await page.screenshot({path:`tmp/${kind}-long-overview.png`});
  await hint.locator('button').first().click();await settle();
  assert.equal(await hint.isVisible(),false,'reading dismisses overview guidance');
  await page.screenshot({path:`tmp/${kind}-long-reading.png`});
  assert.equal(await page.evaluate(()=>window.autoFitView.fitPolicy.enabled),false,'reading takes camera ownership');
  const readingScale=await page.evaluate(()=>window.autoFitView.viewport.scale);
  assert.ok(readingScale>.5,'reading restores usable type size');
  await page.setViewportSize({width:1250,height:830});await settle();
  assert.equal(await page.evaluate(()=>window.autoFitView.viewport.scale),readingScale,'reading survives pane resize');
  await page.evaluate(kind=>{const v=window.autoFitView;kind==='composer'?v.fit():v.resumeAutoFit();},kind);await settle();
  await hint.locator('button').nth(1).click();await settle();
  assert.equal(await page.evaluate(()=>window.autoFitView.outlineVisible),true);
  assert.equal(await hint.isVisible(),false,'outline hides overview guidance');
  assert.deepEqual(errors,[]);await page.close();
 }
 console.log('PASS auto-fit: Organic and Composer resize containment, manual zoom ownership, explicit resume, saved mode and long-document readable/outline actions');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

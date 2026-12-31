const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {launchOptions,requireTooling} = require('./lib/browser.cjs');
const {chromium} = requireTooling('Pane geometry');
(async () => {
 const browser = await chromium.launch(launchOptions());
 try {
  for (const count of [10,100,500]) {
   const page = await browser.newPage({viewport:{width:1440,height:900}, reducedMotion:'reduce'});
   page.setDefaultTimeout(4500);
   const errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL('tmp/composer-browser/index.html').href);
   await page.waitForFunction(()=>window.ready);
   if(count===10){
    await page.evaluate(async()=>{
     const v=window.organic=await window.composerTest.openOrganic('# Root\n## Same\nBody A\n## Same\nBody B\n','Duplicate');
     v.readerVisible=true;v.applySplit();v.openSearch();
    });
    const input=page.locator('.cmm-organic-search input');
    await input.fill('Same');
    await page.getByRole('button',{name:'Next result'}).click();
    assert.match(await page.locator('.cmm-organic-reader').textContent(),/Body B/);
    await page.getByRole('button',{name:'Previous result'}).click();
    assert.match(await page.locator('.cmm-organic-reader').textContent(),/Body A/);
    await input.press('Escape');
    await page.evaluate(async()=>{await window.organic.toggleWriting();window.organic.openSearch();});
    await input.fill('Same');
    const check=async(index,body)=>{
     await page.waitForFunction(({index,body})=>{
      const v=window.organic,s=v.interaction.search;
      return s.index===index && v.state.selectedNode===s.current && v.writing.selected===s.current &&
       v.writing.editor.raw.includes(body) && v.scene.querySelector('.is-selected')?.dataset.nodeId===s.current;
     },{index,body});
    };
    await check(0,'Body A');
    await input.press('Enter');await check(1,'Body B');
    assert.ok(await input.evaluate(el=>el===document.activeElement));
    await input.press('Shift+Enter');await check(0,'Body A');
    await page.getByRole('button',{name:'Next result'}).click();await check(1,'Body B');
    await page.locator('.cmm-search-results button').first().click();await check(0,'Body A');
    await page.locator('.cmm-search-results button').last().click();await check(1,'Body B');
    await input.press('Escape');
    await page.evaluate(async()=>{
     const v=window.organic,files=window.composerTest.contents;
     const anchor=()=>{const n=v.result.nodes.find(n=>n.id===v.state.selectedNode);return [n.x*v.scale+v.offset.x,n.y*v.scale+v.offset.y,v.scale];};
     const initial=anchor();
     files.set(v.file.path,files.get(v.file.path).replace('## Same\nBody B','## Renamed\nBody B'));
     await v.writing.externalChange();
     if(anchor().some((value,i)=>Math.abs(value-initial[i])>1))throw Error('External rename moved chapter');
     if(v.writing.document.sections.get(v.state.selectedNode)?.headingText!=='Renamed'||!v.writing.editor.raw.includes('Body B'))throw Error('External rename lost selection');
    });
    await page.evaluate(async()=>{
     const v=window.organic;
     window.composerTest.contents.set(v.file.path,'# Root\n## Other\nChanged\n## Other\nChanged');
     await v.writing.externalChange();
     if(!v.toolbar.searching || v.writing.editor.raw.includes('Body B'))throw Error('Missing relocation prompt');
    });
    console.log('PASS duplicate heading search and external rename');
    await page.reload();await page.waitForFunction(()=>window.ready);
    await page.evaluate(async()=>{
     const v=await window.composerTest.openOrganic('# Root\n## Parent\n### Child beyond the right edge of the map\n## Other','Expand');
     await v.toggleWriting();
     v.state.layout='organic-horizontal';v.draw();
     const parent=v.model.nodes.find(n=>n.title==='Parent').id;
     await v.toggleBranch(parent);v.resumeAutoFit();
     const zoom=v.scale;
     await v.toggleBranch(parent);
     const child=v.result.nodes.find(n=>n.title.startsWith('Child beyond'));
     const x=child.x*v.scale+v.offset.x;
     if(x<0 || x+child.width*v.scale>v.svg.clientWidth+0.1 || v.scale!==zoom)throw Error('Expansion clipped or zoom changed');
     const offset={...v.offset};
     await v.toggleBranch(parent);await v.toggleBranch(parent);
     if(Math.hypot(offset.x-v.offset.x,offset.y-v.offset.y)>0.1)throw Error('Expansion drift');
    });
    console.log('PASS fit then expand in edit mode, stable zoom and repeat position');
    await page.reload();await page.waitForFunction(()=>window.ready);
   }
   await page.evaluate(async count=>{
    const source = '# Notebook\n'+Array.from({length:count},(_,i)=>'## Chapter '+i+'\n\nText '+i+'\n').join('\n');
    const v=window.organic=await window.composerTest.openOrganic(source);
    v.contentEl.dataset.cmmAppearance='ink';
    v.contentEl.dataset.cmmMaterial='paper';
    v.fit();
   },count);
   const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   await settle();
   if(count===10){
    const target=page.locator('[role=link][aria-label="Chapter 4"]');
    await target.click();
    assert.equal(await page.locator('.cmm-organic-reader').isVisible(),false);
    await target.dblclick();
    await page.locator('.cmm-organic-reader').waitFor();
    assert.match(await page.locator('.cmm-organic-reader').textContent(),/Text 4/);
   } else {
    const outline=page.getByRole('button',{name:'Outline',exact:true});
    await outline.click();
    await page.evaluate(()=>{const v=window.organic;v.readSection(v.model.nodes.at(-2).id);});
    await settle();
    assert.ok(await page.evaluate(()=>{
     const v=window.organic, list=v.outline.element.getBoundingClientRect(),reader=v.readerPane.getBoundingClientRect();
     return v.outline.element.parentElement===v.svg.parentElement && list.height>500 && reader.height>500 && list.right<=reader.left;
    }),'outline shares the map slot on first split');
    await outline.click();await settle();
   }
   for(const width of [1440,1200,1024,900,720,480,360]) {
    await page.setViewportSize({width,height:800});await settle();
    const state=await page.evaluate(()=>{
     const v=window.organic,map=v.svg.getBoundingClientRect(),panel=v.readerPane.getBoundingClientRect();
     const n=v.result.nodes.find(n=>n.id===v.state.selectedNode);
     const box=[...v.scene.querySelectorAll('[data-node-id]')].find(el=>el.dataset.nodeId===n.id).querySelector('rect').getBoundingClientRect();
     return {visible:box.x>=map.x-1&&box.y>=map.y-1&&box.right<=map.right+1&&box.bottom<=map.bottom+1,
      font:n.fontSize*v.scale, map:map.toJSON(), panel:panel.toJSON()};
    });
    assert.ok(state.visible&&state.font>=11.99,JSON.stringify(state));
    assert.ok(width<=720?state.map.bottom<=state.panel.y:state.map.right<=state.panel.x);
   }
   const divider=page.locator('.cmm-writing-divider');
   const height=()=>page.locator('.cmm-writing-map').evaluate(el=>el.clientHeight);
   const initial=await height();await divider.press('ArrowDown');await settle();assert.ok(await height()>initial);
   await divider.dblclick();await settle();assert.equal(await height(),initial);
   await page.evaluate(async()=>{const v=window.organic;await v.toggleWriting();});
   await settle();
   assert.ok(await page.locator('.cmm-writing-editor').isVisible());
   assert.ok(await page.evaluate(()=>{const v=window.organic;return v.svg.getBoundingClientRect().bottom<=v.editorPane.getBoundingClientRect().top;}));
   if(count===10){
    await page.setViewportSize({width:1240,height:820});await settle();
    const report=await page.evaluate(async()=>{
     const v=window.organic,w=v.writing,root=v.model.rootId;
     const id=v.model.nodes.find(n=>n.title==='Chapter 4').id;
     await v.toggleBranch(root);
     if(v.state.selectedNode!==root || !v.collapsed.has(root))throw Error('Hidden selection after collapse');
     await v.toggleBranch(root);
     const start=performance.now();
     if(!await w.execute({type:'promote',nodeId:id}))throw Error('Promotion failed');
     const visible=()=>{
      const n=v.result.nodes.find(n=>n.id===id);
      if(!n)return false;
      const x=n.x*v.scale+v.offset.x,y=n.y*v.scale+v.offset.y;
      return x>=-1 && y>=-1 && x+n.width*v.scale<=v.svg.clientWidth+1 && y+n.height*v.scale<=v.svg.clientHeight+1;
     };
     if(!visible())throw Error('Promotion outside map');
     await w.history('undo');
     if(v.state.selectedNode!==id || !w.editor.raw.includes('Text 4') || !visible())throw Error('Undo lost chapter');
     const elapsed=performance.now()-start;
     v.sourceDeleted(v.file.path);
     if(await w.execute({type:'rename',nodeId:id,title:'invalid'}))throw Error('Write after deletion');
     return elapsed;
    });
    console.log('Promotion and undo (ms)',report);
    assert.ok(await page.locator('.cmm-source-recovery').isVisible());
    assert.equal(await page.locator('.cmm-writing-split').isVisible(),false);
   }
   assert.deepEqual(errors,[]);await page.close();
   console.log('PASS reader and writing panes, '+count+' chapters');
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

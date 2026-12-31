const {launchOptions,requireTooling}=require('./lib/browser.cjs');
const {chromium}=requireTooling('Interaction timing');
const {pathToFileURL}=require('node:url');
(async()=>{
 const browser=await chromium.launch(launchOptions());
 try {
  for(const count of [10,500]){
   const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
   await page.goto(pathToFileURL('tmp/composer-browser/index.html').href);
   await page.waitForFunction(()=>window.ready);
   const report=await page.evaluate(async count=>{
    const v=await window.composerTest.openOrganic('# Root\n'+Array.from({length:count},(_,i)=>'## Chapter '+i+'\n\nBody\n').join(''));
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const timings={};
    const run=async(name,action)=>{
     const samples=[];
     for(let i=0;i<6;i++){
      await frame();
      const start=performance.now();
      await action(i); await frame();
      samples.push(Math.round(performance.now()-start));
     }
     samples.sort((a,b)=>a-b);
     timings[name]={median:(samples[2]+samples[3])/2,max:samples[5],over33ms:samples.filter(n=>n>33).length};
    };
    await run('fold',()=>v.toggleBranch(v.model.rootId));
    await run('pan',i=>v.dragPan(i%2?10:-10,0));
    await run('search',i=>{v.interaction.search.update(v.model,'Chapter '+i);v.searchJump();});
    v.clearSearch();
    await v.toggleWriting();
    await run('write',async i=>{
     if(!await v.writing.execute({type:'rename',nodeId:v.writing.document.order[1],title:'Updated '+i}))throw Error('Rename failed');
    });
    if(v.scene.getAnimations({subtree:true}).length)throw Error('Unexpected animation');
    return timings;
   },count);
   console.log(count,JSON.stringify(report));await page.close();
  }
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

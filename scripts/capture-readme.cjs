// Run after verify-composer-browser.cjs. GIF encoding needs Python 3 and Pillow.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {launchOptions,requireTooling}=require('./lib/browser.cjs');
const {chromium}=requireTooling('README');
(async()=>{
 const browser=await chromium.launch(launchOptions());
 try {
  for(const lang of ['zh-CN','en']){
   const zh=lang==='zh-CN',out='docs/images/',dir='tmp/readme-'+lang;
   fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(out,{recursive:true});
   const titles=zh?['从灵感到作品','捕捉灵感','街角的旧书店','雨天的来客','寻找主线','谁在等这家店开门','三个清晨','写出初稿','从一个动作开始','补上声音和气味','修改与投稿','删掉重复的解释','读给朋友听']:
    ['From spark to story','Collect scenes','The corner bookshop','Visitors in the rain','Find the thread','Who waits outside?','Three mornings','Draft the story','Open with an action','Add sound and scent','Revise and share','Cut repeated details','Read to a friend'];
   const bodies=zh?['每天早上七点，我经过那家旧书店。门口总有一个人，比店主到得更早。','卷帘门还没升起，台阶上已经放着一把湿伞。\n\n连续三个清晨，我看见同一个老人站在门外。他从不买书，却记得每一批旧书到店的日子。\n\n第三天，我终于走过去，问他在等什么。','“我在找一本书。”他从口袋里掏出一张折了四折的纸。','把结尾读给朋友听。他问我，那把湿伞后来去了哪里？']:
   ['At seven every morning I pass the bookshop. Someone always gets there before the owner.','Before the shutter rolls up, a wet umbrella is already resting on the step.\n\nFor three mornings I have seen the same man waiting outside. He never buys a book, yet he knows when every new box arrives.\n\nOn the third morning, I ask what he is waiting for.','“A book,” he says, unfolding a piece of paper from his coat pocket.','I read the ending to a friend. She asks what became of the umbrella.'];
   const ideas=zh?['录下卷帘门升起的声音','问店主第一本书卖给了谁','旧书里的手写留言']:['Record the shutter opening','Ask about the first sale','A note in the margin'];
   const page=await browser.newPage({viewport:{width:1280,height:760},reducedMotion:'reduce'});
   page.setDefaultTimeout(5000);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(pathToFileURL(path.resolve('tmp/composer-browser/index.html')).href+'?lang='+lang);
   await page.waitForFunction(()=>window.ready);
   await page.evaluate(({titles,bodies,ideas})=>{
    const v=window.composerTest.view;
    const make=(title,children=[],body='')=>({id:crypto.randomUUID(),title,type:'heading',body,children});
    v.draft.root.title=titles[0];
    v.draft.root.children=[1,4,7,10].map((i,k)=>make(titles[i],[make(titles[i+1]),make(titles[i+2])],bodies[k]));
    v.draft.unsorted=ideas.map(s=>make(s));
    v.draft.selection=v.draft.root.children[1].id;v.draft.selections=[v.draft.selection];
    v.render();v.fit();
   },{titles,bodies,ideas});
   const node=i=>page.locator('.cmm-organic-node [role=link][aria-label="'+titles[i]+'"]');
   const still=async name=>{await page.waitForTimeout(800);await page.screenshot({path:out+name+'-'+lang+'.png'});};
   let frames=[];
   const snap=async(duration=650)=>{
    await page.waitForTimeout(140);
    await page.screenshot({path:dir+'/'+frames.length+'.png'});frames.push(duration);
   };
   function encode(name){
    const target=out+name+'-'+lang+'.gif';
    execFileSync('python',['-c',`from PIL import Image
import sys,json
d=json.loads(sys.argv[2])
images=[Image.open(sys.argv[1]+'/'+str(i)+'.png').convert('RGB').resize((1000,594),Image.Resampling.LANCZOS).quantize(128,dither=Image.Dither.NONE) for i in range(len(d))]
images[0].save(sys.argv[3],save_all=True,append_images=images[1:],duration=d,loop=0,optimize=True)`,dir,JSON.stringify(frames),target]);
    assert.ok(fs.statSync(target).size<5*1024*1024);frames=[];
   }
   const modes=page.locator('.cmm-workspace-modes button');
   await modes.nth(1).click();await still('overview');
   await page.evaluate(()=>window.composerTest.applyPreset('slate','paper'));await still('writing');
   await page.setViewportSize({width:560,height:820});await still('narrow');
   await page.setViewportSize({width:1280,height:760});
   await page.evaluate(()=>window.composerTest.applyPreset('ink','paper'));
   await modes.first().click();await page.locator('.cmm-composer-ideas-entry').click();await still('ideas');
   await page.locator('.cmm-composer-inbox-header button').click();
   await page.locator('.cmm-canvas-zoom button').last().click();
   await snap(1000);await node(12).hover();await snap();
   const a=await node(12).boundingBox(),b=await node(7).boundingBox();
   await page.mouse.down();
   for(const t of [.15,.4,.65,.85,1]){
    await page.mouse.move(a.x+a.width/2+(b.x+b.width/2-a.x-a.width/2)*t,a.y+a.height/2+(b.y+b.height/2-a.y-a.height/2)*t,{steps:3});
    await snap(t===1?1000:250);
   }
   await page.mouse.up();await page.mouse.move(10,10);await snap(1700);
   assert.equal(await page.evaluate(()=>window.composerTest.view.draft.root.children[2].children.length),3);
   encode('move');
   await node(7).click();await page.keyboard.press('Tab');await snap();
   const input=page.locator('.cmm-composer-title-input');
   const title=zh?'口袋里的纸条':'The folded note';
   await input.fill(title.slice(0,3));await snap(450);await input.fill(title);await snap();
   await input.press('Enter');await snap();
   await modes.nth(1).click();await snap();
   const body=page.locator('.cmm-composer-body textarea');
   await body.fill(bodies[2].split(zh?'他':'unfolding')[0]);await snap(800);
   await body.fill(bodies[2]);await snap(1800);encode('draft');
   const md='# '+titles[0]+'\n\n'+[1,4,7,10].map((i,k)=>'## '+titles[i]+'\n\n'+bodies[k]+'\n\n### '+titles[i+1]+'\n\n### '+titles[i+2]).join('\n\n');
   await page.evaluate(async({md,name})=>{
    const v=window.reader=await window.composerTest.openOrganic(md,name);
    v.contentEl.dataset.cmmAppearance='ink';v.contentEl.dataset.cmmMaterial='paper';
    v.state.layout='organic-horizontal';v.draw();v.fit();
   },{md,name:titles[0]});
   await page.mouse.move(10,10);await still('map');await snap(900);
   await node(4).click();await snap(850);await node(4).dblclick();await snap(1450);
   await node(7).click();await snap(1400);await node(10).click();await snap(1400);
   assert.match(await page.locator('.cmm-organic-reader').textContent(),zh?/湿伞/:/umbrella/);
   encode('read');
   assert.deepEqual(errors,[]);await page.close();console.log('Captured '+lang);
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

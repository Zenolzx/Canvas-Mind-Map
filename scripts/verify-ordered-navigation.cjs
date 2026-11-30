const assert = require('node:assert/strict');
const esbuild = require('esbuild');
function load(file) {
 const output = esbuild.buildSync({entryPoints:[file],bundle:true,platform:'node',format:'cjs',write:false});
 const module = {exports:{}}; new Function('module','exports',output.outputFiles[0].text)(module,module.exports); return module.exports;
}
const {buildMindMapModel} = load('src/core/MindMapModel.ts');
const {OrganicLayoutEngine} = load('src/organic/OrganicLayoutEngine.ts');
const {OrganicSearchController} = load('src/organic/OrganicSearchController.ts');
const {layoutNative} = load('src/native/NativeLayoutEngine.ts');
const {assignAngles} = load('src/native/NativeCanvasModel.ts');
const {OrganicViewportController} = load('src/organic/OrganicViewportController.ts');
const {ViewportFitPolicy} = load('src/organic/ViewportFitPolicy.ts');
const policy=new ViewportFitPolicy();
assert.equal(policy.changed(800,600,'initial'),true);
assert.equal(policy.changed(800,600,'initial'),false,'selection and repaint do not re-fit');
assert.equal(policy.changed(600,600,'initial'),true,'pane resize follows');
assert.equal(policy.changed(600,600,'folded'),true,'folded structure follows');
policy.pause();assert.equal(policy.changed(1200,800,'expanded'),false,'manual camera suspends following');
policy.resume();assert.equal(policy.changed(1200,800,'expanded',true),false,'editing blocks fitting');
assert.equal(policy.changed(1200,800,'expanded'),true,'explicit resume restores fitting');
assert.equal(policy.changed(0,800,'expanded'),false,'hidden panes cannot fit');
for(const [width,height] of [[1440,900],[600,700],[320,480]]) {
 const viewport=new OrganicViewportController(),bounds={x:-3000,y:-50000,width:8000,height:100000};
 viewport.pan(900,-350);viewport.fit(bounds,width,height);
 assert.ok(bounds.x*viewport.scale+viewport.offset.x>=-.001);
 assert.ok(bounds.y*viewport.scale+viewport.offset.y>=-.001);
 assert.ok((bounds.x+bounds.width)*viewport.scale+viewport.offset.x<=width+.001);
 assert.ok((bounds.y+bounds.height)*viewport.scale+viewport.offset.y<=height+.001);
}
const markdown = '# Document\n' + Array.from({length:8},(_,i) => `## Section ${i+1}\nBody ${i}\n` + Array.from({length:i%3+2},(_,j)=>`### Child ${i+1}.${j+1}\nneedle-${i}-${j}\n`).join('')).join('');
const model = buildMindMapModel(markdown,{title:'Document'}), lookup = new Map(model.nodes.map(n=>[n.id,n]));
const engine = new OrganicLayoutEngine();
const measureText = (text,size) => text.length * size * .6;
for (const style of ['organic-radial','organic-horizontal','compact-organic']) {
 const result = engine.layout(model,{collapsed:new Set(),measureText,style,branchStyles:Object.fromEntries(model.nodes.map(n=>[n.id,{side:1,color:'red'}]))});
 const placed = new Map(result.nodes.map(n=>[n.id,n]));
 for (const parent of model.nodes) {
  const groups = new Map();
  for (const id of parent.children) { const n=placed.get(id), sign=Math.sign(Math.cos(n.direction)); groups.set(sign,[...(groups.get(sign)||[]),n]); }
  for (const siblings of groups.values()) for(let i=1;i<siblings.length;i++) assert.ok(siblings[i].y > siblings[i-1].y,`${style}: reversed siblings under ${parent.title}`);
 }
 const root = lookup.get(model.rootId);
 const sides = root.children.map(id=>Math.sign(Math.cos(placed.get(id).direction)));
 assert.deepEqual(sides,style==='organic-horizontal'?[1,1,1,1,1,1,1,1]:[1,1,1,1,-1,-1,-1,-1]);
 const folded=engine.layout(model,{collapsed:new Set([root.children[2]]),measureText,style},result);
 const reopened=engine.layout(model,{collapsed:new Set(),measureText,style},folded);
 assert.deepEqual(reopened.nodes.map(n=>[n.id,n.x,n.y]),result.nodes.map(n=>[n.id,n.x,n.y]),'folding must preserve geometry and source order');
}
const native = model.nodes.map(n=>({id:n.id,parentId:n.parentId,depth:n.depth,x:0,y:0,width:120,height:50,visible:true,placed:false,angle:0}));
const cards = native.map(node=>({...node,canvasMindMap:{version:1,rootId:model.rootId,nodeId:node.id,parentId:node.parentId,depth:node.depth,key:node.id,title:node.id,expanded:true,angle:0,style:{},applied:{}}}));
assignAngles(cards,model.rootId);
const angles=new Map(cards.map(node=>[node.id,node.canvasMindMap.angle]));
const rootChildren=lookup.get(model.rootId).children;
for(let i=1;i<rootChildren.length;i++)assert.ok(angles.get(rootChildren[i])>angles.get(rootChildren[i-1]),'Radial sectors must run clockwise in source order');
const radial=layoutNative(native.map(node=>({...node,angle:angles.get(node.id)})),{rootId:model.rootId,layout:'radial',candidates:new Set(native.map(n=>n.id)),obstacles:[]});
for(const id of rootChildren){const p=radial.get(id);assert.ok(p);const angle=Math.atan2(p.y,p.x);assert.ok(Math.abs(Math.sin(angle-angles.get(id)))<1e-8,'Radial geometry must follow ordered sectors');}
for(const layout of ['horizontal','vertical','right','left','up','down']) {
 const result=layoutNative(native,{rootId:model.rootId,layout,candidates:new Set(native.map(n=>n.id)),obstacles:[]});
 const vertical=['vertical','up','down'].includes(layout);
 for(const parent of model.nodes) {
  const groups=new Map();
  for(const id of parent.children){const p=result.get(id); if(!p)continue; const sign=layout==='horizontal'?Math.sign(p.x):layout==='vertical'?Math.sign(p.y):1;groups.set(sign,[...(groups.get(sign)||[]),p]);}
  for(const siblings of groups.values())for(let i=1;i<siblings.length;i++)assert.ok((vertical?siblings[i].x:siblings[i].y)>(vertical?siblings[i-1].x:siblings[i-1].y),`${layout}: reversed source order`);
 }
}
const search=new OrganicSearchController();search.update(model,'needle-5-1');assert.equal(search.results.length,0);
search.scope='all';search.update(model,'needle-5-1');assert.equal(lookup.get(search.current).title,'Child 6.2');
console.log('PASS ordered navigation: all Organic/Composer styles, both hemispheres, legacy sides, fold/reopen, seven Native layouts and full-text search');

// Density is independent of direction and never shrinks the type ladder.
for (const style of ['organic-horizontal', 'organic-radial']) {
 const engine = new OrganicLayoutEngine(), options = {style, collapsed:new Set(), measureText:(text,size)=>text.length*size*.6};
 const comfortable=engine.layout(model,options), compact=engine.layout(model,{...options,density:'compact'});
 assert.deepEqual(compact.nodes.map(n=>[n.id,n.fontSize,n.direction]),comfortable.nodes.map(n=>[n.id,n.fontSize,n.direction]));
 assert.ok(compact.bounds.height < comfortable.bounds.height, 'compact density reduces vertical space');
 for(let i=0;i<compact.nodes.length;i++)for(let j=i+1;j<compact.nodes.length;j++){
  const a=compact.nodes[i],b=compact.nodes[j];
  assert.ok(a.x+a.width<=b.x+.01||b.x+b.width<=a.x+.01||a.y+a.height<=b.y+.01||b.y+b.height<=a.y+.01,'compact nodes must not overlap');
 }
}
const {OrganicViewState}=load('src/organic/OrganicViewState.ts');
const state=new OrganicViewState();state.reset(model,'compact-organic');
assert.equal(state.layout,'organic-radial');assert.equal(state.density,'compact');
console.log('PASS density: independent direction, unchanged font size, reduced spacing, no overlaps and legacy migration');

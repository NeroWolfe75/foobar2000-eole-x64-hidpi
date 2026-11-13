const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('themes/eole/js/WSHlibrary_tree.js', 'utf8');
const start = source.indexOf('function treePx(');
const end = source.indexOf('function refreshLibraryTreeScale(', start);
let factor = 1;
const context = vm.createContext({
 EoleScaling: {scale: n => Math.round(n * factor), getFactor: () => factor},
 cScrollBar: {normalWidth: 4, hoverWidth: 10, activeWidth: 20, marginTop: 3, marginBottom: 3},
 properties: {}, cPlaylistManager: {}
});
vm.runInContext(source.slice(start, end), context);
for (factor of [1, 1.25, 1.5, 1.75, 2, 1, 2, 1.25, 1]) {
 context.resetTreeMetrics();
 assert.equal(context.properties.headerbar_height, Math.round(39 * factor));
 assert.equal(context.properties.TagSwitcherBarHeight, Math.round(40 * factor));
 assert.equal(context.treeScroll.activeWidth, Math.round(20 * factor));
 assert.equal(context.cPlaylistManager.rowHeight, Math.round(30 * factor));
 assert.equal(context.cScrollBar.activeWidth, 20);
 const image = {Width: 18, Height: 23, Resize: (w,h) => ({Width:w, Height:h})};
 const resized = context.treeImage(image);
 assert.equal(resized.Width, Math.round(18 * factor));
 assert.equal(resized.Height, Math.round(23 * factor));
 assert.equal(image.Width, 18);
}
console.log('PASS: LibraryTree base metrics, local scrollbar, source image sizes, repeated scales');
// Execute the actual row hit-testing methods, including smooth-scroll coordinates.
function method(name) {
 const a = source.indexOf('    this.' + name + ' = function', source.indexOf('function populate()'));
 const b = source.indexOf('\n    }', a) + 6;
 return source.slice(a,b).replace('this.' + name + ' =', 'target.' + name + ' =');
}
context.target = {tree: Array.from({length:1000}, (_,i) => ({tr:i%4,w:100,track:false}))};
context.p = {s_h:80};
context.sbar = {delta:0,scroll:999};
context.ui = {w:600,h:500,row_h:18,pad:19,margin:8,symbol_w:15,scr_w:20,node_style:0};
vm.runInContext(method('check_ix') + ';' + method('get_ix'),context);
for (factor of [1,1.25,1.5,1.75,2,1,2,1]) {
 Object.assign(context.ui,{row_h:23+Math.round(7*factor),pad:Math.round(19*factor),margin:Math.round(8*factor),scr_w:Math.round(20*factor)});
 const h=context.ui.row_h;
 context.sbar.delta=100*h;
 for(let row=0;row<5;row++) {
  const y=80+row*h;
  assert.equal(context.target.get_ix(200,y,true,false),100+row);
  assert.equal(context.target.get_ix(200,y+h-0.01,true,false),100+row);
 }
 assert.equal(context.target.get_ix(599,100,true,false),-1);
 assert.equal(context.target.get_ix(200,500,true,false),-1);
 for(let depth=0;depth<4;depth++) {
  const br={tr:depth,w:100,track:false};
  const left=context.ui.margin+context.ui.pad*depth;
  assert.equal(context.target.check_ix(br,left,100,true),false);
  assert.equal(context.target.check_ix(br,left+1,100,true),true);
  assert.equal(context.target.check_ix(br,left+116,100,true),false);
 }
}
console.log('PASS: real get_ix/check_ix, row edges, depth, long-tree scrolling, visible delta, scrollbar exclusion');

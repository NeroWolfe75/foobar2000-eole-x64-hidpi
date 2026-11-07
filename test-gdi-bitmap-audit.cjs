const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),cp=require('child_process');
const path='themes/eole/js/WSHlibrary_tree.js',s=fs.readFileSync(path,'utf8'),old=cp.execFileSync('git',['show','4b8f1e9:'+path],{encoding:'utf8'});
function method(text,name){const a=text.indexOf('    this.'+name+' = function',text.indexOf('function userinterface()'));return text.slice(a,text.indexOf('\n    }',a)+6).replace('this.'+name,'ui.'+name);}
let factor=1,nodeSize=32,padding=18,allocations=0;const gr={CalcTextWidth:()=>5};
const c=vm.createContext({window:{GetProperty:(k,d)=>k==='Node: Size'?nodeSize:k==='Row Vertical Item Padding'?padding:d,CreateThemeManager:()=>({})},treeFontSize:12,treePx:n=>Math.round(n*factor),ui:{node_style:0,font:{},expand:'+'},gdi:{CreateImage(w,h){assert.ok(Number.isInteger(w)&&w>0&&Number.isInteger(h)&&h>0,`invalid bitmap ${w} x ${h}`);allocations++;return {GetGraphics:()=>gr,ReleaseGraphics(){}}}}});
vm.runInContext(method(old,'setRowPadding')+';'+method(old,'calc_text'),c);
factor=1.25;c.treeFontSize=16.25;c.ui.setRowPadding();c.ui.calc_text();assert.equal(c.ui.node_sz,22.25);
assert.throws(()=>c.gdi.CreateImage(c.ui.node_sz,c.ui.node_sz),/invalid bitmap/);
vm.runInContext(method(s,'calc_text'),c);
const a=s.indexOf('    if (ui.node_sz > 0) {',s.indexOf('function populate()')),b=s.indexOf('    var symb_style = 0;',a);assert.ok(a>=0);
const allocation=s.slice(a,b);
for(const dpi of [96,192])for(const adj of [0,1,5])for(nodeSize of [9,32,64])for(padding of [0,11,18])for(factor of [1,1.25,1.5,1.75,2,dpi/96,1,2,1]){
 c.treeFontSize=(12*dpi/96+adj)*factor/(dpi/96);c.ui.setRowPadding();c.ui.calc_text();
 const size=c.ui.node_sz,expected=Math.floor(Math.min(Math.round(Math.max(nodeSize,6)*factor),c.ui.row_h-Math.round(2*factor)));
 assert.equal(size,expected>=Math.round(6*factor)?expected:0);assert.ok(Number.isInteger(size)&&size>=0);
 const before=allocations;vm.runInContext(allocation,c);assert.equal(allocations-before,size?1:0);
 if(size){const y=Math.round((c.ui.row_h-size)/2);assert.ok(y>=0&&y+size<=c.ui.row_h);}
 const initial=size;c.ui.calc_text();assert.equal(c.ui.node_sz,initial);
}
// Real draw closure must return before drawing or cursor handling for omitted nodes.
const da=s.indexOf('    var draw_node = function'),db=s.indexOf('\n    }',da)+6;
c.ui.node_sz=0;vm.runInContext(s.slice(da,db),c);assert.doesNotThrow(()=>c.draw_node(null,false,0,0,false,0));
assert.ok(s.includes('mode = ui.node_sz > 0 && x <'));assert.ok(s.includes('hover_node = ui.node_sz > 0 && x <'));
console.log('PASS: old fractional allocation reproduced; real metrics/allocation/draw validate integer or omitted nodes, DPI/scales/large settings/tiny rows, centering and no accumulation');

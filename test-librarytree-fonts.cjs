const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const source = fs.readFileSync('themes/eole/js/WSHlibrary_tree.js', 'utf8');
const common = fs.readFileSync('themes/eole/js/JStheme_common.js', 'utf8');
function fn(text, name) {
 const a = text.indexOf('function ' + name + '(');
 assert.ok(a >= 0, name);
 return text.slice(a, text.indexOf('\n}', a) + 2);
}
function method(owner, name, target) {
 const a = source.indexOf('    this.' + name + ' = function', source.indexOf('function ' + owner + '('));
 assert.ok(a >= 0, name);
 return source.slice(a, source.indexOf('\n    }', a) + 6).replace('this.' + name, target + '.' + name);
}
let dpi = 192, factor = 1, writes = 0;
const gr = {CalcTextWidth: (t,f) => t.length * f.Size / 2, CalcTextHeight: (t,f) => f.Size};
const c = vm.createContext({
 window: {get DPI(){return dpi}, GetFontCUI:()=>({Size:12*dpi/96}), GetFontDUI:()=>({Size:17}),
 GetProperty:(k,d)=>d, SetProperty:()=>writes++, Width:500, Height:600, IsVisible:true, Repaint(){}},
 FontTypeCUI:{items:0,labels:1}, FontTypeDUI:{playlists:0,tabs:1}, g_instancetype:0, g_font:{},
 globalProperties:{fontAdjustement:0,fontAdjustement_min:-5,fontAdjustement_max:5},
 properties:{panelFontAdjustement:-1,DropInplaylist:false},
 gdi:{Font:(Name,Size,Style)=>({Name,Size,Style}),CreateImage:()=>({GetGraphics:()=>gr,ReleaseGraphics(){}})},
 EoleScaling:{getFactor:()=>factor,scale:n=>Math.round(n*factor)},
 ui:{row_p_min:10,node_style:0,expand:'+'},
 p:{show_tracks:true,s_h:80},pop:{show_counts:true,tree:[{name:'Long artist '.repeat(20),item:[1,2],child:[{}],sel:true,tr:2,track:false}]},
 console
});
vm.runInContext(fn(common,'get_font'),c);
vm.runInContext(source.slice(0,source.indexOf('var properties')),c);
vm.runInContext(fn(source,'treePx'),c);
vm.runInContext(method('userinterface','setRowPadding','ui')+';'+method('userinterface','get_font','ui')+';'+method('userinterface','calc_text','ui'),c);
vm.runInContext(method('populate','get_ix','pop'),c);
const tree=c.pop.tree, child=tree[0].child;
for(dpi of [96,192]) for(const a of [-5,0,5]) for(const panel of [-1,0,2]) {
 c.globalProperties.fontAdjustement=a;c.properties.panelFontAdjustement=panel;
 for(factor of [1,1.25,1.5,1.75,2,1,dpi/96,1]) {
  c.updateTreeFonts();
  for(const key of Object.keys(c.treeFonts)) {
   assert.equal(c.treeFonts[key].Size,Math.max(1,c.g_font[key].Size*factor/(dpi/96)));
   assert.equal(c.treeFonts[key].Name,c.g_font[key].Name);
   assert.equal(c.treeFonts[key].Style,c.g_font[key].Style);
   if(factor===dpi/96) assert.equal(c.treeFonts[key],c.g_font[key]);
  }
  c.ui.setRowPadding();c.ui.get_font();c.measureTreeItems();
  assert.equal(c.ui.row_h,c.treeFontSize+Math.round(7*factor));
  assert.equal(c.ui.pad,Math.round(19*factor));
  assert.equal(c.ui.font,c.treeFonts.normal);
  assert.equal(c.ui.font_small,c.treeFonts.min2);
  assert.ok(c.ui.row_h>c.ui.font.Size);
  Object.assign(c.ui,{w:500,h:600,scr_w:20});c.sbar={delta:100*c.ui.row_h};
  assert.equal(c.pop.get_ix(200,80,true,false),100);
  assert.equal(c.pop.get_ix(200,80+c.ui.row_h-0.001,true,false),100);
  assert.equal(c.pop.get_ix(200,80+c.ui.row_h+0.001,true,false),101);
  assert.equal(c.pop.get_ix(499,90,true,false),-1);
  assert.equal(tree[0].w,gr.CalcTextWidth(tree[0].name,c.ui.font)+gr.CalcTextWidth(' 2',c.ui.font)+c.ui.row_h*0.2);
  assert.equal(c.pop.tree,tree);assert.equal(tree[0].child,child);assert.equal(tree[0].sel,true);
 }
}
assert.equal(writes,0);
c.g_instancetype=1;factor=1;c.updateTreeFonts();assert.equal(c.treeFonts.normal,c.g_font.normal);
c.g_instancetype=0;dpi=0;c.updateTreeFonts();assert.equal(c.treeFonts.normal,c.g_font.normal);
// Execute actual scale-refresh and resize orchestration with host/layout stubs.
dpi=192;factor=1;c.updateTreeFonts();c.ui.setRowPadding();c.ui.get_font();
Object.assign(c,{treeScrollAnchor:null,treeTextDirty:true,first_on_size:false,
 clearInterval(){},resetTreeMetrics(){},get_images(){},
 g_tooltip:{Deactivate(){}},but:{leave(){},refresh(){}},jS:{on_size(){}},
 g_tagswitcherbar:{default_height:40,getImages(){},setSize(){}},g_resizing:{}});
c.pop.leave=()=>{};
c.sbar={delta:10.5*c.ui.row_h,draw_timer:false,scrollable_lines:1000,lbtn_up(){},leave(){},metrics(){}};
Object.assign(c.p,{s_txt:'preserved query',calc_text(){this.measured=c.ui.font.Size},on_size(){this.node_y=Math.round((c.ui.row_h-c.ui.node_sz)/2)}});
vm.runInContext(fn(source,'on_size')+'\n'+fn(source,'refreshLibraryTreeScale'),c);
for(factor of [2,1.5,1,2,1]) {
 c.refreshLibraryTreeScale();
 assert.equal(c.sbar.delta/c.ui.row_h,10.5);
 assert.equal(c.sbar.scroll,c.sbar.delta);
 assert.equal(c.p.s_txt,'preserved query');assert.equal(c.pop.tree,tree);assert.equal(tree[0].sel,true);assert.equal(tree[0].child,child);
 assert.equal(c.p.measured,c.treeFonts.normal.Size);
 assert.ok(Math.abs(c.p.node_y+c.ui.node_sz/2-c.ui.row_h/2)<=0.5);
}
assert.equal(writes,0);
console.log('PASS: LibraryTree real common fonts, CUI DPI/modes/adjustments, Auto identity, DUI exclusion, row metrics/hit-test, measurements, refresh state and scroll anchor');

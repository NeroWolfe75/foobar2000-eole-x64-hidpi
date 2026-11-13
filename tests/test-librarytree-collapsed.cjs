const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync('themes/eole/js/WSHgraphicbrowser_trackinfos.js','utf8');
const a=source.indexOf('    this.setHideButton = function ()'),b=source.indexOf('    this.setButtons',a);
let factor=1,created=0;
const gr={FillSolidRect(){},FillPolygon(){}};
const c=vm.createContext({EoleScaling:{scale:n=>Math.round(n*factor)},gdi:{CreateImage:(w,h)=>({Width:w,Height:h,GetGraphics:()=>gr,ReleaseGraphics(){}})},colors:{},properties:{},button:function(n,h,d){created++;this.update=function(n,h,d){this.img=[n,h,d];this.w=n.Width;this.h=n.Height};this.update(n,h,d)}});
vm.runInContext(source.slice(a,b),c);c.h=39;
const layout=require('../themes/eole/js/JSlayout.js');
for(factor of [1,1.25,1.5,1.75,2,1,2,1]){
 c.setHideButton();assert.equal(c.hide_filters_bt.w,Math.round(18*factor));assert.equal(c.hide_filters_bt.h,39);
 for(const open of [1,0,1,0,1]){
 const state={libraryfilter_state:open,librarytree:1,libraryfilter_width:317};
 const plan=layout.calculate('library',900,600,state);
 assert.equal(plan.graphic_browser.rect[0],open?317:0);
 assert.equal(plan.graphic_browser.rect[2],open?583:900);
 assert.equal(state.libraryfilter_width,317);
 }
}
assert.equal(created,1);
console.log('PASS: collapsed button metrics, reuse, repeated scales, collapse/restore layout and saved width');

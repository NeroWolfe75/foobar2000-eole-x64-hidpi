const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync('themes/eole/js/WSHgraphicbrowser_trackinfos.js','utf8');
const c=vm.createContext({window:{Height:600},properties:{CoverGridNoText:false},colors:{fading_bottom_height:65},brw:{},g_showlist:{idx:-1,h:0}});
vm.runInContext(source.slice(source.indexOf('oScrollbar = function'),source.indexOf('oBrowser = function')),c);const bar=new c.oScrollbar('brw');
for(const factor of [1,1.25,1.5,1.75,2,1,2,1])for(const height of [100,600,1100])for(const count of [0,1,2,5,100])for(const columns of [1,3]){
 c.window.Height=height;Object.assign(c.brw,{y:Math.round(43*factor),marginTop:0,CoverMarginTop:Math.round(15*factor),coverRealWith:Math.round(100*factor),firstRowHeight:26*factor,secondRowHeight:24*factor,rowHeight:178*factor,rowsCount:Math.ceil(count/columns)});
 const max=bar.check_scroll(Infinity),b=c.brw;
 assert.ok(Number.isFinite(max)&&max>=0);
 if(!count){assert.equal(max,0);continue;}
 const caption=(b.rowsCount-1)*b.rowHeight+b.CoverMarginTop+b.coverRealWith+6+b.firstRowHeight+2+b.secondRowHeight;
 if(bar.get_h_vis()>0)assert.ok(b.y+caption-max<=height-c.colors.fading_bottom_height+1e-8);
 assert.equal(bar.check_scroll(max+10000),max);assert.equal(bar.check_scroll(-10),0);
 // Open track list contributes its exact physical height.
 c.g_showlist.idx=0;c.g_showlist.h=123;assert.equal(bar.get_h_tot(),Math.max(b.rowsCount*b.rowHeight,caption)+123);c.g_showlist.idx=-1;c.g_showlist.h=0;
}
console.log('PASS: real scrollbar bottom bounds, measured captions, partial rows, all factors, empty/long lists, resize, expanded track list');

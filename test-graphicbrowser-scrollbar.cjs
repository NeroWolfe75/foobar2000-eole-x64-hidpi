const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),cp=require('child_process');
const path='themes/eole/js/WSHgraphicbrowser_trackinfos.js';
const source=fs.readFileSync(path,'utf8');
const original=cp.execFileSync('git',['show','052f416:'+path],{encoding:'utf8'});
function named(s,n){const a=s.indexOf('function '+n+'(');return s.slice(a,s.indexOf('\n}',a)+2);}
function harness(s){
 let factor=2,calls=[];
 const gr={FillSolidRect(){},SetSmoothingMode(){},DrawLine(){}};
 const c=vm.createContext({window:{Width:500,Height:500,IsVisible:true,Repaint(){}},
 gdi:{CreateImage(w,h){calls.push([w,h]);assert.ok(Number.isInteger(w)&&w>0&&Number.isInteger(h)&&h>0,`CreateImage(${w}, ${h})`);return {Width:w,Height:h,GetGraphics:()=>gr,ReleaseGraphics(){}}}},
 button:function(a){this.image=a;},colors:{fading_bottom_height:20},
 browserScrollBase:{activeWidth:20,normalWidth:4,hoverWidth:10,downWidth:14,minHeight:20},
 browserScroll:{ButtonType:{cursor:0,up:1,down:2},marginTop:3,marginBottom:3},
 browserPx:n=>Math.round(n*factor),cFilterBox:{},properties:{CoverGridNoText:false},
 g_headerbar:{white_space:0,setButtons(){}},g_filterbox:{getImages(){}},g_showlist:{idx:-1,h:0},
 updateBrowserFonts(){},invalidateBrowserText(){},scroll:0,scroll_:0,ww:500,wh:500,
 brw:{marginTop:0,CoverMarginTop:15,coverRealWith:60,rowHeight:100,totalColumns:2,totalRowsVis:4,rowsCount:0,finishLoading:true,headerBarHeight:40,y:40,groups:[],
 on_init(){this.rowHeight=100*factor;},showheaderbar(){this.headerBarHeight=40*factor;},refresh_thumbnails(){},refresh_shadows(){},
 setSize(x,y,w,h){this.y=y;this.totalRowsVis=Math.max(0,Math.floor(h/this.rowHeight));}}
 });
 vm.runInContext(s.slice(s.indexOf('oScrollbar = function'),s.indexOf('oBrowser = function')),c);
 vm.runInContext(named(s,'on_size')+'\n'+named(s,'refreshBrowserScale'),c);
 c.g_scrollbar=new c.oScrollbar('brw');
 return {c,calls,set:n=>factor=n};
}
// Original real refresh + scrollbar reproduces undefined width, not zero width.
const old=harness(original);old.set(1);
assert.throws(()=>old.c.refreshBrowserScale(),/CreateImage\(undefined, 2\)/);
assert.equal(old.c.g_scrollbar.cursorWidth,undefined);
const h=harness(source),c=h.c;
for(const rows of [0,1,4,100])for(const height of [0,1,99,100,101,500])for(const width of [1,500,750]) {
 c.brw.rowsCount=rows;c.window.Height=height;c.window.Width=width;
 for(const f of [2,1,2,1,1.25,1.5,1.75,2,1,2,1]) {
  h.set(f);c.refreshBrowserScale();
  if(c.g_scrollbar.isVisible){assert.equal(c.g_scrollbar.cursorImage_normal.Width,Math.ceil(c.g_scrollbar.w));assert.equal(c.g_scrollbar.cursorImage_normal.Height,Math.ceil(c.g_scrollbar.cursorHeight+2));}
 }
}
// Fractional area can cap cursorHeight to a fraction: raster bounds alone round.
c.ww=500;c.wh=500;c.brw.rowsCount=100;c.brw.totalRowsVis=4;c.brw.rowHeight=100;
c.g_scrollbar.area_h=12.25;c.g_scrollbar.w=20;c.g_scrollbar.wnormal=4;
c.g_scrollbar.setCursor(0,0,0);
assert.equal(c.g_scrollbar.cursorHeight,12.25);assert.equal(c.g_scrollbar.cursorImage_normal.Height,15);
// Same height, changed width: image must be rebuilt from current geometry.
c.g_scrollbar.w=40;c.g_scrollbar.setCursor(0,0,0);
assert.equal(c.g_scrollbar.cursorImage_normal.Width,40);
// Uninitialized/minimized layout must never reuse a visible cursor.
c.g_scrollbar.area_h=undefined;c.g_scrollbar.setCursor(0,0,0);
assert.equal(c.g_scrollbar.isVisible,false);
const before=h.calls.length;c.g_scrollbar.setCursorButton();assert.equal(h.calls.length,before);
assert.ok(h.calls.length>0);
console.log('PASS: original CreateImage(undefined, 2) reproduced; real refresh/on_size/scrollbar: all scales, empty lists, tiny panels, width changes, fractional bounds, stale geometry');

const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHsmoothplaylist_trackinfos.js','utf8');
function fn(name){const a=s.indexOf('function '+name+'(');return s.slice(a,s.indexOf('\n}',a)+2);}
let factor=1,dpi=192;
const c=vm.createContext({window:{get DPI(){return dpi},Repaint(){}},g_instancetype:0,g_fsize:24,cScrollBar:{activeWidth:20,normalWidth:4,hoverWidth:10,downWidth:14,marginTop:3,marginBottom:3,maxCursorHeight:100,defaultWidth:20,defaultMinCursorHeight:20},EoleScaling:{getFactor:()=>factor,scale:n=>Math.round(n*factor)},main_panel_state:{isEqual:()=>false},cPlaylistManager:{},cover:{default_margin:4},cFilterBox:{default_w:120,default_h:20},getProperty:(k,d)=>d,ww:500,wh:600,
 properties:{showHeaderBar:true,defaultHeaderBarHeight:40,libraryHeaderBarHeight:40,defaultRowHeight:24,doubleRowPixelAdds:10,groupHeaderRowsNumberSimple:3,groupHeaderRowsNumberDouble:4,showGroupHeaders:true,addedRows_end_default:0},brw:null});
vm.runInContext(s.slice(0,s.indexOf('// Typography only:')),c);vm.runInContext(fn('get_metrics'),c);
for(dpi of [96,192])for(const adjust of [-5,0,5])for(const double of [false,true])for(factor of [dpi/96,1,1.25,1.5,1.75,2,1,2,1]){
 c.g_fsize=12*dpi/96+adjust;c.properties.doubleRowText=double;c.brw=null;c.get_metrics(false,true);
 const zoom=Math.floor(c.g_fsize/12*100)*factor/(dpi/96);
 assert.equal(c.g_zoom_percent,zoom);assert.equal(c.properties.rowHeight,Math.round((double?34:24)*zoom/100));
 assert.equal(c.cover.w,(double?4:3)*c.properties.rowHeight);assert.equal(c.properties.headerBarHeight,Math.round(39*factor));assert.equal(c.cFilterBox.h,Math.round(20*factor));
}
for(const name of ['BottomPlaylist','NowPlayingPlaylist']){
 c.window.Name=name;const rows=[{selected:true}],groups=[{collapsed:true}];
 c.brw={rows,groups,setSize(){},setList(){throw Error('setList forbidden')},refreshThumbnails(){},scrollbar:{updateScrollbar(){},setCursorButton(){}}};
 c.get_images=()=>{};c.refreshSmoothTypography=()=>{};c.check_scroll=n=>n;c.scroll_=c.properties.rowHeight*7.25;
 for(factor of [1,2,1.25,1.5,1.75,2,1]){c.refreshSmoothGeometry();assert.equal(c.scroll_/c.properties.rowHeight,7.25);assert.equal(c.brw.rows,rows);assert.equal(c.brw.groups,groups);assert.equal(rows[0].selected,true);assert.equal(groups[0].collapsed,true);}
}
console.log('PASS: real SmoothPlaylist metrics, DPI/adjustments/scales, header/search/rows/groups/covers, no double DPI, both panels preserve rows/selection/scroll without setList');
// Execute real scrollbar and rating rasterization with a strict GDI host.
const gr=new Proxy({}, {get:()=>()=>{}}),rasters=[];
c.gdi={CreateImage(w,h){assert.ok(Number.isInteger(w)&&w>0&&Number.isInteger(h)&&h>0);rasters.push([w,h]);return {Width:w,Height:h,GetGraphics:()=>gr,ReleaseGraphics(){},Resize(w,h){return c.gdi.CreateImage(w,h)}}}};
c.colors={};c.DrawPolyStar=()=>{};c.blendColors=()=>0;c.button=function(image){this.w=image.Width;this.h=image.Height;};
const start=s.indexOf('oScrollbar = function'),end=s.indexOf('oBrowser = function',start);
vm.runInContext(s.slice(start,end),c);c.bar=new c.oScrollbar(false);
const ra=s.indexOf('this.SetRatingImages ='),rb=s.indexOf('\n\t};',ra)+4;c.rating={};
vm.runInContext(s.slice(ra,rb).replace('this.SetRatingImages','rating.SetRatingImages'),c);
for(factor of [1,1.25,1.5,1.75,2,1])for(const height of [0,1,100,500])for(const count of [0,1,10000]){
 c.brw=null;c.get_metrics(false,true);c.brw={x:0,y:0,w:100,h:height,PaddingTop:7,rowsCount:count};c.properties.margin_bottom=0;
 c.bar.setSize();c.bar.updateScrollbar();assert.ok(Number.isFinite(c.bar.cursory));
 const width=60*factor+0.25;c.rating.SetRatingImages(width,24*factor,1,2,3);
}
assert.ok(rasters.length>0);
console.log('PASS: actual scrollbar and rating images, strict positive integer GDI bounds, empty/long playlists and tiny windows');

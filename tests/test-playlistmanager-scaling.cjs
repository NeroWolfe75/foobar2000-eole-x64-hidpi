const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHsmoothplaylistmanager.js','utf8');
const common=fs.readFileSync('themes/eole/js/JStheme_common.js','utf8');
let dpi=192,scale=1;
const c=vm.createContext({window:{get DPI(){return dpi},GetFontCUI:()=>({Size:12*dpi/96}),GetFontDUI:()=>({Size:17})},FontTypeCUI:{items:0,labels:1},FontTypeDUI:{playlists:0,tabs:1},g_instancetype:0,g_font:{},properties:{panelFontAdjustement:-1},globalProperties:{fontAdjustement:0,fontAdjustement_min:-5,fontAdjustement_max:5},EoleScaling:{getFactor:()=>scale,scale:n=>Math.round(n*scale)},gdi:{Font:(Name,Size,Style)=>({Name,Size,Style})},cScrollBar:{},g_zoom_percent:100});
const a=common.indexOf('function get_font(');vm.runInContext(common.slice(a,common.indexOf('\n}',a)+2),c);
vm.runInContext(s.slice(0,s.indexOf('var properties')),c);
const box={text:'Long query '.repeat(30),Cpos:12,SelBegin:2,SelEnd:12,offset:1,CalcText(){this.width=this.text.length*this.font_search.Size},GetCx(n){return (n-this.offset)*this.font_search.Size}};
for(dpi of [96,192])for(const adjust of [-5,0,5])for(const panel of [-1,0,2])for(scale of [1,1.25,1.5,1.75,2,1,dpi/96,1]){
 c.globalProperties.fontAdjustement=adjust;c.properties.panelFontAdjustement=panel;c.updateManagerFonts();
 for(const k of Object.keys(c.managerFonts)){
  assert.equal(c.managerFonts[k].Size,Math.max(1,c.g_font[k].Size*scale/(dpi/96)));
  if(scale===dpi/96)assert.equal(c.managerFonts[k],c.g_font[k]);
  assert.equal(c.managerFonts[k].Name,c.g_font[k].Name);assert.equal(c.managerFonts[k].Style,c.g_font[k].Style);
 }
 c.updateManagerSearchFont(box);assert.equal(box.font_search,c.managerFonts.plus1);assert.equal(box.Cpos,12);assert.equal(box.SelBegin,2);assert.equal(box.SelEnd,12);assert.equal(box.offset,1);assert.equal(box.text.length,330);assert.equal(box.Cx,11*c.managerFonts.plus1.Size);
}
c.g_instancetype=1;c.updateManagerFonts();assert.equal(c.managerFonts.normal,c.g_font.normal);
console.log('PASS: PlaylistManager real common fonts, DPI/modes/adjustments, Auto identity, font styles, zoom/row metrics, search text/caret/selection, DUI exclusion');
function named(name){const a=s.indexOf('function '+name+'(');return s.slice(a,s.indexOf('\n}',a)+2);}
Object.assign(c,{brw:null,ww:500,wh:600,cFilterBox:{default_w:120,default_h:20},g_zoom_percent:100});
Object.assign(c.properties,{showHeaderBar:true,defaultHeaderBarHeight:40,defaultRowHeight:42,addedRows_end_default:0});
Object.assign(c.managerScrollBase,{activeWidth:20,normalWidth:4,hoverWidth:10,downWidth:14,marginTop:3,marginBottom:3,maxCursorHeight:100});
Object.assign(c.managerScroll,{defaultWidth:20,defaultMinCursorHeight:20});
vm.runInContext(named('get_metrics'),c);
for(scale of [1,1.25,1.5,1.75,2,1,2,1]){
 c.updateManagerFonts();c.get_metrics();
 assert.equal(c.properties.headerBarHeight,Math.round(39*scale));
 assert.equal(c.properties.rowHeight,c.managerFontSize+Math.round(31*scale));
 assert.equal(c.managerScroll.activeWidth,Math.round(20*scale));
 assert.equal(c.cFilterBox.h,Math.round(20*scale));
}
// Real scrollbar with strict raster API; drawing operations mocked.
const calls=[];const gr=new Proxy({}, {get:()=>()=>{}});
c.gdi.CreateImage=(w,h)=>{assert.ok(Number.isInteger(w)&&w>0&&Number.isInteger(h)&&h>0);calls.push([w,h]);return {Width:w,Height:h,GetGraphics:()=>gr,ReleaseGraphics(){},Resize(w,h){return c.gdi.CreateImage(w,h)}}};
c.DrawPolyStar=()=>{};c.blendColors=()=>0;c.colors={};c.button=function(image){this.w=image.Width;this.h=image.Height;};
c.scroll=0;c.brw={x:0,y:0,w:100,h:500,rowsCount:100};
vm.runInContext(s.slice(s.indexOf('oScrollbar = function'),s.indexOf('oBrowser = function')),c);
c.bar=new c.oScrollbar(false);
for(scale of [1,1.25,1.5,1.75,2,1,2,1])for(const height of [0,1,100,500])for(const count of [0,1,100]){
 c.brw=null;c.get_metrics();c.brw={x:0,y:0,w:100,h:height,rowsCount:count};
 c.bar.setSize();c.bar.updateScrollbar();
 assert.ok(Number.isFinite(c.bar.cursory));
 c.bar.setScrollFromCursorPos();assert.ok(Number.isFinite(c.scroll));
}
assert.ok(calls.length>0);
// Actual refresh keeps row objects, selection, query and fractional scroll anchor.
const rows=[{selected:true}];c.brw={rows,rowsCount:1,selectedRow:0,setIcons(){},setSize(){},getlimits(){},scrollbar:{updateScrollbar(){},setCursorButton(){}}};
c.g_filterbox={onFontChanged(){c.updateManagerSearchFont(box)}};c.get_images=()=>{};c.check_scroll=n=>n;c.window.Repaint=()=>{};
c.scroll_=c.properties.rowHeight*2.5;
for(scale of [1,2,1.5,1]){c.refreshManagerScale();assert.equal(c.scroll_/c.properties.rowHeight,2.5);assert.equal(c.brw.rows,rows);assert.equal(rows[0].selected,true);assert.equal(c.brw.selectedRow,0);assert.equal(box.text.length,330);}
console.log('PASS: real metrics, strict scrollbar rasters/empty/tiny layout, repeat scales, refresh state and fractional scroll anchor');

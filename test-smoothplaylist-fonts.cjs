const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHsmoothplaylist_trackinfos.js','utf8');
const common=fs.readFileSync('themes/eole/js/JStheme_common.js','utf8');
let dpi=192,scale=1;
const c=vm.createContext({window:{get DPI(){return dpi},GetFontCUI:()=>({Size:12*dpi/96}),GetFontDUI:()=>({Size:17})},FontTypeCUI:{items:0,labels:1},FontTypeDUI:{playlists:0,tabs:1},g_instancetype:0,g_font:{},properties:{panelFontAdjustement:-1},globalProperties:{fontAdjustement:0,fontAdjustement_min:-5,fontAdjustement_max:5},EoleScaling:{getFactor:()=>scale,scale:n=>Math.round(n*scale)},gdi:{Font:(Name,Size,Style)=>({Name,Size,Style})},cScrollBar:{},g_zoom_percent:100});
const a=common.indexOf('function get_font(');vm.runInContext(common.slice(a,common.indexOf('\n}',a)+2),c);
vm.runInContext(s.slice(0,s.indexOf('var properties')),c);
const box={text:'Long query '.repeat(30),Cpos:12,SelBegin:2,SelEnd:12,offset:1,CalcText(){this.width=this.text.length*this.font_search.Size},GetCx(n){return (n-this.offset)*this.font_search.Size}};
for(dpi of [96,192])for(const adjust of [-5,0,5])for(const panel of [-1,0,2])for(scale of [1,1.25,1.5,1.75,2,1,dpi/96,1]){
 c.globalProperties.fontAdjustement=adjust;c.properties.panelFontAdjustement=panel;c.updateSmoothFonts();
 for(const k of Object.keys(c.smoothFonts)){
  assert.equal(c.smoothFonts[k].Size,Math.max(1,(c.g_font[k] || c['g_font_'+k]).Size*scale/(dpi/96)));
  if(scale===dpi/96)assert.equal(c.smoothFonts[k],c.g_font[k] || c['g_font_'+k]);
  assert.equal(c.smoothFonts[k].Name,(c.g_font[k] || c['g_font_'+k]).Name);assert.equal(c.smoothFonts[k].Style,(c.g_font[k] || c['g_font_'+k]).Style);
 }
 c.updateSmoothSearchFont(box);assert.equal(box.font_search,c.smoothFonts.normal);assert.equal(box.Cpos,12);assert.equal(box.SelBegin,2);assert.equal(box.SelEnd,12);assert.equal(box.offset,1);assert.equal(box.text.length,330);assert.equal(box.Cx,11*c.smoothFonts.normal.Size);
}
c.g_instancetype=1;c.updateSmoothFonts();assert.equal(c.smoothFonts.normal,c.g_font.normal);
console.log('PASS: SmoothPlaylist real common fonts, DPI/modes/adjustments, Auto identity, font styles, zoom/row metrics, search text/caret/selection, DUI exclusion');
// Refresh must touch only fonts and measurements, never native layout or playlist state.
const cp=require('child_process');
const baseline=cp.execFileSync('git',['show','c606d1d:themes/eole/js/WSHsmoothplaylist_trackinfos.js'],{encoding:'utf8'});
function fn(text,name){const a=text.indexOf('function '+name+'(');return text.slice(a,text.indexOf('\n}',a)+2).replace(/\r\n/g,'\n');}
// Task 13C owns geometry; typography refresh must still never invoke it.
assert.ok(s.includes('g_zoom_percent = smoothZoom();'));
assert.ok(s.includes('gr.CalcTextWidth("HHHHH", smoothFonts.plus6)'));
for(const name of ['BottomPlaylist','NowPlayingPlaylist']) {
 c.window.Name=name;c.g_instancetype=0;dpi=192;c.g_zoom_percent=200;
 const rows=[{sel:true,title_part_w:100,artist_part_w:70,track_part1:20,track_part2:30,rating_length:50}];
 const groups=[{collapsed:true,row1_Width:100,row2_Width:90,timeWidth:20,dateWidth:10}];
 c.brw={rows,groups,ratingImages:{original:true},setList(){throw Error('setList forbidden')}};
 c.g_var_cache={resetAll(){}};c.g_filterbox={onFontChanged(){c.updateSmoothSearchFont(box)}};
 c.window.Repaint=()=>{};c.scroll=321;c.scroll_=320;c.get_metrics=()=>{throw Error('geometry forbidden')};
 for(scale of [1,1.25,1.5,1.75,2,1,2,1]){
  c.refreshSmoothTypography();
  assert.equal(c.g_zoom_percent,200);assert.equal(c.scroll,321);assert.equal(c.scroll_,320);
  assert.equal(c.brw.rows,rows);assert.equal(c.brw.groups,groups);assert.equal(rows[0].sel,true);assert.equal(groups[0].collapsed,true);
  assert.equal(rows[0].title_part_w,undefined);assert.equal(groups[0].timeWidth,undefined);assert.equal(rows[0].rating_length,50);
  assert.equal(box.text.length,330);assert.equal(box.Cpos,12);assert.equal(box.SelBegin,2);
 }
}
console.log('PASS: both panel names, real typography refresh, text cache invalidation, selection/search/scroll preservation, unchanged get_metrics and rating geometry');

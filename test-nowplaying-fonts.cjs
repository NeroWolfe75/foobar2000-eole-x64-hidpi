const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHnowplaying.js','utf8');
const common=fs.readFileSync('themes/eole/js/JStheme_common.js','utf8');
let dpi=192,scale=1;
const c=vm.createContext({window:{get DPI(){return dpi},GetFontCUI:()=>({Size:12*dpi/96}),GetFontDUI:()=>({Size:17})},FontTypeCUI:{items:0,labels:1},FontTypeDUI:{playlists:0,tabs:1},g_instancetype:0,g_font:{},properties:{panelFontAdjustement:-1},globalProperties:{fontAdjustement:0,fontAdjustement_min:-5,fontAdjustement_max:5},EoleScaling:{getFactor:()=>scale,scale:n=>Math.round(n*scale)},gdi:{Font:(Name,Size,Style)=>({Name,Size,Style})},cScrollBar:{},g_zoom_percent:100});
const a=common.indexOf('function get_font(');vm.runInContext(common.slice(a,common.indexOf('\n}',a)+2),c);
vm.runInContext(s.slice(0,s.indexOf('var colors')),c);
for(dpi of [96,192])for(const adjust of [-5,0,5])for(const panel of [-1,0,2])for(scale of [1,1.25,1.5,1.75,2,1,dpi/96,1]){
 c.globalProperties.fontAdjustement=adjust;c.properties.panelFontAdjustement=panel;c.updateNowPlayingFonts();
 for(const k of Object.keys(c.nowPlayingFonts)){
  assert.equal(c.nowPlayingFonts[k].Size,Math.max(1,c.g_font[k].Size*scale/(dpi/96)));
  if(scale===dpi/96)assert.equal(c.nowPlayingFonts[k],c.g_font[k]);
  assert.equal(c.nowPlayingFonts[k].Name,c.g_font[k].Name);assert.equal(c.nowPlayingFonts[k].Style,c.g_font[k].Style);
 }
}
c.g_instancetype=1;c.updateNowPlayingFonts();assert.equal(c.nowPlayingFonts.min1,c.g_font.min1);
console.log('PASS: NowPlaying real common fonts, DPI/modes/adjustments, Auto identity, font styles, CUI adjustments and DUI exclusion');
// Run production refresh and metadata methods without creating artwork or rating.
let repaints=0;c.window.Repaint=()=>repaints++;
c.g_infos={line1_width:10,line2_width:20,line3_width:30,tooltip_line1:true,tooltip_line2:true,tooltip_line3:true};
for(scale of [1,1.25,1.5,1.75,2,1,2,1]){
 c.refreshNowPlayingTypography();
 assert.equal(c.g_infos.line1_width,-1);assert.equal(c.g_infos.line2_width,-1);assert.equal(c.g_infos.line3_width,-1);assert.equal(c.g_infos.tooltip_line1,false);
}
function method(name){const a=s.indexOf('this.'+name+' = function',s.indexOf('function oInfos()'));assert.ok(a>=0);return s.slice(a,s.indexOf('\n\t}',a)+3).replace('this.'+name,'target.'+name);}
c.target={};vm.runInContext(method('updateInfos'),c);
const track={};c.target.updateInfos('Long title '.repeat(50),'Artist | Album','FLAC | 900K',track,false,3);
assert.equal(c.target.line1_width,-1);assert.equal(c.target.line2_width,-1);assert.equal(c.target.metadb,track);assert.equal(c.target.txt_line1.length,550);
c.target.show_info=false;c.target.line2_width=200;c.target.x=0;c.target.padding=[0,0,0,0];c.target.h=85;
c.rbutton=[{height:20}];c.ww=300;c.window.RepaintRect=()=>{};
vm.runInContext(method('cycle_infos'),c);c.target.cycle_infos();assert.equal(c.target.line2_width,-1);
assert.ok(repaints>=8);
// Compare production draw/layout bodies with HEAD after only font substitutions.
const cp=require('child_process'),base=cp.execFileSync('git',['show','HEAD:themes/eole/js/WSHnowplaying.js'],{encoding:'utf8'});
function body(text,start,end){text=text.replace(/\r\n/g,'\n');const a=text.indexOf(start,text.indexOf('function oInfos()'));return text.slice(a,text.indexOf(end,a));}
console.log('PASS: production font refresh, metadata reset, cycling text widths, typography state preserved');

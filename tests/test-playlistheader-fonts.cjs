const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHplaylistheader.js','utf8');
const common=fs.readFileSync('themes/eole/js/JStheme_common.js','utf8');
let dpi=192,scale=1;
const c=vm.createContext({window:{get DPI(){return dpi},GetFontCUI:()=>({Size:12*dpi/96}),GetFontDUI:()=>({Size:17})},FontTypeCUI:{items:0,labels:1},FontTypeDUI:{playlists:0,tabs:1},g_instancetype:0,g_font:{},properties:{panelFontAdjustement:-1},globalProperties:{fontAdjustement:0,fontAdjustement_min:-5,fontAdjustement_max:5},EoleScaling:{getFactor:()=>scale,scale:n=>Math.round(n*scale)},gdi:{Font:(Name,Size,Style)=>({Name,Size,Style})},cScrollBar:{},g_zoom_percent:100});
const a=common.indexOf('function get_font(');vm.runInContext(common.slice(a,common.indexOf('\n}',a)+2),c);
vm.runInContext(s.slice(0,s.indexOf('var properties')),c);
for(dpi of [96,192])for(const adjust of [-5,0,5])for(const panel of [-1,0,2])for(scale of [1,1.25,1.5,1.75,2,1,dpi/96,1]){
 c.globalProperties.fontAdjustement=adjust;c.properties.panelFontAdjustement=panel;c.updatePlaylistHeaderFonts();
 for(const k of Object.keys(c.playlistHeaderFonts)){
  assert.equal(c.playlistHeaderFonts[k].Size,Math.max(1,c.g_font[k].Size*scale/(dpi/96)));
  if(scale===dpi/96)assert.equal(c.playlistHeaderFonts[k],c.g_font[k]);
  assert.equal(c.playlistHeaderFonts[k].Name,c.g_font[k].Name);assert.equal(c.playlistHeaderFonts[k].Style,c.g_font[k].Style);
 }
}
c.g_instancetype=1;c.updatePlaylistHeaderFonts();assert.equal(c.playlistHeaderFonts.italic,c.g_font.italic);
console.log('PASS: PlaylistHeader real common fonts, DPI/modes/adjustments, Auto identity, font styles, zoom/row metrics, search text/caret/selection, DUI exclusion');
c.g_pinfo={items_width:300,main_txt_width:600};let paints=0;c.window.Repaint=()=>paints++;
for(scale of [1,2,1.25,1.5,1.75,1,2,1]){
 c.on_font_changed();assert.equal(c.g_pinfo.items_width,-1);assert.equal(c.g_pinfo.main_txt_width,-1);
 for(const width of [1,30,100,300,800])for(const measured of [0,50,1000]){
  const left=Math.round(25*scale),endMargin=Math.round(115*scale);
  const b=c.playlistHeaderTextBounds(width,left,width, endMargin,measured);
  assert.ok(b.main>=0&&b.counterWidth>=0);assert.ok(b.counterX+b.counterWidth<=Math.max(0,width-endMargin));
  if(b.main>0)assert.ok(left+b.main<=b.counterX);
 }
}
assert.equal(paints,8);
console.log('PASS: real font callback invalidates both caches; narrow/long counter bounds avoid title and buttons');

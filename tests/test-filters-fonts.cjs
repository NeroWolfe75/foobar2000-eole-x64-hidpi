const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHfilter.js','utf8');
const common=fs.readFileSync('themes/eole/js/JStheme_common.js','utf8');
let dpi=192,scale=1;
const c=vm.createContext({window:{get DPI(){return dpi},GetFontCUI:()=>({Size:12*dpi/96}),GetFontDUI:()=>({Size:17})},FontTypeCUI:{items:0,labels:1},FontTypeDUI:{playlists:0,tabs:1},g_instancetype:0,g_font:{},properties:{panelFontAdjustement:-1},globalProperties:{fontAdjustement:0,fontAdjustement_min:-5,fontAdjustement_max:5},EoleScaling:{getFactor:()=>scale,scale:n=>Math.round(n*scale)},gdi:{Font:(Name,Size,Style)=>({Name,Size,Style})},cScrollBar:{},g_zoom_percent:100});
const a=common.indexOf('function get_font(');vm.runInContext(common.slice(a,common.indexOf('\n}',a)+2),c);
vm.runInContext(s.slice(0,s.indexOf('var images')),c);
const box={text:'Long query '.repeat(30),Cpos:12,SelBegin:2,SelEnd:12,offset:1,CalcText(){this.width=this.text.length*this.font_search.Size},GetCx(n){return (n-this.offset)*this.font_search.Size}};
for(dpi of [96,192])for(const adjust of [-5,0,5])for(const panel of [-1,0,2])for(scale of [1,1.25,1.5,1.75,2,1,dpi/96,1]){
 c.globalProperties.fontAdjustement=adjust;c.properties.panelFontAdjustement=panel;c.updateFilterFonts();
 for(const k of Object.keys(c.filterFonts)){
  assert.equal(c.filterFonts[k].Size,Math.max(1,c.g_font[k].Size*scale/(dpi/96)));
  if(scale===dpi/96)assert.equal(c.filterFonts[k],c.g_font[k]);
  assert.equal(c.filterFonts[k].Name,c.g_font[k].Name);assert.equal(c.filterFonts[k].Style,c.g_font[k].Style);
 }
 for(const zoom of [80,100,125]){c.g_zoom_percent=zoom;assert.equal(c.filterRowHeight(34),c.filterFontSize+Math.round((Math.floor(34*zoom/100)-11)*scale));}
 c.updateFilterSearchFont(box);assert.equal(box.font_search,c.filterFonts.plus1);assert.equal(box.Cpos,12);assert.equal(box.SelBegin,2);assert.equal(box.SelEnd,12);assert.equal(box.offset,1);assert.equal(box.text.length,330);assert.equal(box.Cx,11*c.filterFonts.plus1.Size);
}
c.g_instancetype=1;c.updateFilterFonts();assert.equal(c.filterFonts.normal,c.g_font.normal);
console.log('PASS: Filters real common fonts, DPI/modes/adjustments, Auto identity, font styles, zoom/row metrics, search text/caret/selection, DUI exclusion');

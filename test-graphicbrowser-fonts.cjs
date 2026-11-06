const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHgraphicbrowser_trackinfos.js','utf8');let scale=1,a=0,p=-1,dpi=192;
const c=vm.createContext({window:{get DPI(){return dpi},GetFontCUI:()=>({Size:12*dpi/96})},FontTypeCUI:{items:0},g_instancetype:0,g_font:{},EoleScaling:{getFactor:()=>scale},gdi:{Font:(Name,Size,Style)=>({Name,Size,Style})}});
c.get_font=()=>{c.g_fsize=12*dpi/96+a+p;for(const [key,r] of Object.entries({normal:0,plus2:2,italicplus2:2,min2:-2,plus6:6}))c.g_font[key]={Name:'Segoe UI',Size:c.g_fsize+r,Style:key.includes('italic')?2:0};};
vm.runInContext(s.slice(0,s.indexOf('// Panel-local logical geometry')),c);
for(dpi of [96,192])for(a of [-5,0,5])for(p of [-1,0,2])for(scale of [1,1.25,1.5,1.75,2,1,dpi/96,1]){
 c.updateBrowserFonts();for(const key of Object.keys(c.g_font)){assert.equal(c.browserFonts[key].Size,Math.max(1,c.g_font[key].Size*scale/(dpi/96)));assert.equal(c.browserFonts[key].Style,c.g_font[key].Style);if(scale===dpi/96)assert.equal(c.browserFonts[key],c.g_font[key]);}
 assert.equal(c.browserDateFont.Size,c.browserFontSize);assert.equal(c.browserDateFont.Style,2);
}
const group={firstRow:'Long album '.repeat(50),firstRowLength:999,secondRowLength:100,selected:true};const track={title_length:999,isSelected:true};let refresh=0;
c.brw={groups:[group]};c.g_headerbar={};c.g_showlist={rows_:[track],onFontChanged(){}};c.g_filterbox={inputbox:{text:'Bach'},onFontChanged(){refresh++;}};
c.invalidateBrowserText();assert.equal(group.firstRowLength,undefined);assert.equal(group.selected,true);assert.equal(track.title_length,0);assert.equal(track.isSelected,true);assert.equal(c.g_filterbox.inputbox.text,'Bach');assert.equal(refresh,1);
c.g_instancetype=1;scale=2;c.updateBrowserFonts();assert.equal(c.browserFonts.normal,c.g_font.normal);
console.log('PASS: GraphicBrowser typography DPI/modes/adjustments, Auto identity, date, measurement invalidation, search and selection');

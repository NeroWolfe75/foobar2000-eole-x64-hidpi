const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHtitle_bar.js','utf8');let dpi=192,scale=1,adjust=0;
const c=vm.createContext({window:{get DPI(){return dpi},GetFontCUI:()=>({Size:12*dpi/96})},FontTypeCUI:{items:0},g_instancetype:0,g_font:{},EoleScaling:{getFactor:()=>scale},gdi:{Font:(Name,Size,Style)=>({Name,Size,Style})}});
c.get_font=()=>{for(const [k,r] of Object.entries({normal:0,plus1:1,min1:-1}))c.g_font[k]={Name:'Segoe UI',Size:12*dpi/96+adjust+r,Style:0};};
const end=s.indexOf('\n}',s.indexOf('function titleSearchIconY'))+2;vm.runInContext(s.slice(0,end),c);
const box={text:'Long search '.repeat(40),Cpos:10,SelBegin:2,SelEnd:10,offset:1,CalcText(){this.width=this.text.length*this.font_search.Size},GetCx(n){return (n-this.offset)*this.font_search.Size}};
for(dpi of [96,192])for(adjust of [-5,0,5])for(scale of [1,1.25,1.5,1.75,2,1,dpi/96,1]){
 c.updateTitleFonts();for(const k of Object.keys(c.g_font)){assert.equal(c.titleFonts[k].Size,c.g_font[k].Size*scale/(dpi/96));if(scale===dpi/96)assert.equal(c.titleFonts[k],c.g_font[k]);assert.equal(c.titleFonts[k].Name,c.g_font[k].Name);}
 c.updateTitleSearchFont(box);assert.equal(box.font_search,c.titleFonts.min1);assert.equal(box.Cpos,10);assert.equal(box.SelBegin,2);assert.equal(box.offset,1);assert.equal(box.text.length,480);assert.equal(box.width,480*c.titleFonts.min1.Size);
 for(const h of [20,30,40,50]){const input=Math.round(h*scale),icon=Math.round(18*scale),y=c.titleSearchIconY(7,3,input,icon);assert.ok(Math.abs(y+icon/2-(10+input/2))<=0.5);}
}
c.g_instancetype=1;scale=2;c.updateTitleFonts();assert.equal(c.titleFonts.normal,c.g_font.normal);
console.log('PASS: TitleBar fonts DPI/modes/adjustments, Auto identity, search/caret/selection, measurements, icon centers and DUI exclusion');

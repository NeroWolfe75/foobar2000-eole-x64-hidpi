const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHcontrols.js','utf8');let scale=1,adjust=0;
const c=vm.createContext({window:{DPI:192},g_instancetype:0,g_font:{},EoleScaling:{getFactor:()=>scale},gdi:{Font:(Name,Size,Style)=>({Name,Size,Style})}});
c.get_font=()=>{for(const [k,r] of Object.entries({normal:0,plus1:1,plus2:2,italicplus1:1,italic:0}))c.g_font[k]={Name:'Segoe UI',Size:24+adjust-1+r,Style:k.includes('italic')?2:0};};
vm.runInContext(s.slice(0,s.indexOf('\n}',s.indexOf('function updateControlsFonts'))+2),c);
for(adjust of [-5,-1,0,1,5])for(scale of [1,1.25,1.5,1.75,2,1,2,1]){c.updateControlsFonts();for(const k of Object.keys(c.g_font)){assert.equal(c.controlsFont(k).Size,c.g_font[k].Size*scale/2);assert.equal(c.controlsFont(k).Style,c.g_font[k].Style);if(scale===2)assert.equal(c.controlsFont(k),c.g_font[k]);}}
c.g_instancetype=1;scale=2;c.updateControlsFonts();assert.equal(c.controlsFont('normal'),c.g_font.normal);
console.log('PASS: Controls font compatibility, adjustments, Auto identity, cycling, DUI exclusion');

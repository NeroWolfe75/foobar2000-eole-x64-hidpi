const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const s=fs.readFileSync('themes/eole/js/WSHgraphicbrowser_trackinfos.js','utf8');
const a=s.indexOf('oFilterBox ='),b=s.indexOf('\n};',a)+4;
const makeButton=(w,h)=>({w,h,draw(gr,x,y){this.x=x;this.y=y;},checkstate(){},update(){}});
const c=vm.createContext({browserFonts:{italicplus2:{Size:12}},browserPx:n=>n,cFilterBox:{w:300,h:40},colors:{},g_sendResponse(){},g_headerbar:{},brw:{playlistName:'all'},globalProperties:{whole_library:'all'},libraryfilter_state:{isActive:()=>false}});
c.oInputbox=function(){Object.assign(this,{text:'Bach',Cpos:3,SelBegin:1,SelEnd:3,offset:0,h:36,CalcText(){this.TWidth=this.text.length*this.font_search.Size},GetCx(n){return n*this.font_search.Size},draw(gr,x,y){this.x=x;this.y=y},setSize(w,h){this.h=h},check(){}})};
// Only image I/O is stubbed; execute the real filter box methods.
let body=s.slice(a,b).replace('this.getImages();','');vm.runInContext(body,c);const box=new c.oFilterBox();let sends=0;c.g_sendResponse=()=>sends++;
for(const scale of [1,1.25,1.5,1.75,2,1,2,1]){
 c.browserPx=n=>Math.round(n*scale);c.browserFonts.italicplus2={Size:12*scale};box.setSize(300,40*scale,12*scale);box.reset_bt=makeButton(18*scale,18*scale);box.search_bt=makeButton(18*scale,18*scale);
 box.onFontChanged();assert.equal(box.inputbox.font_search.Size,12*scale);assert.equal(box.inputbox.text,'Bach');assert.equal(box.inputbox.Cpos,3);assert.equal(box.inputbox.SelEnd,3);box.draw({},0,0);
 assert.ok(Math.abs(box.reset_bt.y+box.reset_bt.h/2-(box.inputbox.y+box.inputbox.h/2))<=0.5);
 assert.equal(box.inputbox.TWidth,48*scale);
}
box.clearInputbox();assert.equal(box.inputbox.text,'');assert.equal(sends,1);
console.log('PASS: real search font refresh, caret/selection, measurements, clear action and icon centering');

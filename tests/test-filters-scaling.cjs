const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('themes/eole/js/WSHfilter.js','utf8');
let factor=1;
const c=vm.createContext({cScrollBar:{activeWidth:20},EoleScaling:{scale:n=>Math.round(n*factor),getFactor:()=>factor},g_zoom_percent:100,g_fsize:23,properties:{first_item_top_margin:0}});
vm.runInContext(source.slice(0,source.indexOf('\n}',source.indexOf('function refreshFiltersScale'))+2),c);
c.filterFontSize=23;
c.updateFilterFonts=()=>{};
const rows=Array.from({length:1000},(_,i)=>({selected:i===30}));
const b={x:0,y:80,w:600,h:400,marginLR:0,rowHeight:34,thumbnailWidth:600,totalColumns:1,groups:rows};
for (const dpi of [96,192]) for(const mode of ['auto',100,125,150,175,200,100,'auto',100]) {
 factor=mode==='auto'?dpi/96:mode/100;
 for(const zoom of [80,100,125]) {
 c.g_zoom_percent=zoom;
 assert.equal(c.filterRowHeight(34),23+Math.round((Math.floor(34*zoom/100)-11)*factor));
 if(factor===1) assert.equal(c.filterRowHeight(34),Math.floor(34*zoom/100)+12);
 b.rowHeight=c.filterRowHeight(34);
 for(let row=0;row<3;row++) {
 const y=b.y+row*b.rowHeight;
 assert.equal(c.filterHitIndex(b,1,y,30*b.rowHeight),30+row);
 assert.equal(c.filterHitIndex(b,1,y+b.rowHeight-0.01,30*b.rowHeight),30+row);
 }
 assert.equal(c.filterHitIndex(b,600,100,0),-1);
 assert.equal(c.filterHitIndex(b,1,480,0),-1);
 }
}
// Actual scale-refresh orchestration with host layout/drawing mocked.
let populate=0,notifies=0;
c.brw=b;b.scrollbar={on_mouse(){},updateScrollbar(){},setCursorButton(){}};
c.scroll_=c.scroll=30*b.rowHeight;
b.onFontChanged=()=>{};
c.g_filterbox={onFontChanged(){},inputbox:{text:'Bach',offset:2}};
c.g_tagswitcherbar={getImages(){},default_height:40};c.g_resizing={};
c.get_metrics=()=>{b.rowHeight=c.filterRowHeight(34)};
c.setButtons=c.get_images=()=>{};c.on_size=()=>{};c.check_scroll=n=>Math.max(0,n);
c.window={Width:600,Height:480,Repaint(){},NotifyOthers(){notifies++}};
c.brw.populate=()=>{populate++};
for(factor of [1,2,1,1.5,1]) {c.refreshFiltersScale();assert.equal(c.scroll_/b.rowHeight,30);assert.equal(b.groups,rows);assert.equal(rows[30].selected,true);assert.equal(c.g_filterbox.inputbox.text,'Bach');}
assert.equal(populate,0);assert.equal(notifies,0);assert.equal(c.cScrollBar.activeWidth,20);
console.log('PASS: Filters scales/Auto, zoom/font separation, real hit-test and refresh orchestration, search/selection/scroll preservation');
// Actual scrollbar conversions, with no GUI required.
const scrollStart=source.indexOf('oScrollbar =');
function scrollMethod(name){
 const a=source.indexOf('    this.'+name+' = function',scrollStart);
 assert.ok(a>=0,name);
 const b=source.indexOf('\n    };',a)+7;
 return source.slice(a,b).replace('this.'+name+' =','bar.'+name+' =');
}
c.bar={areay:80,areah:400,cursorh:40,totalh:4000};c.brw.h=400;
vm.runInContext(scrollMethod('setCursorY')+';'+scrollMethod('setScrollFromCursorPos'),c);
for(const pos of [0,1800,3600]){c.scroll=pos;c.bar.setCursorY();c.bar.setScrollFromCursorPos();assert.equal(c.scroll,pos);}
c.bar.cursorh=c.bar.areah;c.bar.totalh=0;c.bar.cursory=c.bar.areay;c.bar.setScrollFromCursorPos();assert.equal(c.scroll,0);
console.log('PASS: actual scrollbar forward/inverse mapping and zero travel');

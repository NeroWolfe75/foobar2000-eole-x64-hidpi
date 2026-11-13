const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const source=fs.readFileSync('themes/eole/js/WSHgraphicbrowser_trackinfos.js','utf8');
let factor=1;
const c=vm.createContext({cScrollBar:{activeWidth:20},EoleScaling:{scale:n=>Math.round(n*factor),getFactor:()=>factor}});
vm.runInContext(source.slice(0,source.indexOf('\n}',source.indexOf('function refreshBrowserScale'))+2),c);
for(const dpi of [96,192])for(const mode of ['auto',100,125,150,175,200,100,'auto',100]){
 factor=mode==='auto'?dpi/96:mode/100;
 for(const dense of [false,true])for(const width of [1,30,100,320,1000]){
 const g=c.browserGrid(width,100,10,dense,24);
 assert.ok(g.totalColumns>=1);assert.ok(g.coverRealWith>=1&&g.coverRealWith<=width);
 assert.ok(Number.isFinite(g.rowHeight));
 if(!dense)assert.equal(g.rowHeight-g.coverRealWith-Math.round(30*factor),48);
 }
 assert.equal(c.browserGrid(1000,100,10,false,24).coverRealWith,Math.round(100*factor));
}
factor=1;let g=c.browserGrid(1000,100,10,false,11);
assert.equal(g.totalColumns,9);assert.equal(g.thumbnailWidth,110);assert.equal(g.marginLR,5);assert.equal(g.rowHeight,152);
// Execute the existing hit-test against geometry consumed by drawing.
const a=source.indexOf('    this.setActiveRow = function'),b=source.indexOf('\n    }',a)+6;
c.target={...g,x:0,y:43,w:1000,h:500,marginTop:0,CoverMarginTop:15,groups_draw:Array(100).fill({}),repaint(){}};
Object.assign(c,{g_dragA:false,g_dragR:false,g_dragC:false,g_showlist:{idx:-1,y:99999,h:0},g_scrollbar:{w:20},properties:{veryTighCoverActiveZone:false},scroll_:0});
vm.runInContext(source.slice(a,b).replace('this.setActiveRow =','target.setActiveRow ='),c);
c.target.setActiveRow(50,80);assert.equal(c.target.activeIndex,0);
c.target.setActiveRow(160,80);assert.equal(c.target.activeIndex,1);
c.updateBrowserFonts = c.invalidateBrowserText = () => {};
// Refresh must keep group objects and search state; native layout is mocked.
const groups=[{selected:true}];c.brw={rowHeight:152,totalColumns:9,groups,groups_draw:groups,totalRowsVis:3,rowsCount:50,on_init(){},showheaderbar(){},refresh_thumbnails(){},refresh_shadows(){}};
c.g_headerbar={setButtons(){}};c.g_filterbox={inputbox:{text:'Bach'},getImages(){}};
c.g_scrollbar={check_scroll:n=>n,setCursor(){},setCursorButton(){}};
c.window={Width:1000,Height:500,Repaint(){}};c.scroll_=c.scroll=304;
c.on_size=()=>Object.assign(c.brw,c.browserGrid(1000,100,10,false,11));
for(factor of [2,1,1.5,1]){c.refreshBrowserScale();assert.equal(c.brw.groups,groups);assert.equal(groups[0].selected,true);assert.equal(c.g_filterbox.inputbox.text,'Bach');assert.ok(Math.abs(c.scroll_/c.brw.rowHeight*c.brw.totalColumns-18)<1e-8);}
assert.equal(c.cScrollBar.activeWidth,20);
console.log('PASS: GraphicBrowser geometry, Auto/manual factors, narrow windows, physical fonts, real hit-test, refresh state and scroll anchor');

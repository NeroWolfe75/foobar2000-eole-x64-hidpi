const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('themes/eole/js/WSHgraphicbrowser_trackinfos.js', 'utf8');
const gridStart = source.indexOf('function browserGrid(');
const gridEnd = source.indexOf('\n}', gridStart) + 2;
const hitStart = source.indexOf('    this.setActiveRow = function(');
const hitEnd = source.indexOf('this.resetTimer = function', hitStart);
const rowStart = source.indexOf('    this.check = function(event, x, y)', source.indexOf('oRow = function'));
const rowEnd = source.indexOf('        switch(event)', rowStart);
assert.ok(gridStart >= 0 && hitStart >= 0 && rowStart >= 0);

const c = vm.createContext({factor:1, EoleScaling:{scale:n=>Math.round(n*c.factor)},
    browserPx:n=>Math.round(n*c.factor), g_dragA:false,g_dragR:false,g_dragC:false,
    g_showlist:{idx:-1,y:99999,h:0},g_scrollbar:{w:20},properties:{veryTighCoverActiveZone:false,showRating:false},scroll_:0});
vm.runInContext(source.slice(gridStart,gridEnd),c);

for(const factor of [1,1.25,1.5,1.75,2]) for(const offset of [0,0.4,10.4]) {
    c.factor=factor;c.scroll_=offset;
    const g=c.browserGrid(1000,100,10,false,24*factor);
    c.brw={...g,x:0,y:Math.round(43*factor),w:1000,h:Math.round(500*factor),marginTop:0,
        CoverMarginTop:Math.round(15*factor),groups_draw:Array.from({length:2*g.totalColumns+1},()=>({}))};
    vm.runInContext(source.slice(hitStart,hitEnd).replace('this.setActiveRow =','brw.setActiveRow =')+'\n',c);
    const b=c.brw, top=Math.floor(b.y-offset)+b.CoverMarginTop;
    const coverLeft=b.marginLR+Math.floor((b.thumbnailWidth-b.coverRealWith)/2);
    const hit=(x,y)=>{b.setActiveRow(x,y);return b.activeIndex;};
    assert.equal(hit(coverLeft,top),0,`${factor}x scroll=${offset}: first cover pixel`);
    assert.equal(hit(coverLeft,top-1),-1,'top margin excludes cards');
    assert.equal(hit(b.marginLR+b.thumbnailWidth,top),1,'cell boundary belongs to next card');
    assert.equal(hit(coverLeft,top+b.rowHeight),b.totalColumns,'next row starts at its drawn pixel');
    assert.equal(hit(coverLeft,top+b.rowHeight-1),0,'previous row owns the preceding pixel');
    assert.equal(hit(coverLeft,b.y+b.h),-1,'viewport bottom excluded');
    assert.equal(hit(coverLeft,b.y-1),-1,'viewport top excluded');
    assert.equal(hit(coverLeft,top+2*b.rowHeight+2),2*b.totalColumns,'last card remains reachable');
    assert.equal(hit(b.marginLR+b.thumbnailWidth,top+2*b.rowHeight+2),-1,'past last card excluded');
    c.properties.veryTighCoverActiveZone=true;
    assert.equal(hit(coverLeft-1,top),-1,'left cover gap excluded in tight mode');
    assert.equal(hit(coverLeft,top),0,'tight cover left edge included');
    assert.equal(hit(coverLeft+b.coverRealWith-1,top),0,'tight cover last pixel included');
    assert.equal(hit(coverLeft+b.coverRealWith,top),-1,'tight cover right edge excluded');
    assert.equal(hit(coverLeft,top+b.coverRealWith),-1,'tight cover bottom becomes text, not cover');
    c.properties.veryTighCoverActiveZone=false;
    c.track={x:30,y:top,h:Math.round(30*factor),w:200,rating_length:0};
    vm.runInContext(source.slice(rowStart,rowEnd).replace('this.check =','track.check =')+'return this.ishover; };',c);
    assert.equal(c.track.check('move',41,top),true,'track top included');
    assert.equal(c.track.check('move',41,top+c.track.h-1),true,'track last pixel included');
    assert.equal(c.track.check('move',41,top+c.track.h),false,'next track boundary excluded');
}
console.log('PASS: production card and track hit-tests at 100/125/150/175/200%, fractional scroll, viewport and half-open boundaries');

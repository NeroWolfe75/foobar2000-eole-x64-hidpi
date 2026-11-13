const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('themes/eole/js/WSHgraphicscreensaver.js', 'utf8');
const browser = source.indexOf('oBrowser = function');
const sizeStart = source.indexOf('this.setSize = function(x, y, w, h)', browser);
const sizeEnd = source.indexOf('this.get_metrics = function', sizeStart);
const hitStart = source.indexOf('this.setActiveRow = function', browser);
const hitEnd = source.indexOf('this.resetTimer = function', hitStart);
assert.ok(browser >= 0 && sizeStart > browser && sizeEnd > sizeStart && hitStart > browser && hitEnd > hitStart);

for (const factor of [1, 1.5, 2]) for (const [baseWidth, baseCover] of [[1200,100],[250,350],[180,350],[250,500],[55,500]]) {
    const width = Math.round(baseWidth * factor), savedCover = Math.round(baseCover * factor);
    const c = vm.createContext({properties:{marginLR:25,thumbnailWidth:savedCover,showFilterBox:false,showheaderbar:false,expandInPlace:false},
        g_fsize:12*factor,cover:{marginBottom:30},g_showlist:{idx:-1},repaint_main1:false,repaint_main2:false,
        g_dragA:false,g_dragR:false,g_dragC:false,scroll_:0,g_scrollbar:{w:20},brw:{groups_draw:Array.from({length:12},()=>({}))}});
    vm.runInContext(source.slice(sizeStart,sizeEnd).replace('this.setSize =','brw.setSize ='),c);
    vm.runInContext(source.slice(hitStart,hitEnd).replace('this.setActiveRow =','brw.setActiveRow ='),c);
    const b = c.brw;
    b.setSize(0,4,width,Math.round(600*factor));
    const available = width - 2*c.properties.marginLR;
    const expectedColumns = Math.max(1,Math.floor(available/savedCover));
    assert.equal(b.totalColumns,expectedColumns);
    for(const value of [b.thumbnailWidth,b.marginSide,b.coverRealWith,b.rowHeight,b.totalRows,b.totalRowsVis,b.rowsCount])
        assert.ok(Number.isFinite(value) && value >= 0, `${baseWidth}/${baseCover} at ${factor}x: ${value}`);
    assert.ok(Number.isInteger(b.coverRealWith) && b.coverRealWith > 0,'valid GDI cover dimensions');
    assert.equal(b.rowsCount,Math.ceil(b.groups_draw.length/b.totalColumns));
    if(expectedColumns === 1) {
        assert.ok(b.marginSide >= 0 && b.thumbnailWidth > 0);
        assert.ok(b.coverRealWith <= Math.max(1,width - 2*(b.marginLR+b.marginSide)));
        const x=b.marginLR+b.marginSide+Math.floor(b.coverRealWith/2);
        b.setActiveRow(x,b.y+b.CoverMarginTop+Math.floor(b.coverRealWith/2));
        assert.equal(b.activeIndex,0,'single visible cover remains clickable');
        b.setActiveRow(width-21,b.y+b.CoverMarginTop+Math.floor(b.coverRealWith/2));
        assert.ok(b.activeIndex === 0 || b.activeIndex === -1,'right margin never selects the next row');
    } else {
        const oldDelta=Math.round((available-expectedColumns*savedCover)/expectedColumns);
        assert.equal(b.thumbnailWidth,savedCover+oldDelta,'normal width unchanged');
    }
}
console.log('PASS: production Screensaver setSize and hit-test, normal/narrow widths, large covers, 100/150/200%');

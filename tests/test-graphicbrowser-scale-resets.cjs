const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('themes/eole/js/WSHgraphicbrowser_trackinfos.js', 'utf8');
const refreshEnd = source.indexOf('\n}', source.indexOf('function refreshBrowserScale')) + 2;
const sizeStart = source.indexOf('function on_size(w, h)');
const sizeEnd = source.indexOf('\n}', sizeStart) + 2;
assert(refreshEnd > 2 && sizeStart > refreshEnd && sizeEnd > sizeStart);

for (const dense of [false, true]) {
    let resets = 0, shadows = 0, targetWidth = 150;
    const group = { cover_img_thumb: { Width: 100 } };
    const brw = {
        coverRealWith: 100, rowHeight: 100, totalColumns: 3, totalRowsVis: 4, rowsCount: 30,
        headerBarHeight: 40, y: 0, groups: [group],
        on_init() {}, showheaderbar() {},
        refresh_thumbnails() { resets++; group.cover_img_thumb = null; },
        refresh_shadows() { shadows++; this.cover_shadow = null; },
        setSize() { this.coverRealWith = targetWidth; }
    };
    const c = vm.createContext({
        cScrollBar: { activeWidth: 20 },
        EoleScaling: { scale: n => n, getFactor: () => 1 },
        cFilterBox: {}, browserScrollBase: {}, properties: { CoverGridNoText: dense, showwallpaper: false },
        brw, g_headerbar: { setButtons() {}, white_space: 0 }, g_filterbox: { getImages() {} },
        g_showlist: { idx: -1, cover_shadow: null },
        g_scrollbar: { setSize() {}, setCursor() {}, check_scroll: n => n },
        window: { Width: 900, Height: 600, IsVisible: true, Repaint() {} },
        first_on_size: false, update_size: false, scroll_: 0, scroll: 0
    });
    vm.runInContext(source.slice(0, refreshEnd), c);
    vm.runInContext(source.slice(sizeStart, sizeEnd), c);
    c.updateBrowserFonts = c.invalidateBrowserText = () => {};
    c.refreshBrowserScale();
    assert.equal(resets, 1, `scale reset once, dense=${dense}`);
    assert.equal(shadows, 1, `scale shadow reset once, dense=${dense}`);

    group.cover_img_thumb = { Width: targetWidth }; // A paint occurred before host on_size.
    c.on_size(900, 600);
    assert.equal(resets, 1, `same geometry must retain thumbnail, dense=${dense}`);

    targetWidth = 175;
    c.on_size(950, 600);
    assert.equal(resets, dense ? 2 : 1, `ordinary resize refreshes dense thumbnail, dense=${dense}`);
    assert.equal(shadows, dense ? 2 : 1, `ordinary resize refreshes dense shadow, dense=${dense}`);
    c.on_size(950, 600);
    assert.equal(resets, dense ? 2 : 1, `repeated on_size must not reset again, dense=${dense}`);
}
console.log('PASS: GraphicBrowser scale reset once, host on_size, ordinary dense resize');

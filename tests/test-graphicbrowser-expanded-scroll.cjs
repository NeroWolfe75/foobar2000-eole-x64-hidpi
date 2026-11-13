const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
const path = 'themes/eole/js/WSHgraphicbrowser_trackinfos.js', source = fs.readFileSync(path, 'utf8');
const original = require('child_process').execFileSync('git', ['show', '2de61d6:' + path], {encoding: 'utf8'});
function expr(s, marker, from = 0) {
    const start = s.indexOf(marker, from); assert.ok(start >= 0, marker);
    const tail = s.slice(s.indexOf('function', start));
    for (const m of tail.matchAll(/}/g)) {
        const candidate = tail.slice(0, m.index + m[0].length);
        try { new vm.Script('(' + candidate + ')'); return candidate; } catch (_) {}
    }
    throw Error(marker);
}
function harness(s, dpi = 192, count = 10, width = 1200, height = 1400) {
    let factor = 1;
    const art = {Width: 300, Height: 300}, playlist = Array.from({length: count}, (_, i) => ({RawPath: 'track' + i}));
    playlist.Count = count;
    const c = vm.createContext({
        cScrollBar: {}, browserScroll: {}, browserScrollBase: {}, cFilterBox: {},
        EoleScaling: {scale: n => Math.round(n * factor), getFactor: () => factor,
            onNotify(name, value) { if (name !== 'interface_scaling_mode') return false; factor = value; return true; }},
        window: {DPI: dpi, Width: width, Height: height, IsVisible: true, Repaint() {}},
        properties: {showlistheightMin: 107, showlistheightMinCover: 147, showlistheightMinCoverGrid: 107,
            showlistCoverMaxSize: 300, showlistCoverMinSize: 132, showlistCoverMargin: 28,
            showlistWidthMax: 1000, showlistShowCover: 2, showlistScrollbar: true, expandInPlace: true,
            thumbnailWidth: 100, marginLR: 10, TFgrouping: ''},
        browserFonts: {}, browserDateFont: null, colors: {}, ButtonStates: {normal: 0, hover: 1, hide: 2},
        trackinfoslib_state: {isActive: () => false}, nowplayinglib_state: {isActive: () => false},
        fb: {GetNowPlaying: () => null}, isImage: im => !!im, scroll: 0, scroll_: 0, repaint_main2: false,
        g_headerbar: {setButtons() {}}, g_filterbox: {onFontChanged() {}, getImages() {}},
        g_scrollbar: {w: 0, setSize() {}, setCursor() {}, check_scroll: n => n},
        brw: {x: 0, y: 0, w: width, h: height, marginTop: 0, CoverMarginTop: 15, headerBarHeight: 0, rowHeight: 154, totalColumns: 10,
            groups: [{pl: playlist}], groups_draw: [0], on_init() {}, showheaderbar() {},
            refresh_thumbnails() {}, refresh_shadows() {}},
        g_showlist: {idx: 0, drawn_idx: 0, rowIdx: 0, parentPanelName: 'brw', x: 0, y: 0, h: 0,
            rows_: [], columns: [], MarginLeft: 8, MarginRightFromCover: 10, MarginRightStandard: 42,
            columnWidthMin: 230, textBot: 4, marginCover: 28, hscr_height: 20, hscr_btn_w: 30,
            hscr_vpadding: 9, columnsOffset: 0, links: {}, genre: '', firstRow: 'Oceanborn', secondRow: 'Nightwish',
            length: '53:00', total_tracks: count + ' tracks', setCover() {this.showlist_img = art;}}
    });
    for (const name of ['browserPx', 'browserGrid', 'invalidateBrowserText', 'refreshBrowserScale', 'on_size'])
        vm.runInContext('var ' + name + ' = ' + expr(s, 'function ' + name + '('), c);
    const notifyStart = s.indexOf('function on_notify_data(');
    vm.runInContext(s.slice(notifyStart, s.indexOf('    switch(name)', notifyStart)) + '}', c);
    vm.runInContext('var updateBrowserFonts = function(){browserFontSize = 12 * EoleScaling.getFactor()};', c);
    const begin = s.indexOf('oShowList = function');
    for (const name of ['on_init', 'onFontChanged', 'setSize', 'reset', 'calcHeight', 'setMarginRight', 'setColumns', 'setColumnsOffset', 'draw'])
        vm.runInContext('g_showlist.' + name + ' = ' + expr(s, 'this.' + name + ' = function', begin), c);
    if (s.includes('this.getCoverGeometry = function'))
        vm.runInContext('g_showlist.getCoverGeometry = ' + expr(s, 'this.getCoverGeometry = function', begin), c);
    vm.runInContext('brw.setSize = ' + expr(s, 'this.setSize = function', s.indexOf('oBrowser = function')), c);
    c.oColumn = function() {this.rows = [];};
    const drawn = new Set();
    c.oRow = function(metadb, i) {this.itemIndex = i; this.isSelected = i === 2; this.h = c.g_showlist.textHeight; this.draw = () => drawn.add(i);};
    for (const key of ['album', 'artist', 'genre']) c.g_showlist.links[key] = {state: 0, setPosition() {}, changeState() {}};
    c.g_showlist.close_bt = {draw() {}, img: [{Height: 18}]};
    c.g_showlist.prev_bt = c.g_showlist.next_bt = {w: 30, draw() {}};
    for (const key of ['DT_LEFT', 'DT_RIGHT', 'DT_BOTTOM', 'DT_CALCRECT', 'DT_END_ELLIPSIS', 'DT_NOPREFIX']) c[key] = 0;
    const gr = new Proxy({}, {get: () => () => 0});
    c.updateBrowserFonts(); c.g_showlist.onFontChanged(); c.g_showlist.calcHeight(playlist, 0);
    function refresh(mode) {
        factor = mode === 'auto' ? dpi/96 : mode;
        c.refreshBrowserScale(); // real invalidate -> onFontChanged -> on_size -> setSize -> calcHeight(false) -> reset
        c.g_showlist.delta_ = c.g_showlist.h; c.scroll_ = c.brw.rowHeight;
        c.g_showlist.draw(gr);
    }
    return {c, refresh, draw: () => c.g_showlist.draw(gr), drawn};
}
const old = harness(original); old.refresh(1.5);
assert.ok(old.c.g_showlist.totalCols > old.c.g_showlist.totalColsVis);
assert.equal(old.c.g_showlist.hscr_visible, true);
assert.ok(old.c.g_showlist.rows_.some(row => row.h !== old.c.g_showlist.textHeight));
console.log('REPRODUCED: pre-15E.3a source retains stale expanded-album heights after scaling');
for (const dpi of [96, 192]) {
    const {c, refresh} = harness(source, dpi);
    const rows = c.g_showlist.rows_.slice();
    for (const mode of [1, 1.5, 2, 'auto', 1, 1.5, 2, 'auto']) {
        refresh(mode);
        assert.equal(c.g_showlist.totalCols, 2);
        assert.equal(c.g_showlist.hscr_visible, false);
        assert.equal(c.g_showlist.totalHeight, 10*c.g_showlist.textHeight);
        assert.deepEqual(c.g_showlist.rows_, rows);
        assert.ok(c.g_showlist.rows_.every((row, i) => row === rows[i]));
        assert.ok(c.g_showlist.rows_.every(row => row.h === c.g_showlist.textHeight));
        assert.equal(c.g_showlist.rows_[2].isSelected, true);
        assert.equal(c.g_showlist.columns.flatMap(col => col.rows).length, 10);
    }
}
console.log('PASS: real scale refresh of open ten-track album, DPI 96/192, no unnecessary horizontal scrollbar, row heights/identity/selection preserved');
let cases = 0, overflowing = 0;
for (const dpi of [96, 192]) for (const count of [0, 1, 11, 30, 100])
for (const width of [500, 1200]) for (const height of [900, 1400]) {
    const {c, refresh, draw, drawn} = harness(source, dpi, count, width, height);
    const rows = c.g_showlist.rows_.slice(), seen = new Map();
    for (const mode of [1, 1.25, 1.5, 1.75, 2, 'auto', 1, 1.5, 2, 'auto']) {
        refresh(mode);
        const list = c.g_showlist;
        assert.deepEqual(list.rows_, rows);
        assert.equal(list.columns.flatMap(col => col.rows).length, count);
        assert.ok(list.rows_.every(row => row.h === list.textHeight));
        assert.equal(list.totalHeight, (count + (count % 2 && list.totalColsVisMax > 1 ? 1 : 0))*list.textHeight);
        assert.equal(list.hscr_visible, list.totalCols > list.totalColsVis);
        const geometry = [list.h, list.totalCols, list.totalColsVis, list.columnWidth, list.coverRealSize];
        if (seen.has(mode)) assert.deepEqual(geometry, seen.get(mode)); else seen.set(mode, geometry);
        // Compare retained-row resize with a fresh calculation at the same scale.
        list.calcHeight(c.brw.groups[0].pl, 0);
        assert.deepEqual([list.h, list.totalCols, list.totalColsVis, list.columnWidth, list.coverRealSize], geometry);
        // Restore original row objects so the next scale change also tests retained state.
        list.rows_ = rows.slice(); list.setColumns(0);
        // setColumns adds the scrollbar height; calcHeight resets it from base metrics.
        list.calcHeight(c.brw.groups[0].pl, 0, 0, false);
        list.delta_ = list.h;
        drawn.clear();
        for (let offset = 0; offset <= Math.max(0, list.totalCols - list.totalColsVis); offset++) {
            list.setColumnsOffset(offset); draw();
        }
        assert.equal(drawn.size, count, JSON.stringify({dpi, count, width, height, mode, h:list.h, padding:list.paddingTop, columns:list.totalCols, visible:list.totalColsVis, delta:list.delta_, y:list.y}));
        if (list.totalCols > list.totalColsVis) overflowing++;
        cases++;
    }
}
assert.ok(overflowing > 0);
console.log(`PASS: ${cases} additional scale/width/height/list cases, odd/empty/long albums, fresh-vs-retained layout, necessary scrollbar and access to all tracks`);

// Follow the production notification through on_size and the expanded-list layout.
{
    const {c, draw, drawn} = harness(source, 192, 100, 500, 900);
    const list = c.g_showlist, rows = list.rows_, groups = c.brw.groups;
    const last = () => Math.max(0, list.totalCols - list.totalColsVis);
    assert.ok(last() > 0, 'long album needs horizontal scrolling');
    list.setColumnsOffset(last());
    for (const factor of [1.5, 2, 1]) {
        const previous = list.columnsOffset;
        c.scroll_ = c.scroll = c.brw.rowHeight / 2;
        const anchor = c.scroll_ / c.brw.rowHeight * c.brw.totalColumns;
        c.on_notify_data('interface_scaling_mode', factor);
        assert.ok(last() >= previous, `${factor}x keeps the selected column available`);
        assert.equal(list.columnsOffset, Math.min(previous, last()), `${factor}x offset clamped to available columns`);
        assert.equal(list.hscr_cursor_pos, list.columnsOffset * list.hscr_step_width);
        assert.equal(list.rows_, rows); assert.equal(c.brw.groups, groups);
        assert.equal(rows[2].isSelected, true);
        assert.ok(Math.abs(c.scroll_ / c.brw.rowHeight * c.brw.totalColumns - anchor) < 1e-8);
        list.delta_ = list.h;
        drawn.clear(); draw();
        assert.ok(drawn.size > 0, `${factor}x visible tracks render without mouse input`);
        assert.ok(drawn.has(list.columns[list.columnsOffset].rows[0].itemIndex), 'restored column is rendered');
    }
    list.setColumnsOffset(last());
    const previous = list.columnsOffset;
    c.window.Height = 1400;
    c.on_notify_data('interface_scaling_mode', 1);
    assert.ok(last() < previous, 'taller panel reduces the required column count');
    assert.equal(list.columnsOffset, Math.min(previous, last()), 'fewer columns clamp the old offset');
    const nextAlbum = [{RawPath: 'another album'}]; nextAlbum.Count = 1;
    c.brw.groups.push({pl: nextAlbum}); c.brw.groups_draw.push(1);
    list.calcHeight(nextAlbum, 1); // normal content change uses the default offset
    assert.equal(list.columnsOffset, 0, 'a new album starts at its first column');
}
console.log('PASS: EoleScaling notification retains/clamps expanded-column offset, preserves rows and scroll, renders immediately; album change resets');

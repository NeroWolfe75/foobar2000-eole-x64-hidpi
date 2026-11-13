const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
const source = fs.readFileSync('themes/eole/js/WSHsmoothplaylist_trackinfos.js', 'utf8');
const common = fs.readFileSync('themes/eole/js/JStheme_common.js', 'utf8');
function fn(name) {
    const start = source.indexOf('function ' + name + '(');
    assert.ok(start >= 0);
    return source.slice(start, source.indexOf('\n}', start) + 2);
}
// Execute the original sizing methods and allocation statements, not copies of their formulas.
const browserStart = source.indexOf('oBrowser = function');
const sizeStart = source.indexOf('    this.setSize = function', browserStart);
const sizeEnd = source.indexOf('\n    };', sizeStart) + 7;
const drawStart = source.indexOf('    this.draw = (gr) => {', browserStart);
const dimensionsStart = source.indexOf('var aw =', drawStart);
const dimensionsEnd = source.indexOf(';', source.indexOf('var ah =', dimensionsStart)) + 1;
const dimensions = source.slice(dimensionsStart, dimensionsEnd);
const allocationPattern = /var playingText = gdi\.CreateImage\([^;]+;/g;
const allocations = [...source.matchAll(allocationPattern)];
assert.equal(allocations.length, 2);
const progressBlocks = allocations.map(match => {
    const start = source.lastIndexOf('if(properties.drawProgressBar &&', match.index);
    return source.slice(start, match.index + match[0].length) + '\n}}';
});
assert.match(allocations[0][0], /Math\.ceil/);
assert.equal(allocations[1][0], 'var playingText = gdi.CreateImage(total_size+15, ah);');
let factor = 1, dpi = 96, calls = 0, minimumWidth = Infinity, minimumHeight = Infinity;
const c = vm.createContext({
    window: {get DPI() { return dpi; }, Width: 0, Height: 0, IsVisible: true},
    globalProperties: {
        miniMode_minwidth: Number(common.match(/miniMode_minwidth:\s*(\d+)/)[1]),
        minMode_minheight: Number(common.match(/minMode_minheight:\s*(\d+)/)[1])
    },
    EoleScaling: {getFactor: () => factor, scale: n => Math.round(n * factor)},
    g_instancetype: 0, g_fsize: 12, cScrollBar: {}, cPlaylistManager: {}, cover: {},
    cFilterBox: {default_h: 20, default_w: 120}, main_panel_state: {isEqual: () => false},
    getProperty: (key, fallback) => fallback, first_on_size: true,
    g_first_populate_done: false, update_size: false, scroll: 0, scroll_: 0,
    check_scroll: n => n, g_filterbox: {setSize() {}},
    properties: {showHeaderBar: true, defaultHeaderBarHeight: 40, defaultRowHeight: 30,
        groupHeaderRowsNumberSimple: 3, groupHeaderRowsNumberDouble: 4, doubleRowPixelAdds: 13,
        addedRows_end_default: 0, track_gradient_size: 13, drawProgressBar: true, AlbumArtProgressbar: true},
    cNowPlaying: {flashescounter: 0, flashEnable: false}, track_num_part: 1,
    track_time_part: '3:00', g_elapsed_seconds: 30, g_total_seconds: 180,
    gdi: {CreateImage(w, h) {
        assert.ok(Number.isInteger(w) && w > 0 && Number.isInteger(h) && h > 0, `invalid bitmap ${w} x ${h}`);
        calls++; minimumWidth = Math.min(minimumWidth, w); minimumHeight = Math.min(minimumHeight, h);
        return {Width: w, Height: h};
    }}, brw: null
});
vm.runInContext(source.slice(0, source.indexOf('// Typography only:')), c);
vm.runInContext(fn('get_metrics') + '\n' + fn('on_size'), c);
vm.runInContext('var browser = {scrollbar: {setSize() {}, updateScrollbar() {}}};\n' +
    source.slice(sizeStart, sizeEnd).replace('this.setSize', 'browser.setSize'), c);
const geometry = new vm.Script('(function(){' + dimensions + '\nreturn [aw,ah];}).call(browser)');
const programs = progressBlocks.map(block => new vm.Script('(function(){' + dimensions + '\n' + block + '}).call(browser)'));
let cases = 0;
for (dpi of [96, 192]) for (const adjust of [-5, 0, 5]) for (const row of [10, 26, 30, 70])
for (const double of [false, true]) for (factor of [dpi / 96, 1, 1.25, 1.5, 1.75, 2, 1, dpi / 96, 1])
for (const width of [0, 1, 149, 150, 301, 2409]) for (const height of [0, 1, 200, 900]) {
    c.g_fsize = 12 * dpi / 96 + adjust;
    c.properties.defaultRowHeight = row;
    c.properties.doubleRowText = double;
    c.brw = null; c.get_metrics(false, true);
    c.brw = c.browser;
    c.window.Width = width; c.window.Height = height;
    c.on_size();
    const before = Array.from(geometry.runInContext(c));
    for (c.track_num_part of [1, 10]) for (c.g_total_seconds of [0, 180]) {
        c.track_time_part = c.g_total_seconds ? '3:00' : 'ON AIR';
        programs[double ? 0 : 1].runInContext(c);
    }
    c.get_metrics(false, true);
    assert.deepEqual(Array.from(geometry.runInContext(c)), before);
    cases++;
}
// Original progress/album-art/flash predicates must prevent allocation when disabled.
for (const program of programs) for (const state of ['progress', 'art', 'flash']) {
    c.properties.drawProgressBar = state !== 'progress';
    c.properties.AlbumArtProgressbar = state !== 'art';
    c.cNowPlaying.flashEnable = state === 'flash'; c.cNowPlaying.flashescounter = 5;
    const before = calls; program.runInContext(c); assert.equal(calls, before);
}
// The full draw path gates track iteration on nonempty rows and a current playing item.
assert.ok(source.indexOf('if(this.rows.length > 0)', drawStart) < allocations[1].index);
assert.ok(source.includes('if(fb.IsPlaying && plman.PlayingPlaylist == g_active_playlist)'));
assert.ok(source.includes('if(this.nowplaying && this.rows[i].playlistTrackId_original == this.nowplaying.PlaylistItemIndex)'));
assert.ok(source.includes('if(first_on_size) on_size();'));
// Execute the complete real draw method for empty/loading playlists: neither allocates progress art.
const drawEnd = source.indexOf('\n    this.selectGroupTracks =', drawStart);
vm.runInContext('(function(){' + source.slice(drawStart, drawEnd) + '}).call(browser)', c);
Object.assign(c, {
    colors: {}, smoothFonts: {}, layout_state: {isEqual: () => false},
    g_resizing: {showResizeBorder: () => false},
    DT_CENTER: 1, DT_BOTTOM: 2, DT_CALCRECT: 4, DT_END_ELLIPSIS: 8, DT_NOPREFIX: 16, DT_TOP: 32
});
c.g_filterbox.inputbox = {text: ''};
c.plman = {GetPlaylistName: () => 'Test playlist'}; c.g_active_playlist = 0;
c.browser.rows = []; c.properties.showHeaderBar = false;
const gr = new Proxy({}, {get: () => () => {}});
for (const ready of [false, true]) {
    c.repaint_main = true; c.repaintforced = false; c.g_first_populate_done = ready;
    const before = calls; c.browser.draw(gr); assert.equal(calls, before);
}
// List length and cached artwork are not inputs to the real sizing/allocation statements.
c.g_first_populate_done = false;
c.properties.drawProgressBar = c.properties.AlbumArtProgressbar = true;
c.cNowPlaying.flashEnable = false;
for (const count of [1, 10000]) for (const artwork of [null, {Width: 64, Height: 64}, {Width: 3000, Height: 2000}]) {
    c.browser.rows = Array(count).fill({}); c.browser.groups = [{g_wallpaperImg: artwork}];
    const before = Array.from(geometry.runInContext(c));
    c.get_metrics(false, true);
    assert.deepEqual(Array.from(geometry.runInContext(c)), before);
    programs[1].runInContext(c);
}
console.log(`PASS: ${cases} real metrics/resize cases, ${calls} strict GDI allocations; minimum ${minimumWidth} x ${minimumHeight}; both progress paths, DPI/scales/zoom/row limits, repeated sizing and disabled predicates`);

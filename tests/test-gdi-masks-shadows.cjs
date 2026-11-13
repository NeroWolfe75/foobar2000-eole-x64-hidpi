const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
const now = fs.readFileSync('themes/eole/js/WSHnowplaying.js', 'utf8');
const browser = fs.readFileSync('themes/eole/js/WSHgraphicbrowser_trackinfos.js', 'utf8');
const common = fs.readFileSync('themes/eole/js/JStheme_common.js', 'utf8');
const baseline = require('child_process').execFileSync('git', ['show', '2de61d6:themes/eole/js/WSHgraphicbrowser_trackinfos.js'], {encoding: 'utf8'});
// Find the complete original function, compiling candidates rather than counting braces in strings/comments.
function expression(source, marker, from = 0) {
    const start = source.indexOf(marker, from); assert.ok(start >= 0, marker);
    const tail = source.slice(source.indexOf('function', start));
    for (const match of tail.matchAll(/\n[\t ]*}/g)) {
        const candidate = tail.slice(0, match.index + match[0].length);
        try { new vm.Script('(' + candidate + ')'); return candidate; } catch (_) {}
    }
    throw Error('Unterminated ' + marker);
}
function install(c, source, object, names, from) {
    for (const name of names) vm.runInContext(object + '.' + name + ' = ' + expression(source, 'this.' + name + ' = function', from), c);
}
let factor = 1, allocations = 0;
const attempts = [], coverDraws = [], gr = new Proxy({MeasureString: () => ({Width: 51.25, Height: 17.5}),
    DrawImage(im, x, y, w, h) { if (im === c.list?.showlist_img) coverDraws.push({x, y, w, h}); }
}, {get: (o, k) => o[k] || (() => {})});
function image(w, h) {
    assert.ok(Number.isInteger(w) && w > 0 && Number.isInteger(h) && h > 0, `invalid bitmap ${w} x ${h}`);
    return {Width: w, Height: h, GetGraphics: () => gr, ReleaseGraphics() {}, StackBlur() {}, ApplyMask() {},
        Resize: (w, h) => image(w, h), Clone: (x, y, w, h) => image(w, h)};
}
const c = vm.createContext({
    gdi: {CreateImage(w, h) { attempts.push([w, h]); allocations++; return image(w, h); }},
    EoleScaling: {scale: n => Math.round(n * factor), getFactor: () => factor},
    cScrollBar: {}, globalProperties: {keepProportion: true, ResizeQLY: 2},
    properties: {circleMode: true, coverNoPadding: false, showRating: false, showVisualization: false},
    trackinfostext_state: {isActive: () => true}, Visualization_top_m: 0,
    window: {NotifyOthers() {}, Repaint() {}, Height: 800}, colors: {},
    GetGrey: () => 0, isImage: im => !!im && typeof im === 'object',
    positionButtons() { if (c.g_cover) c.g_cover.inner_circle_size = 8; },
    Randomsetfocus: false, fb: {IsPlaying: false, GetNowPlaying: () => null},
    ww: 300, wh: 500, buttons: {}, ButtonStates: {}, cover: {}, scroll_: 0, repaint_main2: false
});
vm.runInContext('var FormatCover = ' + expression(common, 'function FormatCover('), c);
vm.runInContext('var oCover = ' + expression(now, 'oCover = function') + '; var g_cover = new oCover();', c);
let nowCases = 0;
for (const dpi of [96, 192]) for (const mode of ['auto', 1, 1.25, 1.5, 1.75, 2, 1, 'auto', 1]) {
    factor = mode === 'auto' ? dpi / 96 : mode;
    for (const [w, h] of [[0, 0], [1, 1], [40, 70], [301, 501]])
    for (const [aw, ah] of [[10, 10], [1, 4000], [4000, 1], [601, 797]])
    for (const keep of [false, true]) {
        c.ww = w; c.wh = h; c.globalProperties.keepProportion = keep;
        c.g_cover.setArtwork(image(aw, ah), true, aw === 10, false, null);
        c.g_cover.setSize(w, h); c.g_cover.ResetMask(); c.g_cover.btn_shadow = false;
        c.g_cover.isHover = true;
        c.g_cover.draw(gr, 0, 0); // real resize -> FormatCover -> draw -> mask + button shadow
        assert.ok(c.g_cover.coverMask.Width > 0 && c.g_cover.btn_shadow.Width > 0);
        nowCases++;
    }
}
vm.runInContext('var browserPx = function(n){return EoleScaling.scale(n)}; var browserGrid = ' +
    expression(browser, 'function browserGrid(') + '; var createCoverShadowStack = ' + expression(browser, 'function createCoverShadowStack('), c);
const browserStart = browser.indexOf('oBrowser = function');
c.brw = {groups: [], groups_draw: [], GetAlbumCover: null};
install(c, browser, 'brw', ['setSize', 'GetAlbumCover', 'DefineCircleMask', 'DefineDateCircleBG', 'FormatThumb'], browserStart);
c.properties = {thumbnailWidth: 100, marginLR: 10, showCoverShadow: true, CoverShadowOpacity: 100,
    circleMode: true, showdateOverCover: true, extractYearFromDate: true};
c.browserFontSize = 24;
c.g_image_cache = {hit: () => null};
let gridCases = 0;
for (const dpi of [96, 192]) for (const mode of ['auto', 1, 1.25, 1.5, 1.75, 2, 1, 'auto', 1]) {
    factor = mode === 'auto' ? dpi / 96 : mode;
    for (const dense of [false, true]) for (const w of [0, 1, 17, 150, 500])
    for (const art of [null, image(1, 4000), image(4000, 1), image(601, 797)]) {
        c.properties.CoverGridNoText = dense;
        c.brw.groups = [{cover_img: art, date: '2026-11-07', year: '2026', discnb: '?'}];
        c.brw.coverMask = c.brw.dateCircleBG = c.brw.cover_shadow = null;
        c.brw.setSize(0, 0, w, 0); // real panel sizing -> browserGrid
        c.brw.GetAlbumCover(0); // real original artwork -> FormatCover
        if (c.brw.groups[0].cover_img_thumb) c.brw.FormatThumb(0); // mask, shadow, date background
        else assert.equal(art, null);
        gridCases++;
    }
}
// Expanded album: execute real font/height/column/draw chain with one short album.
c.list = {};
const showStart = browser.indexOf('oShowList = function');
install(c, browser, 'list', ['on_init', 'onFontChanged', 'calcHeight', 'getCoverGeometry', 'setMarginRight', 'setColumns', 'draw', 'check'], showStart);
c.oColumn = function() { this.rows = []; };
c.oRow = function() { this.h = c.list.textHeight; this.draw = this.check = () => {}; };
c.trackinfoslib_state = c.nowplayinglib_state = {isActive: () => false};
c.g_filterbox = {isActive: false}; c.g_scrollbar = {w: 0};
c.properties = {showlistheightMin: 107, showlistheightMinCover: 147, showlistheightMinCoverGrid: 107,
    showlistCoverMaxSize: 300, showlistCoverMinSize: 132, showlistCoverMargin: 28, showlistWidthMax: 1000,
    showlistShowCover: 2, showlistScrollbar: true, showCoverShadow: true, CoverShadowOpacity: 100};
const playlist = [{RawPath: 'test'}]; playlist.Count = 1;
Object.assign(c.brw, {x: 0, y: 0, w: 600, h: 500, rowHeight: 200, marginTop: 0, totalColumns: 3,
    groups: [{pl: playlist}], groups_draw: [0], marginLR: 0, thumbnailWidth: 200});
Object.assign(c.list, {idx: 0, drawn_idx: 0, rowIdx: 0, parentPanelName: 'brw',
    MarginLeft: 8, MarginRightFromCover: 10, MarginRightStandard: 42, columnWidthMin: 230,
    textBot: 4, rows_: [], columns: [], hscr_height: 20, x: 0, w: 600, showlist_img: image(300, 300)});
c.list.genre = ''; c.list.links = Object.fromEntries(['album', 'artist', 'genre'].map(k => [k, {state: 0, containXY: () => false, onMouse() {}, setPosition() {}, changeState() {}}]));
c.list.prev_bt = c.list.next_bt = {w: 30, draw() {}, checkstate() {}};
c.list.close_bt = {checkstate() {}}; c.list.play_bt = {state: 0, changeState() {}};
c.list.isHover_hscrollbar = () => false; c.g_showlist = c.list;
c.g_cursor = {setCursor() {}}; c.IDC_ARROW = 1; c.IDC_HAND = 2;
c.ButtonStates = {normal: 0, hover: 1, hide: 2}; c.brw.repaint = () => {};
c.properties.TFgrouping = '';
c.browserFonts = {};
for (const name of ['DT_LEFT', 'DT_RIGHT', 'DT_BOTTOM', 'DT_CALCRECT', 'DT_END_ELLIPSIS', 'DT_NOPREFIX']) c[name] = 0;
c.oldList = {...c.list, rows_: [], columns: []};
install(c, baseline, 'oldList', ['on_init', 'onFontChanged', 'calcHeight', 'setMarginRight', 'setColumns', 'draw'], baseline.indexOf('oShowList = function'));
let showCases = 0;
const failures = [];
let omitted = 0, preserved = 0;
const geometries = new Map();
for (const dpi of [96, 192]) for (const adjust of [-5, 0, 5]) for (const mode of ['auto', 1, 1.25, 1.5, 1.75, 2, 1, 'auto', 1])
for (const dense of [false, true]) for (const w of [1, 150, 600, 1200]) for (const h of [0, 300, 800]) {
    factor = mode === 'auto' ? dpi / 96 : mode;
    c.browserFontSize = (12 * dpi / 96 + adjust) * factor / (dpi / 96);
    c.window.Height = h; c.brw.w = c.list.w = w;
    c.properties.CoverGridNoText = dense;
    c.brw.rowHeight = 100 * factor + 24 * factor + 30 * factor;
    c.oldList.marginCover = c.browserPx(28);
    c.oldList.onFontChanged(); c.oldList.calcHeight(playlist, 0);
    if (!dense && (!Number.isInteger(c.oldList.coverRealSize) || c.oldList.coverRealSize <= 0)) failures.push(c.oldList.coverRealSize);
    c.list.onFontChanged();
    c.list.calcHeight(playlist, 0); // includes real setColumns
    if (Number.isInteger(c.oldList.coverRealSize) && c.oldList.coverRealSize > 0 &&
        c.oldList.coverRealSize <= w - 2*c.list.marginCover &&
        c.oldList.coverRealSize <= c.list.h - c.list.marginTop - c.list.marginBot - 2*c.list.marginCover) {
        assert.equal(c.list.coverRealSize, c.oldList.coverRealSize); preserved++;
    }
    const first = [c.list.h, c.list.CoverSize, c.list.coverRealSize];
    const key = JSON.stringify([dpi, adjust, factor, dense, w, h]);
    if (geometries.has(key)) assert.deepEqual(first, geometries.get(key));
    else geometries.set(key, first);
    c.list.calcHeight(playlist, 0);
    assert.deepEqual([c.list.h, c.list.CoverSize, c.list.coverRealSize], first);
    c.list.delta = 1; c.list.delta_ = c.list.h; c.list.cover_shadow = null;
    assert.ok(Number.isInteger(c.list.coverRealSize) && c.list.coverRealSize >= 0);
    // Keep the expanded row in the viewport, just as when opening an album.
    c.scroll_ = c.brw.rowHeight;
    for (const shadow of [false, true]) {
        c.properties.showCoverShadow = shadow; c.list.cover_shadow = null;
        const before = allocations;
        const drawn = coverDraws.length;
        assert.doesNotThrow(() => c.list.draw(gr));
        assert.equal(allocations - before, shadow && c.list.coverRealSize > 0 ? 1 : 0);
        if (c.list.coverRealSize > 0) {
            assert.equal(c.list.cover_x, c.list.getCoverGeometry().x);
            assert.equal(c.list.cover_y, c.list.getCoverGeometry().y);
            assert.ok(c.list.cover_x >= c.list.x + c.list.marginCover);
            assert.ok(c.list.cover_y + c.list.coverRealSize <= c.list.y + c.list.h - c.list.marginBot - c.list.marginCover);
            assert.ok(c.list.cover_x - 8 >= c.list.x && c.list.cover_y - 8 >= c.list.y);
            assert.ok(c.list.cover_x + c.list.coverRealSize + 12 <= c.list.x + w);
            assert.ok(c.list.cover_y + c.list.coverRealSize + 12 <= c.list.y + c.list.h);
            assert.deepEqual(coverDraws[drawn], {x: c.list.cover_x, y: c.list.cover_y, w: c.list.coverRealSize, h: c.list.coverRealSize});
            if (c.list.coverRealSize === c.oldList.coverRealSize) assert.equal(c.list.cover_x, c.list.x + w - c.list.CoverSize + c.list.marginCover);
            c.list.check('move', c.list.cover_x + c.list.coverRealSize/2, c.list.cover_y + c.list.coverRealSize/2);
            assert.equal(c.list.isHoverCover, true);
            c.list.check('move', c.list.cover_x + c.list.coverRealSize, c.list.cover_y + c.list.coverRealSize/2);
            assert.equal(c.list.isHoverCover, false);
            const allocated = allocations; c.list.draw(gr); assert.equal(allocations, allocated);
        } else {
            assert.equal(c.list.cover_x, -1); assert.equal(c.list.isHoverCover, false); omitted++;
            assert.equal(coverDraws.length, drawn);
            c.list.check('move', 0, 0); assert.equal(c.list.isHoverCover, false);
        }
    }
    showCases++;
}
assert.equal(failures.length, 362);
assert.ok(failures.includes(-85)); assert.ok(failures.includes(17.75));
assert.ok(omitted > 0);
assert.ok(preserved > 0);
// Legacy non-stack shadow helpers have no callers in either panel; don't manufacture reachability.
assert.equal((browser.match(/\bcreateCoverShadow\(/g) || []).length, 1);
assert.equal((now.match(/\.createCoverShadow\s*(?:\(|=)/g) || []).length, 1);
console.log(`PASS: ${nowCases} NowPlaying and ${gridCases} grid chains, strict bitmap/resize bounds, DPI/scales/tiny panels/extreme artwork/fallback/date masks`);
console.log(`PASS: ${showCases} expanded-album chains with shadows on/off, all ${failures.length} former invalid-size scenarios safe; ${omitted} no-space draws omitted, ${preserved} ordinary geometries preserved, real draw/hit-test and shadow reuse`);

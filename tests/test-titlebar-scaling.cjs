// Actual theme functions in a mocked JSplitter host; not a rendering test.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const layout = require('../themes/eole/js/JSlayout.js');
const read = name => fs.readFileSync('themes/eole/js/' + name, 'utf8');
const noop = () => {};
const files = new Set();
let notifications = 0, fullscreen = false;
const gr = new Proxy({ CalcTextWidth: text => text.length * 12 }, { get: (o, k) => o[k] || noop });
function bitmap(w = 20, h = 20, resized = false) {
    return { Width: w, Height: h, GetGraphics: () => gr, ReleaseGraphics: noop,
        Resize(w, h) { assert(!resized, 'never resize an already scaled image'); return bitmap(w, h, true); } };
}
const ctx = vm.createContext({
    console, include: noop, theme_img_path: 'themes/eole/img', layout_transition: false,
    globalProperties: {}, fb: { ProfilePath: '', IsPlaying: false },
    window: { DPI: 192, Width: 2409, Height: 128, GetProperty: (k, v) => v, SetProperty: noop,
        Repaint: noop, NotifyOthers() { notifications++; } },
    SettingsPath: 'test/', utils: { Glob: p => [...files].filter(f => f.startsWith(p.slice(0, -1))) },
    g_files: { FileExists: p => files.has(p), CreateTextFile: p => { files.add(p); return { Close: noop }; },
        DeleteFile: p => files.delete(p), MoveFile: (a, b) => { files.delete(a); files.add(b); } },
    gdi: { Image: path => { const png = fs.readFileSync(path.replaceAll('\\', '/')); return bitmap(png.readUInt32BE(16), png.readUInt32BE(20)); }, CreateImage: bitmap },
    g_font: { normal: { Size: 24 }, min1: { Size: 23 }, plus1: { Size: 25 } },
    g_uihacks: { getFullscreenState: () => fullscreen, getMainWindowState: () => 0, SetPseudoCaption: noop },
    EoleDpiDiagnostics: { sized: noop }, g_tooltip: { Deactivate: noop },
    g_cursor: { setCursor: noop }, RGB: () => 0,
    ButtonStates: { normal: 0, hover: 1, down: 2, active: 3 },
    IDC_ARROW: 0, WindowState: { Normal: 0 }, DT_LEFT: 0, DT_VCENTER: 0, DT_CALCRECT: 0, DT_NOPREFIX: 0, DT_END_ELLIPSIS: 0,
    button: function(a, b, c) { this.img = [a, b, c]; this.draw = noop; this.checkstate = noop; this.changeState = noop; },
    oInputbox: function() {
        this.text = ''; this.check = noop;
        this.setSize = function(w, h) { this.w = w; this.h = h; };
        this.draw = noop;
    }
});
vm.runInContext(read('JSstate.js'), ctx);
vm.runInContext(read('JSbutton.js'), ctx);
vm.runInContext(read('WSHtitle_bar.js').replace(/^on_init\(\);\r?$/m, ''), ctx);
ctx.titleFonts = ctx.g_font;
ctx.updateTitleFonts = ctx.updateTitleSearchFont = () => {}; // Typography tested separately.
ctx.colors.icons_folder = '';
ctx.g_panel = new ctx.oPanel('test', () => { ctx.SetCaptionTitleSize(); ctx.g_searchbox.on_size(); });
ctx.resetTitleBarMetrics();
ctx.build_images();
ctx.g_searchbox = new ctx.oSearch();
ctx.adapt_buttons_to_layout();
ctx.g_searchbox.inputbox.text = 'preserve search';
ctx.g_searchbox.inputbox.edit = true;
const font = ctx.g_font.normal;
for (const compact of [0, 1, 2]) for (const mini of [0, 1]) for (const fsMode of [false, true]) {
    ctx.compact_titlebar.value = compact;
    ctx.layout_state.value = mini;
    fullscreen = fsMode;
    for (const mode of [1, 2, 3, 4, 5, 0, 1, 0, 3, 1]) {
        ctx.EoleScaling.setMode(mode);
        const factor = [2, 1, 1.25, 1.5, 1.75, 2][mode];
        const px = n => Math.round(n * factor);
        const logicalHeight = mini || !compact ? 64 : compact === 1 ? 36 : 50;
        ctx.window.Height = px(logicalHeight);
        const before = notifications;
        ctx.refreshTitleBarScale();
        ctx.on_paint(gr);
        ctx.on_paint(gr);
        assert.equal(notifications, before, 'refresh must not notify other panels');
        assert.equal(ctx.g_searchbox.inputbox.text, 'preserve search');
        assert.equal(ctx.g_searchbox.inputbox.edit, true);
        assert.equal(ctx.properties.full_titlebar_height, px(64));
        assert.equal(ctx.properties.compact_titlebar_height, px(36));
        assert.equal(ctx.properties.compact_titlebar_big_height, px(50));
        assert.equal(ctx.buttons.Close.w, px(mini ? 36 : compact === 2 ? 50 : 45));
        assert.equal(ctx.buttons.Library.N_img.Width, px(fs.readFileSync('themes/eole/img/icons/library_icon.png').readUInt32BE(16)));
        assert.equal(ctx.buttons.Library.font, compact === 2 ? ctx.g_font.plus1 : font, 'CUI font must not be scaled');
        assert.equal(ctx.g_searchbox.images.resetIcon_off.Width, px(18));
        assert(ctx.g_searchbox.w >= 0 && ctx.g_searchbox.h >= 0);
        for (const group of compact && !mini ? [ctx.compact_btns, ctx.window_btns] : [ctx.topleft_btns, ctx.main_panel_btns, ctx.additional_btns, ctx.window_btns]) {
            if (group.hide) continue;
            for (const { obj: b } of Object.values(group.buttons)) {
                if (!b.visible) continue;
                assert(Number.isFinite(b.x + b.y + b.w + b.h), b.name);
                assert(b.y + b.h <= ctx.window.Height, b.name + ' below container');
                assert.equal(group.chooseButton(b.x + b.w / 2, b.y + b.h / 2), b, b.name);
                assert.equal(b.containXY(b.x + b.w + 1, b.y + b.h / 2), false);
            }
        }
        const state = { layout_state: mini, compacttitlebar: compact, main_panel_state: 0, rightplaylist_width: 300, nowplayinglib_state: 1, trackinfoslib_state: 0 };
        const original = layout.calculate('root', 2409, 1466, state);
        const scaled = layout.calculate('root', 2409, 1466, state, px(40), px(logicalHeight));
        assert.equal(scaled.top_bar.rect[3], ctx.window.Height);
        assert.equal(scaled.library.rect[1], ctx.window.Height);
        assert.equal(scaled.library.rect[3] + ctx.window.Height, original.library.rect[3] + logicalHeight);
        assert.deepEqual(scaled.controls, original.controls);
        for (const kind of ['controls', 'library', 'playlists', 'playlist_panel', 'filters', 'artist_info', 'lyrics']) {
            assert.deepEqual(layout.calculate(kind, 2409, 600, state, px(40), px(logicalHeight)), layout.calculate(kind, 2409, 600, state, px(40)));
        }
        for (const width of [600, 1200, 2409]) for (const hidden of [true, false]) {
            ctx.window.Width = width;
            ctx.g_searchbox.hide = hidden;
            ctx.buttons.ShowSearch.setVisibility(hidden);
            ctx.on_size();
            ctx.on_paint(gr);
            const right = compact && !mini ? width - ctx.window_btns.getWidth(true) : width - ctx.cSearchBox.marginRight - (hidden ? 0 : ctx.g_searchbox.w);
            if (!mini) for (const key of ['Library', 'Playlists', 'Artist_Bio', 'Lyrics', 'Visualization']) {
                const b = ctx.buttons[key];
                if (b.visible) assert(b.x + b.w <= right, key + ' overlaps right controls/search');
            }
            if (!hidden && ctx.g_searchbox.hasRoom()) assert(ctx.g_searchbox.x >= 0);
        }
        ctx.window.Width = 2409;
        ctx.g_searchbox.hide = false;
        // Rebuilding button references must not resize their bitmap again.
        ctx.build_buttons();
        assert.equal(ctx.buttons.Library.N_img.Width, px(fs.readFileSync('themes/eole/img/icons/library_icon.png').readUInt32BE(16)));
    }
}
ctx.window.DPI = 96;
ctx.EoleScaling.setMode(0);
ctx.refreshTitleBarScale();
assert.equal(ctx.properties.full_titlebar_height, 64);
const unrelated = new ctx.JSButton(0, 0, 20, 20, '', 'other');
assert.equal(unrelated.scaleGeometry(10), 10, 'other panels retain unscaled JSButton geometry');
const beforeNotify = notifications;
ctx.on_notify_data('interface_scaling_mode', 5);
assert.equal(ctx.properties.full_titlebar_height, 128);
assert.equal(notifications, beforeNotify);
const children = {};
ctx.layout_state.value = 0;
ctx.compact_titlebar.value = 0;
const root = vm.createContext({
    include: noop, fb: ctx.fb, eoleContainer: 'root', eoleStates: ctx.eoleStates,
    EoleScaling: ctx.EoleScaling, EoleDpiDiagnostics: ctx.EoleDpiDiagnostics,
    window: { Width: 2409, Height: 1466, Repaint: noop, GetPanel: name => ({
        Move: (...rect) => { children[name] = rect; }, Show: noop
    }) }
});
vm.runInContext(read('JSlayout.js'), root);
assert.equal(children.top_bar[3], 128);
const controlsBefore = children.controls;
root.on_notify_data('interface_scaling_mode', 1);
assert.equal(children.top_bar[3], 64);
// Task 08: Root now scales Controls too; TitleBar must still keep its own boundary.
assert.equal(children.controls[3], controlsBefore[3] / 2);
assert.equal(children.controls[1] + children.controls[3], 1466);
assert.equal(children.controls[2], controlsBefore[2]);
assert.equal(notifications, beforeNotify);
console.log('PASS: TitleBar modes/scales, layout boundaries, hit tests, CUI font, source images, search preservation, no accumulation or rebroadcast, other containers');

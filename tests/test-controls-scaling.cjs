// Execute Controls in a mocked JSplitter host. Real GDI/COM still needs manual testing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const cp = require('node:child_process');
const layout = require('../themes/eole/js/JSlayout.js');
const read = name => fs.readFileSync('themes/eole/js/' + name, 'utf8');
const noop = () => {};
function host(source) {
    const files = new Set(), tasks = new Map(), text = [], images = [];
    let notices = 0, timer = 0;
    const gr = new Proxy({
        CalcTextWidth: (text, font) => String(text).length * font.Size / 2,
        CalcTextHeight: (text, font) => font.Size + 2,
        GdiDrawText: (...args) => text.push(args), DrawImage: (...args) => images.push(args)
    }, { get: (o, key) => o[key] || noop });
    function image(w, h, resized = false) {
        return { Width: w, Height: h, GetGraphics: () => gr, ReleaseGraphics: noop,
            Resize(w, h) { assert(!resized); return image(w, h, true); } };
    }
    const ctx = vm.createContext({ console: { log: noop }, theme_img_path: 'themes/eole/img',
        window: { DPI: 96, Width: 2409, Height: 72, GetProperty: (k, v) => v, SetProperty: noop,
            Repaint: noop, NotifyOthers: () => notices++ },
        fb: { TitleFormat: () => ({ Eval: () => '', EvalWithMetadb: () => '0' }),
            PlaybackLength: 240, PlaybackTime: 60, IsPlaying: true, Volume: -10, GetNowPlaying: () => null },
        volumeOncolor: 0, volumeOffcolor: 0, progressOncolor: 0, progressOffcolor: 0, plman: { PlaybackOrder: 0 }, globalProperties: { miniMode_minwidth: 150 },
        gdi: { Font: (name, size) => ({ Size: size }), Image: path => { if (!fs.existsSync(path.replaceAll('\\', '/'))) return null; const png = fs.readFileSync(path.replaceAll('\\', '/')); return image(png.readUInt32BE(16), png.readUInt32BE(20)); }, CreateImage: image },
        g_font: Object.fromEntries(['normal', 'plus1', 'plus2', 'italic', 'italicplus1'].map(name => [name, { Size: 12 }])),
        g_cursor: { x: -1, y: -1, setCursor: noop, getCursor: noop, getActiveZone: noop, onMouse: noop },
        g_tooltip: { Deactivate: noop, Activate: noop, ActivateDelay: noop, getActiveZone: noop, onMouse: noop },
        g_resizing: { on_mouse: noop }, showNowPlaying: noop,
        ButtonStates: { normal: 0, hover: 1, down: 2, hide: 3 }, IDC_ARROW: 0, IDC_HAND: 1,
        DT_LEFT: 0, DT_RIGHT: 2, DT_BOTTOM: 8, DT_CALCRECT: 1024, DT_END_ELLIPSIS: 32768, DT_NOPREFIX: 2048,
        setTimeout: (fn, delay, ...args) => { tasks.set(++timer, () => fn(...args)); return timer; }, clearTimeout: id => tasks.delete(id),
        SettingsPath: 'test/', utils: { Glob: p => [...files].filter(f => f.startsWith(p.slice(0, -1))) },
        g_files: { FileExists: p => files.has(p), CreateTextFile: p => { files.add(p); return { Close: noop }; },
            DeleteFile: p => files.delete(p), MoveFile: (a, b) => { files.delete(a); files.add(b); } }
    });
    vm.runInContext(read('JSstate.js'), ctx);
    vm.runInContext(source.replace(/^on_init\(\);\r?$/m, ''), ctx);
    // Font adapter has its own tests; this host isolates geometry.
    ctx.updateControlsFonts = noop;
    ctx.g_panel = new ctx.oPanel();
    // Time formatting is independent of geometry and uses host extensions.
    ctx.evalTimeDisplayed = noop;
    ctx.TimeTotalSeconds = 240;
    return { ctx, gr, text, images, tasks, notices: () => notices };
}
module.exports = { host };
if (require.main === module) {
const source = read('WSHcontrols.js');
const h = host(source), c = h.ctx;
const legacySource = cp.execFileSync('git', ['show', 'a50c6c1:themes/eole/js/WSHcontrols.js'], { encoding: 'utf8' });
function configure(ctx, mini, compact, info, permanent) {
    ctx.layout_state.value = mini;
    ctx.mini_controlbar.value = compact;
    ctx.showtrackinfo_small.value = ctx.showtrackinfo_big.value = +info;
    ctx.properties.showTrackInfo = info;
    ctx.properties.volumeA1waysVisible = permanent;
    ctx.VolumeSliderActive = permanent && !mini;
}
function geometry(ctx) {
    return JSON.parse(JSON.stringify({
        buttons: [ctx.buttons, ctx.buttons_mini, ctx.buttons_right].map(group => Object.values(group).map(b => [b.x, b.y, b.w, b.h, b.state, b.hide])),
        progress: [ctx.progress_margin_left, ctx.progress_margin_right, ctx.progress_margin_top, ctx.ww_progress],
        volume: [ctx.volume_vars.margin_left, ctx.volume_vars.margin_right, ctx.volume_vars.margin_top, ctx.volume_vars.width]
    }));
}
for (const mini of [0, 1]) for (const compact of [0, 1]) for (const info of [false, true]) for (const permanent of [false, true]) {
    configure(c, mini, compact, info, permanent);
    const state = { layout_state: mini, mini_controlbar: compact, showtrackinfo_big: +info, showtrackinfo_small: +info, main_panel_state: 0 };
    const logicalHeight = mini ? info ? 51 : 43 : compact ? info ? 54 : 47 : 72;
    assert.equal(layout.controlsHeight(state), logicalHeight);
    const late = host(source);
    configure(late.ctx, mini, compact, info, permanent);
    late.ctx.interface_scaling_mode.value = 5;
    late.ctx.window.Height = logicalHeight * 2;
    late.ctx.refreshControlsScale();
    late.ctx.on_paint(late.gr);
    assert.equal(late.ctx.buttons.Pause.w, 82, 'late panel applies persisted mode');
    late.ctx.controlsInfoHit(1);
    let first;
    for (const mode of [1, 2, 3, 4, 5, 0, 3, 1]) {
        c.window.DPI = 192;
        Object.values(c.g_font).forEach(font => { font.Size = 24; });
        c.EoleScaling.setMode(mode);
        const factor = [2, 1, 1.25, 1.5, 1.75, 2][mode], px = n => Math.round(n * factor);
        c.window.Height = px(logicalHeight);
        const before = h.notices();
        c.refreshControlsScale();
        assert.equal(h.notices(), before);
        assert.equal(h.tasks.size, 0, 'old pending seek cancelled');
        if (mode === 1) {
            if (first) assert.deepEqual(geometry(c), first, 'no scale accumulation');
            else {
                first = geometry(c);
                const legacy = host(legacySource);
                configure(legacy.ctx, mini, compact, info, permanent);
                legacy.ctx.window.Height = logicalHeight;
                legacy.ctx.build_images(); legacy.ctx.adapt_display_to_layout(); legacy.ctx.on_size(2409, logicalHeight);
                legacy.ctx.showVolumeSlider(legacy.ctx.VolumeSliderActive);
                assert.deepEqual(first, geometry(legacy.ctx), 'scale 1 matches original geometry');
            }
        }
        assert.equal(c.buttons.Pause.w, px(41));
        const stableVolumeX = c.buttons_right.Volume.x;
        c.adapt_display_to_layout(true);
        c.adapt_display_to_layout();
        c.calculate_onsize_vars(c.window.Width, c.window.Height);
        assert.equal(c.buttons_right.Volume.x, stableVolumeX, 'permanent volume placement is idempotent');
        assert.equal(c.progress_vars.height, px(2));
        assert.equal(c.slider_cursor.Width, px(10) + px(3));
        c.calculate_progress_ellipse_vars(true);
        assert.equal(c.progress_vars.ellipse_diameter, px(15));
        c.calculate_progress_ellipse_vars(false);
        c.calculate_volume_ellipse_vars(true);
        assert.equal(c.volume_vars.ellipse_diameter, px(15));
        c.calculate_volume_ellipse_vars(false);
        for (const group of [c.buttons, c.buttons_right, c.buttons_mini]) for (const b of Object.values(group)) {
            if (b.state === c.ButtonStates.hide || b.hide) continue;
            const x = b.x < 0 ? c.window.Width + b.x : b.x;
            assert(b.containXY(x + b.w / 2, b.y + b.h / 2));
            assert(!b.containXY(x + b.w + 1, b.y + b.h / 2));
            assert(b.y + b.h <= c.window.Height, b.text + ' fits height');
            assert.equal(c.chooseButton(x + b.w / 2, b.y + b.h / 2), b);
            h.images.length = 0;
            b.draw(h.gr);
            assert.deepEqual(h.images[0].slice(1, 5), [x, b.y, b.w, b.h], 'paint and hit-test share rectangle');
        }
        c.showVolumeSlider(false);
        c.hoovervolume = false;
        for (const second of ['', 'Album']) {
            c.g_text_second_line = second;
            c.properties.twoLinesDetails = !!second;
            h.text.length = h.images.length = 0;
            c.on_paint(h.gr);
            for (const [, font, , , y, width, height] of h.text) {
                assert(Object.values(c.g_font).includes(font), 'original CUI font object');
                assert(width >= 0 && y >= 0 && y + height <= c.wh);
                assert(height >= font.Size + 2, 'text rectangle fits measured glyph height');
            }
            const x = c.progress_margin_left + c.ww_progress / 2, y = c.controlsProgressTop();
            assert(c.is_hover_progress(x, y));
            c.on_mouse_lbtn_down(x, y);
            assert(c.progress_vars.drag);
            c.on_mouse_move(c.progress_margin_left + c.ww_progress * .75, y);
            c.on_mouse_lbtn_up(c.progress_margin_left + c.ww_progress * .75, y);
            assert.equal(c.fb.PlaybackTime, 180);
        }
        c.showVolumeSlider(true);
        for (const fraction of [0, .001, .25, .5, .75, 1]) {
            const x = c.volume_vars.margin_left + c.volume_vars.width * fraction;
            const expected = fraction <= .01 ? -100 : 100 * (Math.sqrt(1 + Math.log10(fraction) / 2) - 1);
            assert(Math.abs(c.fbVolumeFromX(x) - expected) < 1e-8);
            c.setVolume(x); assert(Number.isFinite(c.fb.Volume));
        }
        const mid = c.volume_vars.margin_left + c.volume_vars.width / 2;
        assert(c.is_hover_volume_slider(mid, c.volume_vars.margin_top));
        c.on_mouse_lbtn_down(mid, c.volume_vars.margin_top);
        assert(c.volume_vars.drag);
        c.on_mouse_lbtn_up(mid, c.volume_vars.margin_top);
        assert(!c.volume_vars.drag);
        const plan = layout.calculate('root', 2409, 1466, state, px(40), 128, px(logicalHeight));
        assert.deepEqual(plan.controls.rect, [0, 1466-px(logicalHeight), 2409, px(logicalHeight)]);
        assert.equal(plan.library.rect[1] + plan.library.rect[3], plan.controls.rect[1]);
        for (const cover of [0, 1]) {
            const inner = layout.calculate('controls', 2409, px(logicalHeight), { ...state, coverpanel_state_big: cover, coverpanel_state_mini: cover });
            assert.equal(inner.WSHcontrols.rect[0], cover ? px(logicalHeight) : 0);
            assert.equal(inner.WSHcontrols.rect[0] + inner.WSHcontrols.rect[2], 2409);
        }
        c.showVolumeSlider(permanent && !mini);
    }
}
// All cursor styles, both asset palettes, optional services and stopped playback.
configure(c, 0, 0, true, false);
c.window.Width = 2409;
c.window.Height = 144;
for (const key of ['displayStop', 'displayScheduler', 'displayDevice', 'displayEqualizer']) c.properties[key] = true;
for (const dark of [false, true]) for (const style of [0, 1, 2]) for (const playing of [false, true]) {
    c.properties.darklayout = dark;
    c.properties.cursor_style = style;
    c.fb.IsPlaying = playing;
    c.EoleScaling.setMode(5);
    c.refreshControlsScale();
    c.calculate_progress_ellipse_vars(true);
    assert.equal(c.progress_vars.ellipse_diameter, style === 2 ? 20 : 30);
    c.on_paint(h.gr);
    assert.equal(c.buttons.Stop.state === c.ButtonStates.hide, !playing);
    assert.equal(c.progress_margin_left, 56 + 360 + (playing ? 82 + 8 : 0));
}
// Zero available space, stopped/radio playback and notifications must remain safe.
c.window.DPI = 96;
c.on_notify_data('interface_scaling_mode', 0);
assert.equal(c.buttons.Pause.w, 41);
const count = h.notices();
c.on_notify_data('interface_scaling_mode', 5);
assert.equal(c.buttons.Pause.w, 82);
assert.equal(h.notices(), count, 'receiving scale must not rebroadcast');
for (const width of [0, 100, 400]) {
    c.window.Width = width;
    c.on_size(width, c.window.Height);
    assert(c.ww_progress >= 0 && c.volume_vars.width >= 0);
    const volume = c.fb.Volume;
    c.volume_vars.width = 0;
    c.setVolume(5);
    assert.equal(c.fb.Volume, volume);
    c.fb.IsPlaying = false;
    assert(!c.is_hover_progress(5, c.controlsProgressTop()));
    c.fb.IsPlaying = true;
    c.g_length_progress = 0;
    c.on_mouse_lbtn_down(5, c.controlsProgressTop());
    assert(!c.progress_vars.drag);
}
// Root callback applies the scaled height and keeps the content/Controls boundary shared.
const rects = {};
const root = vm.createContext({
    include: noop, fb: { ProfilePath: '' }, eoleContainer: 'root', eoleStates: c.eoleStates,
    EoleScaling: c.EoleScaling, EoleDpiDiagnostics: { sized: noop },
    window: { Width: 2409, Height: 1466, Repaint: noop,
        GetPanel: name => ({ Move: (...rect) => { rects[name] = rect; }, Show: noop }) }
});
vm.runInContext(read('JSlayout.js'), root);
for (const mode of [0, 1, 2, 3, 4, 5, 1]) {
    root.on_notify_data('interface_scaling_mode', mode);
    const state = root.layoutState();
    assert.equal(rects.controls[3], c.EoleScaling.scale(layout.controlsHeight(state)));
    assert.equal(rects.controls[1] + rects.controls[3], 1466);
    assert.equal(rects.library[1] + rects.library[3], rects.controls[1]);
}
console.log('PASS: Controls scales/heights, legacy 100% geometry, buttons, text rectangles, seek/volume mouse mapping, layout, repeat switching');

}

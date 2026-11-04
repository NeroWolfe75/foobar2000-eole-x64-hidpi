const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { host } = require('./test-controls-scaling.cjs');
const common = fs.readFileSync('themes/eole/js/JStheme_common.js', 'utf8');
const h = host(fs.readFileSync('themes/eole/js/WSHcontrols.js', 'utf8'));
const c = h.ctx;
const events = [], cursors = [];
const native = { Text: '', SetFont() {}, SetMaxWidth() {},
    TrackPosition(x, y) { this.x = x; this.y = y; },
    Activate() { this.active = true; events.push('show'); },
    Deactivate() { this.active = false; events.push('hide'); }
};
c.window.Tooltip = native;
c.window.SetCursor = code => cursors.push(code);
c.window.ClearInterval = () => {};
vm.runInContext(common.slice(common.indexOf('var oCursor ='), common.indexOf('function setFocusOnIndex')), c);
vm.runInContext(common.slice(common.indexOf('var eoleTooltips ='), common.indexOf('// Window control is shared')), c);
c.g_cursor = new c.oCursor();
c.g_tooltip = new c.oTooltip();
for (const mini of [0, 1]) for (const compact of [0, 1]) for (const mode of [0, 1, 2, 3, 4, 5]) {
    c.window.DPI = 192;
    c.layout_state.value = mini;
    c.mini_controlbar.value = compact;
    c.properties.showTrackInfo = true;
    c.properties.volumeA1waysVisible = false;
    c.VolumeSliderActive = false;
    c.EoleScaling.setMode(mode);
    c.window.Height = c.controlsPx(mini ? 51 : compact ? 54 : 72);
    c.refreshControlsScale();
    for (const second of ['', 'Album']) {
        c.g_text_second_line = second;
        c.g_text_title = 'Long title';
        c.g_panel.fullTitle_length = 500;
        c.showTitleTooltip = true;
        const x = c.progress_margin_left + Math.min(100, c.ww_progress / 2);
        for (const dy of [0, -5, -10]) {
            c.on_mouse_leave();
            const y = c.controlsProgressTop() + c.controlsPx(dy);
            c.on_mouse_move(x, y);
            assert.equal(c.g_tooltip.activeZone, 'progress');
            assert.equal(native.active, true);
            assert.equal(c.g_cursor.getCursor(), c.IDC_HAND);
            // Native padding is not exposed. Model text height + scaled padding;
            // the requested rectangle must remain above mouse and the whole seek hit area.
            assert(native.y + c.seekTooltipMetrics.height < y);
            assert(native.y + c.seekTooltipMetrics.height < c.controlsProgressTop() - c.controlsPx(10));
            const stable = events.length, stableCursor = cursors.length;
            for (let i = 0; i < 20; i++) {
                c.on_mouse_move(x, y);
                c.on_playback_time(60 + i);
                c.on_paint(h.gr);
            }
            assert.equal(events.length, stable, 'stationary hover does not hide/reactivate');
            assert.equal(cursors.length, stableCursor, 'stationary cursor does not toggle');
            for (let i = 1; i < 10; i++) {
                const begin = events.length;
                c.on_mouse_move(x + i, y);
                assert(!events.slice(begin).includes('hide'), 'title and seek must not fight');
                assert.equal(c.g_tooltip.activeZone, 'progress');
            }
            c.on_mouse_lbtn_down(x + 9, y);
            assert(c.progress_vars.drag);
            c.on_mouse_move(c.progress_margin_left + c.ww_progress * .75, y);
            c.on_mouse_lbtn_up(c.progress_margin_left + c.ww_progress * .75, y);
            assert.equal(c.fb.PlaybackTime, 180);
            assert.equal(c.drag_timer, false);
            c.on_mouse_leave();
            assert.equal(native.active, false);
            assert.equal(c.g_tooltip.activeZone, '');
        }
        c.on_mouse_move(x, c.controlsProgressTop());
        c.on_mouse_lbtn_down(x, c.controlsProgressTop());
        c.on_mouse_leave();
        const before = events.length;
        for (const [id, fn] of [...h.tasks]) { h.tasks.delete(id); fn(); }
        assert.equal(events.length, before, 'pending drag timer cannot resurrect tooltip after leave');
        c.refreshControlsScale();
        assert.equal(native.active, false);
        assert.equal(c.progress_vars.drag, false);
    }
}
// The old fixed 35px anchor overlaps the upper hover zone at 200%.
c.EoleScaling.setMode(5);
assert(c.progress_margin_top - 35 + 26 + 8 > c.progress_margin_top - c.controlsPx(10));
// Mute audit: unchanged low-volume artwork selection, not a true mute-state check.
c.fb.Volume = -30;
assert(Math.abs(c.getVolume() - 0.09549925860214359) < 1e-10);
assert(c.getVolume() < .1);
console.log('PASS: native tooltip/cursor ownership, stationary hover, line/thumb/above, drag, leave, scale/full/mini, old overlap, low-volume audit');

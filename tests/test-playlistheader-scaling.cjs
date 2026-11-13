// Geometry/interaction checks only; real JSplitter rendering still requires validation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const layout = require('../themes/eole/js/JSlayout.js');
const source = fs.readFileSync('themes/eole/js/WSHplaylistheader.js', 'utf8');
function section(start, end) { return source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start))); }
let factor = 1;
const image = { Width: 23, Height: 23 };
const ctx = vm.createContext({
    EoleScaling: { scale: v => Math.round(v * factor) },
    ButtonStates: { normal: 0, hover: 1, down: 2, hide: 3 },
    properties: { darklayout: false, displayToggleBtns: false },
    black_images: { playlist_decrease_icon: image, playlist_decrease_hover_icon: image },
    white_images: { playlist_decrease_icon: image, playlist_decrease_hover_icon: image },
    settings_off: image, settings_hover: image,
    g_cursor: { setCursor() {} }, IDC_HAND: 1, IDC_ARROW: 0,
    ww: 800, wh: 40, margin_left: 25, rightpadding: 6, main_txt_space: 200
});
vm.runInContext(section('function SimpleButton(', 'function draw_settings_menu('), ctx);
vm.runInContext(section('function positionButtons()', '//=================================================// Titleformat'), ctx);
vm.runInContext(section('function chooseButton(', 'function saveFilterState('), ctx);
vm.runInContext(section('function is_hover_title(', 'function on_mouse_leave('), ctx);
vm.runInContext("buttons = { Settings: new SimpleButton(0,8,21,21,'Settings','',null,null,settings_off,settings_hover), filtersToggle: new SimpleButton(18,8,50,21,'filtersToggle','',null,null,settings_off,settings_hover) };", ctx);
for (const scale of [1, 1.25, 1.5, 1.75, 2, 1.25, 2, 1]) {
    factor = scale;
    const height = ctx.EoleScaling.scale(40);
    ctx.wh = height;
    ctx.positionButtons();
    const plan = layout.calculate('playlist', 800, 400, {}, height);
    assert.equal(plan.playlist_header.rect[3], height);
    assert.equal(plan.ELPlaylist.rect[1], height);
    assert.equal(plan.ELPlaylist.rect[3], 400 - height);
    const small = layout.calculate('playlist', 800, 10, {}, height);
    assert.equal(small.playlist_header.rect[3], 10);
    assert.equal(small.ELPlaylist.rect[3], 0);
    const button = ctx.buttons.Settings;
    assert.equal(button.x, 800 - Math.round(40 * scale));
    assert.equal(button.w, Math.round(21 * scale));
    assert.equal(ctx.chooseButton(button.x + 1, button.y + 1), button);
    assert.equal(ctx.chooseButton(button.x - 1, button.y + 1), null);
    assert.equal(ctx.chooseButton(button.x + 1, height + 1), null);
    assert.equal(ctx.is_hover_title(ctx.margin_left + 1, height / 2), true);
    assert.equal(ctx.is_hover_title(ctx.margin_left + 1, -1), false);
    assert.equal(ctx.is_hover_title(ctx.margin_left + 1, height), false);
    let drawn;
    button.draw({ DrawImage: (...args) => { drawn = args; } });
    assert.equal(drawn[3], Math.round(23 * scale));
    assert.equal(drawn[7], 23); // source bitmap never changes
    ctx.properties.displayToggleBtns = true;
    ctx.positionButtons();
    assert.equal(ctx.chooseButton(ctx.buttons.filtersToggle.x + 1, ctx.buttons.filtersToggle.y + 1), ctx.buttons.filtersToggle);
    ctx.properties.displayToggleBtns = false;
}
const state = { layout_state: 0, main_panel_state: 0, rightplaylist_width: 210, filters_panel_state: 2 };
for (const kind of ['root', 'controls', 'library', 'playlists', 'playlist_panel', 'filters', 'artist_info', 'lyrics']) {
    assert.deepEqual(layout.calculate(kind, 800, 600, state, 40), layout.calculate(kind, 800, 600, state, 80));
}
assert.deepEqual(layout.calculate('playlist', 800, 600, state), layout.calculate('playlist', 800, 600, state, 40));
console.log('PASS: header/list boundary, tiny heights, buttons, hidden buttons, title bounds, original images, scale cycling, other containers unchanged');

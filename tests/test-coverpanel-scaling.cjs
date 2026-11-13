const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('themes/eole/js/WSHcoverpanel.js', 'utf8');
function block(start, end) { return source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start))); }
let factor = 1, repaints = 0, resizeCount = 0, iconResizes = 0;
const ctx = {
    EoleScaling: { scale: n => Math.round(n * factor), getFactor: () => factor, onNotify: (n) => n === 'interface_scaling_mode' },
    images: {}, coverButtonSources: {}, coverButtonFactor: null, buttons: {}, ww: 300, wh: 180, global_vertical_fix: 0,
    bar_margin: 4, bar_width: 2, height_bar_max: 20, bar_height_min: 1, Visualization_top_m: 10,
    animationTimer: false, cur_btn: null, g_down: false, properties: { showVisualization: 0 },
    window: { Repaint: () => repaints++ }, g_tooltip: { Deactivate() {} },
    g_cover: { w: 300, h: 180, setSize(w,h) { this.w = w; this.h = h; resizeCount++; } },
    isFinite, Math, Object, ButtonStates: { normal: 0, hover: 1, down: 2, hide: 3 },
    fb: { IsPlaying: true, IsPaused: false }, Randomsetfocus: false, colors: {},
    layout_state: { isEqual: () => true }, mini_controlbar: { isActive: () => false },
    resetAnimation() {}, startAnimation() {},
};
vm.createContext(ctx);
vm.runInContext(block('function coverPx(', 'var coverButtonSources ='), ctx);
vm.runInContext(block('function scaleCoverButton(', 'var g_rating ='), ctx);
vm.runInContext(block('function adaptButtons()', 'function resetAnimation()'), ctx);
vm.runInContext(block('function SimpleButton(', 'function drawAllButtons('), ctx);
vm.runInContext(block('function drawAllButtons(', 'function calculate_visu_margin_left('), ctx);
vm.runInContext(block('function calculate_visu_margin_left()', 'function on_paint('), ctx);
vm.runInContext(block('function on_size(w, h)', 'function on_mouse_lbtn_up('), ctx);

for (const name of ['pause_img','mini_pause_img','mini_mini_pause_img','random_img','random_img_mini']) {
    const image = { Width: 68, Height: 68, Resize(w,h) { iconResizes++; return { Width: w, Height: h }; } };
    ctx.coverButtonSources[name] = image;
    ctx.images[name] = image;
}
ctx.buttons.Pause = new ctx.SimpleButton(0,0,34,74,'Pause',null,null,ctx.images.pause_img,ctx.images.pause_img);
ctx.buttons.Random = new ctx.SimpleButton(0,0,74,74,'Random',null,null,ctx.images.random_img,ctx.images.random_img);
ctx.cur_btn = ctx.buttons.Pause;

for (const [mode, value] of [['100',1],['150',1.5],['200',2],['Auto 192',2],['100 again',1]]) {
    factor = value;
    ctx.refreshCoverScale();
    assert.equal(ctx.buttons.Pause.w, Math.round(68 * value), mode);
    assert.equal(ctx.buttons.Random.h, Math.round(68 * value), mode);
    assert.equal(ctx.buttons.Pause.containXY(ctx.buttons.Pause.x, ctx.buttons.Pause.y), true, mode);
    assert.equal(ctx.buttons.Pause.containXY(ctx.buttons.Pause.x + ctx.buttons.Pause.w, ctx.buttons.Pause.y), false, mode);
    assert.equal(ctx.buttons.Pause.N_img.Width, Math.round(68 * value), mode);
    assert.equal(ctx.cur_btn, null);
    const drawn = [];
    const graphics = { FillGradRect() {}, DrawImage(image) { drawn.push(image); } };
    ctx.fb.IsPaused = true;
    ctx.Randomsetfocus = false;
    ctx.buttons.Pause.state = ctx.ButtonStates.hover;
    ctx.drawAllButtons(graphics);
    assert.equal(drawn.length, 1, `${mode}: Pause alone is drawn`);
    assert.equal(ctx.buttons.Pause.state, ctx.ButtonStates.hover, `${mode}: Pause hover survives`);
    assert.equal(ctx.chooseButton(ctx.buttons.Pause.x + 1, ctx.buttons.Pause.y + 1).text, 'Pause');
    drawn.length = 0;
    ctx.Randomsetfocus = true;
    assert.equal(ctx.chooseButton(ctx.buttons.Random.x + 1, ctx.buttons.Random.y + 1).text, 'Random', `${mode}: Play hit-test updates before repaint`);
    ctx.drawAllButtons(graphics);
    assert.equal(drawn.length, 1, `${mode}: Play alone is drawn`);
    assert.equal(ctx.buttons.Pause.state, ctx.ButtonStates.hide);
    ctx.fb.IsPaused = false;
    ctx.Randomsetfocus = false;
}
assert.equal(resizeCount, 0, 'scale refresh does not resize or reload artwork');
assert.equal(repaints, 5, 'one repaint per scale refresh');
const previousIconResizes = iconResizes;
ctx.refreshCoverScale();
assert.equal(iconResizes, previousIconResizes, 'same factor reuses scaled button images');
ctx.on_size(40, 30);
assert.equal(ctx.buttons.Random.w, 30);
assert.equal(ctx.buttons.Random.h, 30);
assert.equal(ctx.buttons.Random.x, 5);
assert.equal(ctx.buttons.Random.y, 0);
assert.equal(ctx.buttons.Random.containXY(40, 15), false);
assert.equal(resizeCount, 1);
ctx.on_size(40, 30);
assert.equal(resizeCount, 1, 'unchanged size avoids artwork resize');
vm.runInContext(block('oCover = function()', 'function on_get_album_art_done('), ctx);
let artworkResizes = 0;
ctx.FormatCover = (image,w,h) => { artworkResizes++; return { Width:w, Height:h }; };
ctx.isImage = image => !!image;
const cover = new ctx.oCover();
cover.setSize(200,100);
const artwork = { Width:100, Height:100 };
cover.setArtwork(artwork, true, false);
assert.equal(cover.draw_w, 100);
assert.equal(cover.draw_h, 100);
let draw;
cover.draw({ DrawImage(...args) { draw = args; } }, 0, 0);
assert.deepEqual(draw.slice(1,5), [50,0,100,100], 'square cover stays square and centred');
ctx.g_cover = cover;
for (const panel of [[200,100],[80,140]]) {
    cover.setSize(panel[0], panel[1]);
    ctx.ww = panel[0]; ctx.wh = panel[1];
    const expected = [cover.draw_w, cover.draw_h];
    const resizeBeforeScale = artworkResizes;
    for (const scale of [1,1.5,2]) {
        factor = scale;
        ctx.refreshCoverScale();
        ctx.on_size(panel[0],panel[1]);
        assert.deepEqual([cover.draw_w,cover.draw_h], expected, `cover geometry stays fixed at ${scale}x in ${panel}`);
        assert.equal(cover.artwork, artwork, 'original artwork is retained');
        assert.equal(artworkResizes, resizeBeforeScale, 'interface scale does not recreate artwork bitmap');
        assert.equal(ctx.buttons.Pause.x >= 0 && ctx.buttons.Pause.x + ctx.buttons.Pause.w <= panel[0], true);
        assert.equal(ctx.buttons.Pause.y >= 0 && ctx.buttons.Pause.y + ctx.buttons.Pause.h <= panel[1], true);
        assert.equal(ctx.buttons.Pause.containXY(ctx.buttons.Pause.x + ctx.buttons.Pause.w,ctx.buttons.Pause.y), false);
        cover.draw({ DrawImage(...args) { draw = args; } }, 0, 0);
        assert.equal(draw[1], Math.floor((panel[0]-expected[0])/2));
        assert.equal(draw[2], Math.floor((panel[1]-expected[1])/2));
    }
}
console.log('coverpanel scaling: 5 modes, button states and hit-test, two cover placements, fixed cover geometry passed');

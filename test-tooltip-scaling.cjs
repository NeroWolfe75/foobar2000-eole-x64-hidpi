const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const common = fs.readFileSync('themes/eole/js/JStheme_common.js', 'utf8');
const tooltipSource = common.slice(common.indexOf('var eoleTooltips ='), common.indexOf('// Window control is shared'));
const stateSource = fs.readFileSync('themes/eole/js/JSstate.js', 'utf8');
const files = new Set(), panels = [];
let notifications = 0, creations = 0;
function panel(dpi, options = {}) {
    const calls = [], warnings = [], positions = [], delays = [];
    const native = { Text: '', SetFont: (...args) => calls.push(args),
        Activate() {}, Deactivate() {}, SetMaxWidth() {}, TrackPosition: (...args) => positions.push(args) };
    if (options.noFont) delete native.SetFont;
    if (options.badFont) native.SetFont = () => { throw Error('unsupported'); };
    const ctx = vm.createContext({
        window: { DPI: dpi, Tooltip: options.noTooltip ? undefined : native,
            CreateTooltip() { creations++; throw Error('must not create'); },
            ClearInterval() {}, NotifyOthers(name, value) {
                notifications++;
                panels.filter(p => p !== ctx).forEach(p => p.EoleScaling.onNotify(name, value));
            } },
        console: { log: text => warnings.push(text) },
        g_cursor: { x: 10, y: 20 }, clearTimeout() {},
        setTimeout(fn, delay, arg) { delays.push(delay); fn(arg); return 1; },
        SettingsPath: 'test/',
        utils: { Glob: pattern => [...files].filter(p => p.startsWith(pattern.slice(0, -1))) },
        g_files: { FileExists: p => files.has(p), DeleteFile: p => files.delete(p),
            CreateTextFile: p => { files.add(p); return { Close() {} }; },
            MoveFile: (a, b) => { assert(files.has(a)); files.delete(a); files.add(b); } }
    });
    vm.runInContext(tooltipSource, ctx);
    assert.equal(calls.length, 0); // common file does not access scaling at load time
    if (options.bio) vm.runInContext('const tooltip = window.Tooltip;', ctx);
    if (options.early) vm.runInContext('var tip = new oTooltip();', ctx);
    vm.runInContext(stateSource, ctx);
    if (!options.early) vm.runInContext('var tip = new oTooltip();', ctx);
    assert.equal(ctx.tip.tooltip, options.noTooltip ? ctx.tip.tooltip : native);
    panels.push(ctx);
    return { ctx, calls, warnings, native, positions, delays };
}
const a = panel(96, { early: true }), b = panel(192);
assert.deepEqual(a.calls, [['Segoe UI', 12, 0]]);
assert.deepEqual(b.calls, [['Segoe UI', 24, 0]]);
for (let repeat = 0; repeat < 3; repeat++) {
    [12, 15, 18, 21, 24].forEach((size, index) => {
        const count = notifications;
        a.ctx.EoleScaling.setMode(index + 1);
        assert.equal(notifications - count, 2); // only the two existing oPanelSetting messages
        assert.equal(a.calls.at(-1)[1], size);
        assert.equal(b.calls.at(-1)[1], size);
        assert.equal(b.ctx.tip.tooltip, b.native);
    });
}
const late = panel(96);
assert.equal(late.calls.at(-1)[1], 24);
const count = notifications, fontCount = b.calls.length;
a.ctx.EoleScaling.setMode(5);
assert.equal(notifications, count);
assert.equal(b.calls.length, fontCount);
b.ctx.tip.ActivateDelay('Extend filters', 20, 40, 500, 1200, false, 'filters');
for (let i = 0; i < 30; i++) b.ctx.tip.onMouse('move', 10 + i, 20 + i);
assert.equal(b.calls.length, fontCount);
assert.deepEqual(b.delays, [500]);
assert.deepEqual(b.positions[0], [20, 40]);
const bio = panel(192, { bio: true });
a.ctx.EoleScaling.setMode(1);
bio.ctx.tip.Activate('Biography', 20, 40);
assert.equal(bio.calls.length, 0);
assert.equal(bio.ctx.tip.tooltip, bio.native);
for (const options of [{ noFont: true }, { badFont: true }, { noTooltip: true }]) {
    const broken = panel(192, options);
    broken.ctx.tip.Activate('test', 20, 40);
    broken.ctx.tip.Deactivate();
    broken.ctx.EoleScaling.setMode(2);
    broken.ctx.tip.configureFont();
    assert.equal(broken.warnings.length, 1);
}
assert.equal(creations, 0);
console.log('PASS: tooltip DPI/manual sizes, updates, late/early load, no accumulation or creation, notification count, timing/position, Biography exclusion, API failures');

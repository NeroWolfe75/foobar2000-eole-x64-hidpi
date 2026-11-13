// Run with Node; tests state/protocol logic, not JSplitter rendering.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('themes/eole/js/JSstate.js', 'utf8');
const files = new Set();
const panels = [];
let notifications = 0;
function panel(dpi) {
    const ctx = vm.createContext({
        SettingsPath: 'test/',
        utils: { Glob: pattern => [...files].filter(v => v.startsWith(pattern.slice(0, -1))) },
        g_files: {
            FileExists: path => files.has(path),
            CreateTextFile: path => { files.add(path); return { Close() {} }; },
            DeleteFile: path => files.delete(path),
            MoveFile: (from, to) => { assert(files.has(from)); files.delete(from); files.add(to); }
        },
        window: { DPI: dpi, NotifyOthers: (name, value) => {
            notifications++;
            panels.filter(p => p !== ctx).forEach(p => p.EoleScaling.onNotify(name, value));
        } }
    });
    vm.runInContext(source, ctx);
    panels.push(ctx);
    return ctx;
}
const a = panel(192), b = panel(96);
assert.equal(a.EoleScaling.getFactor(), 2);
assert.equal(b.EoleScaling.getFactor(), 1);
assert.equal(b.settings_file_not_found, false);
const expected = [2, 1, 1.25, 1.5, 1.75, 2];
for (let repeat = 0; repeat < 3; repeat++) {
    expected.forEach((factor, mode) => {
        a.EoleScaling.setMode(mode);
        assert.equal(a.EoleScaling.getFactor(), factor);
        assert.equal(b.EoleScaling.getMode(), mode);
        assert.equal(b.EoleScaling.getFactor(), mode ? factor : 1);
        assert.equal(a.EoleScaling.scale(100), factor * 100);
        assert.equal([...files].filter(p => p.startsWith('test/INTERFACESCALING_')).length, 1);
    });
}
const late = panel(96);
assert.equal(late.EoleScaling.getMode(), 5);
assert.equal(late.EoleScaling.getFactor(), 2);
const count = notifications;
a.EoleScaling.setMode(5);
assert.equal(notifications, count);
for (const invalid of [-1, 6, NaN, Infinity, 1.5, '2', null]) {
    a.EoleScaling.setMode(invalid);
    a.EoleScaling.onNotify('interface_scaling_mode', invalid);
    assert.equal(a.EoleScaling.getMode(), 5);
}
a.EoleScaling.setMode(0);
for (const dpi of [undefined, 0, NaN, Infinity, -96]) {
    a.window.DPI = dpi;
    assert.equal(a.EoleScaling.getFactor(), 1);
}
Object.defineProperty(a.window, 'DPI', { get() { throw Error('unsupported'); } });
assert.equal(a.EoleScaling.getFactor(), 1);
a.interface_scaling_mode.value = NaN;
assert.equal(a.EoleScaling.getMode(), 0);
a.EoleScaling.setMode(3);
assert.equal(panel(192).EoleScaling.getMode(), 3);
console.log('PASS: Auto/manual, shared persistence, notifications, late load, invalid inputs, no accumulation');

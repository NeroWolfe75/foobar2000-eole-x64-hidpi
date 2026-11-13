const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
const source = fs.readFileSync('themes/eole/js/biography/scripts/buttons.js', 'utf8');
const draws = [], lines = [], menus = [], fonts = [];
const gr = {CalcTextWidth: (s, f) => f.Size * 0.8, CalcTextHeight: (s, f) => f.Size * 1.3,
    SetTextRenderingHint() {}, DrawString(...args) {draws.push(args);}, FillSolidRect(...args) {lines.push(args);}};
const c = vm.createContext({
    $: {scale: 1, gr(w, h, image, cb) {assert.ok(Number.isInteger(w) && w > 0 && Number.isInteger(h) && h > 0); cb(gr);}, toRGB: () => [40, 40, 40]},
    gdi: {Font(Name, Size, Style) {assert.ok(Size > 0 && Number.isFinite(Size)); const f = {Name, Size, Style}; fonts.push(f); return f;}},
    ui: {font: {heading_h: 30, main: {Size: 12}}, col: {text: 0}, heading: {h: 30}, sbar: {}, getBlend: (h, n, f) => [h, n, f]},
    panel: {w: 500, h: 600, heading: {x: 10, w: 480}, text: {t: 40}, sbar: {},
        id: {lookUp: 1}, lock: false, style: {moreTags: false}},
    ppt: Object.freeze({heading: false, artistView: true, zoomLookUpBtn: 100, zoomFont: 100}),
    Tooltip: function() {}, Transition: function() {},
    RGBA: (...args) => args, StringFormat: (...args) => args,
    bMenu: {load: (...args) => menus.push(args)}
});
vm.runInContext(source.slice(0, source.indexOf('class Tooltip')) + '\nthis.Buttons=Buttons; this.Btn=Btn;', c);
c.but = Object.create(c.Buttons.prototype);
Object.assign(c.but, {lookUp: {col: [40,40,40], sz: 20, gap: 9}, btns: {}, scr: {}, alpha: [75,192,228], check() {}});
let cases = 0;
for (const dpi of [96, 192]) for (const registry of [96, dpi]) for (const customSize of [12, 26, 40])
for (const width of [80, 500, 1200]) for (const height of [60, 600]) for (const zoom of [30, 75, 100, 150]) {
    c.window = {DPI: dpi}; // Biography uses AppliedDPI/120, not this value directly.
    c.$.scale = Math.max(registry/120, 1);
    c.ui.font.main = Object.freeze({Name: 'Segoe UI Semilight', Size: customSize, Style: 0});
    c.panel.w = width; c.panel.h = height; c.panel.heading.w = width-20;
    c.but.lookUp.font = Object.freeze({Name: 'FontAwesome', Size: 15*zoom/100, Style: 0});
    c.but.lookUp.fontLock = Object.freeze({Name: 'FontAwesome', Size: 14*zoom/100, Style: 0});
    const original = c.but.lookUp.font, settings = JSON.stringify(c.ppt), main = c.ui.font.main;
    c.but.createImages('lookUp'); c.but.refresh(true); // actual button construction and menu callback
    const button = c.but.btns.lookUp, l = c.but.lookUp;
    assert.equal(l.x, 0); assert.equal(l.y, 0);
    assert.equal(l.font, original); assert.equal(c.ui.font.main, main);
    assert.equal(l.drawFont.Size, original.Size*c.$.scale);
    assert.ok(button.w > 0 && button.h > 0);
    assert.ok(button.w >= button.p1 && button.h >= button.p2);
    assert.equal(button.trace(button.x+button.w/2, button.y+button.h/2), true);
    assert.equal(button.trace(button.x+button.w, button.y+button.h/2), false);
    assert.equal(button.trace(button.x+button.w/2, button.y+button.h), false);
    for (const lock of [false, true]) for (const state of ['normal', 'hover', 'down']) {
        c.panel.lock = lock; button.state = state; button.transition_factor = state === 'hover' ? 1 : 0;
        draws.length = lines.length = 0;
        const fontsBefore = fonts.length;
        const hitRect = [button.x, button.y, button.w, button.h];
        button.draw(gr);
        assert.deepEqual([button.x, button.y, button.w, button.h], hitRect);
        assert.equal(draws.length, 0); assert.equal(fonts.length, fontsBefore);
        assert.equal(lines.length, 3); // no background, border or glyph
        const [first, second, third] = lines;
        for (const line of lines) {
            assert.ok(line.slice(0,4).every(Number.isInteger));
            assert.equal(line[0], first[0]); assert.equal(line[2], first[2]); assert.equal(line[3], first[3]);
            assert.ok(line[0] >= button.x && line[0]+line[2] <= button.x+button.w);
            assert.ok(line[1] >= button.y && line[1]+line[3] <= button.y+button.h);
        }
        assert.equal(second[1]-first[1], third[1]-second[1]);
        assert.ok(second[1]-first[1] > first[3]);
        assert.equal(first[3], Math.max(1,Math.round(c.$.scale)));
        assert.equal(first[2], Math.min(Math.round(12*c.$.scale), Math.floor(button.w)));
        assert.ok(Math.abs(first[0]+first[2]/2 - (button.x+button.w/2)) <= 0.5);
        assert.ok(Math.abs((first[1]+third[1]+third[3])/2 - (button.y+button.h/2)) <= 0.5);
        const expectedCol = state === 'down' ? button.item.hover : c.ui.getBlend(button.item.hover,button.item.normal,button.transition_factor);
        assert.deepEqual(lines[0][4], expectedCol);
        assert.deepEqual(Array.from(button.item.normal), [40,40,40,50]);
        assert.deepEqual(Array.from(button.item.hover), [40,40,40,192]);
    }
    button.l_up(); assert.deepEqual(menus[menus.length-1], [l.x+l.p1, l.y+l.h]);
    const first = [l.drawFont.Size, l.w, l.h, l.p1, l.p2];
    for (let i=0; i<3; i++) {c.but.refresh(true); assert.deepEqual([l.drawFont.Size,l.w,l.h,l.p1,l.p2],first);}
    assert.equal(JSON.stringify(c.ppt), settings);
    // Alternate left position keeps its original offset; right-aligned placement stays unchanged.
    for (const position of [1, 2]) {
        c.ppt = Object.freeze({heading: true, hdPos: 1, artistView: true});
        c.panel.id.lookUp = position; c.but.setLookUpPos();
        if (position === 1) {
            assert.equal(l.x, c.$.scale); assert.equal(l.y, 0);
            assert.equal(l.drawFont.Size, original.Size*c.$.scale);
        } else {
            assert.equal(l.drawFont, original);
            assert.equal(l.w, c.panel.w-l.x); assert.equal(l.p2, l.sz+1);
            // The right-aligned lookup/lock button retains its original glyph rendering.
            const right = new c.Btn(l.x,l.y,l.w,l.h,7,l.p1,l.p2,'',button.item,false,'',button.l_up,'',true,'lookUp');
            draws.length = lines.length = 0; right.draw(gr);
            assert.equal(lines.length, 0); assert.equal(draws.length, 1);
            assert.equal(draws[0][1], c.panel.lock ? l.fontLock : l.font);
        }
    }
    c.panel.id.lookUp = 1;
    c.ppt = Object.freeze({heading: false, artistView: true, zoomLookUpBtn: 100, zoomFont: 100});
    cases++;
}
assert.ok(fonts.length > 0);
console.log(`PASS: ${cases} real Biography hamburger cases; integer centered equal lines, DPI/registry fallback, hover/lock, unchanged hit-test/menu/settings, resize/custom fonts, no glyph/bitmap drawing, original right-aligned button`);

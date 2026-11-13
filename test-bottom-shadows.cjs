const assert = require('node:assert/strict');
const fs = require('node:fs');

const library = fs.readFileSync('themes/eole/js/WSHlibrary_tree.js', 'utf8');
const browser = fs.readFileSync('themes/eole/js/WSHgraphicbrowser_trackinfos.js', 'utf8');
const playlist = fs.readFileSync('themes/eole/js/WSHsmoothplaylist_trackinfos.js', 'utf8');
const common = fs.readFileSync('themes/eole/js/JStheme_common.js', 'utf8');
assert.ok(!/var fadeHeight = Math\.min\(wh, colors\.fading_bottom_height\)/.test(
    fs.readFileSync('themes/eole/js/WSHnowplaying.js', 'utf8')), 'cover panel has no added fade');
assert.ok(playlist.indexOf('var fadeHeight = Math.min(fadeViewportHeight, colors.fading_bottom_height)') <
    playlist.indexOf('brw.scrollbar && brw.scrollbar.draw(gr)'), 'scrollbar remains above the fade');

function shadow(source, height, width, palette) {
    const match = source.match(/var fadeHeight = Math\.min\([^;]+;\s*if \([^\n]+gr\.FillGradRect\([^\n]+;/);
    assert.ok(match, 'bottom shadow draw code exists');
    const calls = [];
    const gr = { FillGradRect: (...args) => calls.push(args) };
    const colors = { fading_bottom_height: palette.height, grad_bottom_1: palette.end, grad_bottom_2: palette.start };
    new Function('gr', 'colors', 'ui', 'wh', 'ww', match[0])(gr, colors, { h: height, w: width }, height, width);
    return calls;
}

function palette(source, dark) {
    const section = source.slice(source.indexOf('function get_colors()'));
    const matches = [...section.matchAll(/colors\.grad_bottom_1 = GetGrey\((\d+)(?:,\s*(\d+))?\);\s*colors\.grad_bottom_2 = GetGrey\((\d+)(?:,\s*(\d+))?\);\s*colors\.fading_bottom_height = (\d+);/g)];
    assert.equal(matches.length, 2, 'dark and light palettes exist');
    const values = matches[dark ? 0 : 1].slice(1);
    return { end: [Number(values[0]), Number(values[1] ?? 255)], start: [Number(values[2]), Number(values[3] ?? 255)], height: Number(values[4]) };
}

function playlistPalette(dark, name, state, full) {
    const colors = { grad_bottom_1: dark ? [0, 70] : [0, 10],
        grad_bottom_2: [0, 0], fading_bottom_height: 39 };
    const overrides = [...playlist.matchAll(/if\(window.Name=='NowPlayingPlaylist' && layout_state.isEqual\(0\) && getTrackInfosState\(\)!=2\) \{[\s\S]*?\}/g)];
    assert.equal(overrides.length, 2);
    const GetGrey = (grey, alpha = 255) => [grey, alpha];
    new Function('window', 'layout_state', 'getTrackInfosState', 'colors', 'GetGrey', overrides[dark ? 0 : 1][0])(
        { Name: name }, { isEqual: value => full && value === 0 }, () => state, colors, GetGrey);
    return { end: colors.grad_bottom_1, start: colors.grad_bottom_2, height: colors.fading_bottom_height };
}

function playlistShadow(height, width, palette, name, state) {
    const match = playlist.match(/if\(!\(getTrackInfosState\(\)==2 && window.Name!='BottomPlaylist'\)\) \{[\s\S]*?\n\s*\}/);
    assert.ok(match, 'playlist draw condition exists');
    const calls = [];
    const gr = { FillGradRect: (...args) => calls.push(args) };
    const colors = { fading_bottom_height: palette.height, grad_bottom_1: palette.end, grad_bottom_2: palette.start };
    new Function('gr', 'colors', 'ww', 'wh', 'window', 'getTrackInfosState', match[0])(
        gr, colors, width, Math.max(height, 200), { Name: name, Height: height }, () => state);
    return calls;
}

function composite(base, start, end, position) {
    const alpha = (start[1] + (end[1] - start[1]) * position) / 255;
    const grey = start[0] + (end[0] - start[0]) * position;
    return base * (1 - alpha) + grey * alpha;
}

for (const dark of [true, false]) {
    const left = palette(library, dark);
    const center = palette(browser, dark);
    const right = playlistPalette(dark, 'NowPlayingPlaylist', 1, true);
    assert.deepEqual(left, center);
    assert.deepEqual(center, right);
    const normal = dark ? 30 : 255;
    const libraryBase = dark ? 27 : 245;
    assert.ok(common.includes(`colors.normal_bg = GetGrey(${normal})`));
    assert.ok(common.includes(`colors.lightgrey_bg = GetGrey(${libraryBase})`));
    const formerEnd = dark ? [0, 70] : [230, 90];
    assert.notEqual(Math.round(composite(libraryBase, left.start, formerEnd, 1)),
        Math.round(composite(normal, center.start, formerEnd, 1)), 'old translucent ends differ');
    for (const position of [0.25, 0.5, 0.75, 1]) {
        const l = composite(libraryBase, left.start, left.end, position);
        const c = composite(normal, center.start, center.end, position);
        const r = composite(normal, right.start, right.end, position);
        assert.equal(c, r);
        assert.ok(Math.abs(l - c) <= Math.abs(libraryBase - normal) * (1 - position) + 1e-9);
        if (position === 1) assert.equal(l, c, 'bottom edge has the same resulting color');
    }
    for (const height of [0, 1, 20, 100, 500, 750, 1000]) {
        const leftCalls = shadow(library, height, 300, left);
        const centerCalls = shadow(browser, height, 300, center);
        const rightCalls = playlistShadow(height, 300, right, 'NowPlayingPlaylist', 1);
        assert.deepEqual(leftCalls, centerCalls);
        assert.deepEqual(centerCalls, rightCalls);
        if (height > 0) {
            assert.equal(leftCalls[0][1] + leftCalls[0][3], height);
            assert.ok(leftCalls[0][1] >= 0 && leftCalls[0][3] > 0);
            for (const top of [0, 137]) {
                const physicalStart = top + leftCalls[0][1];
                const physicalEnd = physicalStart + leftCalls[0][3];
                assert.equal(physicalStart, top + height - Math.min(height, left.height));
                assert.equal(physicalEnd, top + height);
                assert.ok(physicalStart >= top);
            }
        }
    }
    assert.deepEqual(shadow(library, 100, 0, left), []);
    assert.deepEqual(shadow(browser, 100, 0, center), []);
    assert.deepEqual(playlistShadow(100, 0, right, 'NowPlayingPlaylist', 1), []);
    assert.deepEqual(playlistShadow(100, 300, right, 'NowPlayingPlaylist', 2), []);
    assert.deepEqual(playlistPalette(dark, 'NowPlayingPlaylist', 2, true),
        playlistPalette(dark, 'NowPlayingPlaylist', 1, false));
    assert.equal(playlistShadow(100, 300, playlistPalette(dark, 'BottomPlaylist', 2, true), 'BottomPlaylist', 2).length, 1);
    assert.equal(playlistShadow(100, 300, playlistPalette(dark, 'NowPlayingPlaylist', 0, true), 'NowPlayingPlaylist', 0).length, 1);
}
console.log('Bottom shadows: 3 lower panels, 2 palettes, short and 100/150/200% viewports passed');

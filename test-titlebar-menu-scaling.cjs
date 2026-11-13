const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('themes/eole/js/WSHtitle_bar.js', 'utf8');
const menu = source.slice(source.indexOf('function draw_main_menu('), source.indexOf('function draw_searchHistory_menu('));
assert(menu.startsWith('function draw_main_menu('));
assert(!menu.includes('4999') && !menu.includes('DPI diagnostics (console)'));
assert(!menu.includes('Interface scaling (experimental)'));

const font = menu.indexOf('font_size.AppendTo(skin_settings_menu');
const scaling = menu.indexOf('var scalingMenu = window.CreatePopupMenu()', font);
const colors = menu.indexOf('colors_menu.AppendTo(skin_settings_menu', scaling);
assert(font >= 0 && scaling > font && colors > scaling, 'scaling follows Font size and precedes Colors');
assert(scaling < menu.indexOf('if(layout_state.isEqual(0))', scaling), 'scaling is outside the main/compact branch');
assert(menu.includes('skin_settings_menu.AppendTo(basemenu, MF_STRING, "Skin settings")'));
assert(menu.includes('if (idx >= 4900 && idx <= 4905) { EoleScaling.setMode(idx - 4900); refreshTitleBarScale(); }'));

const block = menu.slice(scaling, menu.indexOf('colors_menu = window.CreatePopupMenu()', scaling));
for (let mode = 0; mode <= 5; mode++) {
    const items = [];
    let radio, title;
    const popup = {
        AppendMenuItem: (_flag, id, label) => items.push({ id, label }),
        CheckMenuRadioItem: (...args) => { radio = args; },
        AppendTo: (_parent, _flag, label) => { title = label; }
    };
    vm.runInNewContext(block, {
        window: { CreatePopupMenu: () => popup }, skin_settings_menu: {}, MF_STRING: 0,
        EoleScaling: { getMode: () => mode }
    });
    assert.deepEqual(items, [
        { id: 4900, label: 'Automatic (DPI)' }, { id: 4901, label: '100%' },
        { id: 4902, label: '125%' }, { id: 4903, label: '150%' },
        { id: 4904, label: '175%' }, { id: 4905, label: '200%' }
    ]);
    assert.deepEqual(Array.from(radio), [4900, 4905, 4900 + mode]);
    assert.equal(title, 'Interface scaling');
}
console.log('TitleBar scaling menu: 6 modes, placement, radio selection, no diagnostics entry');

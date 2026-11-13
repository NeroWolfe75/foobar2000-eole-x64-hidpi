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

for (const view of [0,1,2,3,4]) for (const visible of [0,1]) for (const infos of [0,1,2]) {
 ctx.main_panel_state.value=view;
 const side=[ctx.nowplayinglib_state,ctx.nowplayingplaylist_state,ctx.nowplayingbio_state,ctx.nowplayingvisu_state,ctx.nowplayinglyrics_state][view];
 const track=[ctx.trackinfoslib_state,ctx.trackinfosplaylist_state,ctx.trackinfosbio_state,ctx.trackinfosvisu_state,ctx.trackinfoslyrics_state][view];
 side.value=visible;track.value=infos;
 function check(){for(const key of ['N_img','H_img','D_img']){assert.equal(ctx.buttons.NowPlaying[key],side.value?ctx.images.nowplaying_on_icon:ctx.images.nowplaying_off_icon);assert.equal(ctx.buttons.RightSidebar[key],track.value?ctx.images.trackinfos_off:ctx.images.trackinfos_on);}}
 ctx.btn_initialized=false;ctx.build_images();check();
 ctx.build_buttons();check();
 const name=['nowplayinglib_state','nowplayingplaylist_state','nowplayingbio_state','nowplayingvisu_state','nowplayinglyrics_state'][view];
 ctx.on_notify_data(name,1-visible);check();
 ctx.on_notify_data(name,visible);check();
 for(const mode of [1,3,0,1]) {ctx.EoleScaling.setMode(mode);ctx.refreshTitleBarScale();check();}
 assert.equal(side.value,visible);assert.equal(track.value,infos);
}
console.log('PASS: TitleBar initial images, all views/sidebar/track states, repeated builds and scaling preserve state');

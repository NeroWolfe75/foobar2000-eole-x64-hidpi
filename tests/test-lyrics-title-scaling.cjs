const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('themes/eole/js/WSHlyrics_title.js', 'utf8');
function fn(name) {
    const start = source.indexOf('function ' + name + '(');
    assert.ok(start >= 0, name);
    return source.slice(start, source.indexOf('\n}', start) + 2);
}
let factor = 2, repaints = 0, measurements = 0, drawn;
const originalFont = {Name:'Segoe UI',Size:26,Style:0};
const c = vm.createContext({padding_left:35,padding_right:35,lyricsText_Width:-1,ww:0,wh:0,
    font_title:originalFont,g_font:{nowplaying_title:originalFont},colors:{normal_bg:1,normal_txt:2},
    globalProperties:{TextRendering:0},Update_Required_function:'',
    EoleScaling:{scale:n=>Math.round(n*factor),onNotify(name,value){if(name!=='interface_scaling_mode')return false;factor=value;return true;}},
    window:{Repaint(){repaints++;}},get_font(){},get_colors(){},
    all_btns:{x:0,draw(){},calculateSize(){}},build_buttons(){},positionButtons(){c.all_btns.x=c.padding_left+c.lyricsText_Width;},
    oCursor:function(){},oTooltip:function(){},drawAllButtons(){},
    DT_VCENTER:0,DT_SINGLELINE:0,DT_LEFT:0,DT_END_ELLIPSIS:0,DT_NOPREFIX:0,Math});
for(const name of ['on_init','on_size','on_paint','on_font_changed']) vm.runInContext(fn(name),c);
const notifyStart=source.indexOf('function on_notify_data(');
vm.runInContext(source.slice(notifyStart,source.indexOf('    switch(name)',notifyStart))+'}',c);
const gr={SetTextRenderingHint(){},FillSolidRect(){},CalcTextWidth(){measurements++;return 1000;},
    GdiDrawText(...args){drawn=args;}};
c.on_init();
assert.equal(c.padding_left,70,'startup at 200% uses current scale');
for(const next of [1,1.25,1.5,1.75,2,1]) {
    const before=repaints, measured=measurements;
    c.on_notify_data('interface_scaling_mode',next);
    assert.equal(repaints,before+1,'one repaint for scale notification');
    assert.equal(c.lyricsText_Width,-1,'text width cache invalidated');
    for(const width of [40,300]) {
        c.on_size(width,48);
        c.on_paint(gr);
        assert.equal(c.padding_left,Math.round(35*next));
        assert.equal(c.padding_right,Math.round(35*next));
        assert.equal(c.lyricsText_Width,1000+Math.round(10*next),'physical text metric is not scaled twice');
        assert.equal(c.all_btns.x,c.padding_left+c.lyricsText_Width);
        assert.equal(drawn[1],originalFont,'existing title font remains in use');
        assert.equal(drawn[3],c.padding_left);
        assert.equal(drawn[5],Math.max(0,width-2*c.padding_left),'narrow draw width is nonnegative');
    }
    assert.equal(measurements,measured+1,'text measured once per scale');
}
console.log('PASS: production LyricsTitle scale notification, startup, 100/125/150/175/200%, narrow width and long measured title');

const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('themes/eole/js/WSHsmoothplaylist_trackinfos.js', 'utf8');

function functionText(name) {
    const start = source.indexOf('function ' + name + '(');
    assert.ok(start >= 0, name);
    return source.slice(start, source.indexOf('\n}', start) + 2);
}
function methodText(name) {
    const start = source.indexOf('this.' + name + ' = ', source.indexOf('oBrowser = function'));
    assert.ok(start >= 0, name);
    return source.slice(start, source.indexOf('\n    };', start) + 7).replace('this.' + name, 'brw.' + name);
}

let factor = 1, repaints = 0;
const ctx = vm.createContext({
    window: {Name:'BottomPlaylist', DPI:192, Repaint() { repaints++; }}, g_instancetype:0, g_fsize:24,
    EoleScaling:{getFactor:()=>factor,scale:n=>Math.round(n*factor),onNotify(name,value){if(name!=='interface_scaling_mode')return false;factor=value;return true;}},
    cScrollBar:{activeWidth:20,normalWidth:4,hoverWidth:10,downWidth:14,marginTop:3,marginBottom:3,maxCursorHeight:100,defaultWidth:20,defaultMinCursorHeight:20,enabled:true},
    cPlaylistManager:{default_width:200,default_topbarHeight:30,default_botbarHeight:8,default_rowHeight:30,default_scrollbarWidth:10},
    cover:{default_margin:4},cFilterBox:{default_w:120,default_h:20},g_filterbox:{setSize(){}},
    properties:{showHeaderBar:false,rowHeight:30,defaultHeaderBarHeight:40,libraryHeaderBarHeight:40,defaultRowHeight:30,doubleRowPixelAdds:10,
        doubleRowText:false,groupHeaderRowsNumberSimple:2,groupHeaderRowsNumberDouble:2,showGroupHeaders:false,addedRows_end_default:0,
        DropInplaylist:false,margin_bottom:0},
    main_panel_state:{isEqual:()=>false},getProperty:(name,fallback)=>fallback,
    g_first_populate_done:true,ww:400,wh:300,scroll:300,scroll_:300,g_start_:0,g_end_:0,Math,
    refreshSmoothTypography(){},get_images(){},
});
vm.runInContext(source.slice(0, source.indexOf('// Typography only:')), ctx);
vm.runInContext(functionText('check_scroll') + functionText('get_metrics'),ctx);
const notifyStart = source.indexOf('function on_notify_data('), notifyEnd = source.indexOf('    switch(name)',notifyStart);
vm.runInContext(source.slice(notifyStart,notifyEnd) + '}',ctx);
ctx.brw = {
    rows:Array.from({length:100},()=>({type:0,infosraw:'cached',selected:false})),
    rowsCount:100,groups:[{collapsed:true}],scrollbar:{setSize(){},updateScrollbar(){},setCursorButton(){}},
    refreshThumbnails(){},setList(){throw Error('setList must not run on scale notification');},
};
for(const name of ['getlimits','gettags','setSize']) vm.runInContext('(function(){' + methodText(name) + ';}).call(brw)',ctx);

for (const panel of ['BottomPlaylist','NowPlayingPlaylist']) for (const nextFactor of [1.5,2,1,1.25,1.75]) {
    ctx.window.Name = panel;
    const oldHeight = ctx.properties.rowHeight;
    ctx.scroll = ctx.scroll_ = oldHeight*10 + 0.4;
    const rows = ctx.brw.rows, groups = ctx.brw.groups;
    rows[10].selected = true;
    const beforePaint = repaints;
    ctx.on_notify_data('interface_scaling_mode',nextFactor);
    const topRow = Math.floor(ctx.scroll_/ctx.properties.rowHeight);
    const expectedStart = Math.max(0,Math.round(ctx.scroll_/ctx.properties.rowHeight+0.4)-1);
    assert.equal(ctx.g_start_,expectedStart,`${panel} ${nextFactor}x: visible range follows restored scroll`);
    assert.ok(ctx.g_start_ <= topRow && ctx.g_end_ >= topRow, `${panel} ${nextFactor}x: top=${topRow} range=${ctx.g_start_}..${ctx.g_end_} scroll=${ctx.scroll_}`);
    assert.equal(ctx.brw.rows,rows);assert.equal(ctx.brw.groups,groups);assert.equal(rows[10].selected,true);
    assert.ok(Math.abs(ctx.scroll_/ctx.properties.rowHeight-(10+0.4/oldHeight))<0.1,'row anchor retained');
    assert.equal(repaints,beforePaint+1,'one repaint per notification');
}
console.log('PASS: production scaling notification, metrics, viewport, visible range and selection in both panels without wheel');

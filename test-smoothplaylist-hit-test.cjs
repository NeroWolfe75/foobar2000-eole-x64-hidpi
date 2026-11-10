const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('themes/eole/js/WSHsmoothplaylist_trackinfos.js', 'utf8');

// Execute the production pre-dispatch path of each mouse handler.
function mousePrefix(marker, nextMarker, target, context, closing = '\n};') {
    const start = source.indexOf(marker);
    assert.ok(start >= 0, marker);
    const end = source.indexOf(nextMarker, start);
    assert.ok(end > start, nextMarker);
    vm.runInContext(source.slice(start, end).replace('this.on_mouse =', target + '.on_mouse =') + closing, context);
}

const ctx = vm.createContext({
    browser: {x:0,y:40,w:400,h:500,rows:Array.from({length:20},()=>({type:0,rating_length:20,albumId:0})),groups:[{group_height_fix:0}]},
    manager: {x:0,y:40,w:200,h:300,offset:0,scroll:2,scr_w:0,playlists:Array.from({length:20},()=>({}))},
    properties: {rowHeight:30,showRating:false}, cPlaylistManager: {rowHeight:30,topbarHeight:39},
    cColumns: {track_time_part:40}, plman: {GetPlayingItemLocation:()=>({PlaylistItemIndex:-1})},
    brw: {repaint(){}}, scroll_:0, window: {Name:'BottomPlaylist'}, Math,
});
mousePrefix('this.on_mouse = function(event, x, y) {', '        switch(event) {', 'browser', ctx);
mousePrefix('this.on_mouse = function(event, x, y, delta) {', '            case "up":', 'manager', ctx, '\n        }\n};');
ctx.manager._isHover = (x,y) => x>=0 && x<200 && y>=40 && y<340;

for (const name of ['BottomPlaylist','NowPlayingPlaylist']) for (const factor of [1.25,1.5,1.75]) {
    ctx.window.Name = name;
    const rowHeight = Math.round(30*factor);
    ctx.properties.rowHeight = rowHeight;
    ctx.cPlaylistManager.rowHeight = rowHeight;
    ctx.cPlaylistManager.topbarHeight = Math.round(39*factor);
    ctx.browser.y = Math.round(40*factor);
    ctx.browser.h = 500;
    for (const offset of [rowHeight, rowHeight+0.4]) {
        ctx.scroll_ = offset;
        ctx.browser.on_mouse('audit',20,ctx.browser.y);
        assert.equal(ctx.browser.activeRow,Math.floor((ctx.browser.y-Math.floor(ctx.browser.y-offset))/rowHeight),'panel top belongs to the first visible row');
        ctx.browser.on_mouse('audit',20,ctx.browser.y+ctx.browser.h);
        assert.equal(ctx.browser.activeRow,-1,'panel bottom is excluded');
        const boundary = Math.floor(ctx.browser.y + 4*rowHeight - offset);
        for (const [y, expected] of [[boundary-1,3],[boundary,4],[boundary+1,4]]) {
            ctx.browser.on_mouse('audit', 20, y);
            assert.equal(ctx.browser.activeRow, expected, `${name} ${factor}x scroll=${offset} y=${y}`);
            assert.equal(ctx.browser.activeRowTooltip, expected);
        }
        ctx.browser.rows[3].type = 99;
        ctx.browser.on_mouse('audit',20,boundary-1);
        assert.equal(ctx.browser.activeRow,3,'group header retains the preceding pixel');
        ctx.browser.on_mouse('audit',20,boundary);
        assert.equal(ctx.browser.activeRow,4,'group header yields its lower boundary');
        ctx.browser.rows[3].type = 0;
    }
    ctx.manager.y = Math.round(40*factor);
    ctx.manager.h = 300;
    const first = ctx.manager.y + ctx.cPlaylistManager.topbarHeight;
    for (const [y, row] of [[first-1,0],[first,1],[first+1,1],[first+rowHeight-1,1],[first+rowHeight,2]]) {
        ctx.manager.on_mouse('move',20,y);
        assert.equal(ctx.manager.activeRow,row,`${name} manager ${factor}x y=${y}`);
        assert.equal(ctx.manager.activeIndex,row+ctx.manager.scroll);
    }
}
console.log('PASS: production row and manager hit-tests, both panels, fractional scales, smooth scroll, half-open boundaries');

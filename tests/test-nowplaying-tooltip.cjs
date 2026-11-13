const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');const s=fs.readFileSync('themes/eole/js/WSHnowplaying.js','utf8');let calls=[],hidden=0;
const c=vm.createContext({globalProperties:{tooltip_button_delay:450},g_tooltip:{ActivateDelay(...a){calls.push(a)},Deactivate(){hidden++}}});
vm.runInContext(s.slice(0,s.indexOf('function ratingButtonAt')),c);
const gr={CalcTextWidth:(t,f)=>t.length*f.Size};const info={metadb:{}};
for(const scale of [1,1.25,1.5,1.75,2,1,2,1])for(const width of [40,200,1000]){
 const rows=[{x:10,y:100,w:width,h:30,text:'Title '.repeat(20),font:{Size:12*scale}},{x:10,y:140,w:width,h:20,text:'FLAC',font:{Size:10*scale}}];
 c.measureNowPlayingTooltipRows(gr,info,rows);assert.equal(info.line1_width,120*12*scale);assert.equal(info.line3_width,-1);assert.equal(info.tooltip_line3,false);
 let count=calls.length;c.updateNowPlayingTextTooltip(info,11,101);assert.equal(info.tooltip_activated,info.line1_width>width);
 const after=calls.length;c.updateNowPlayingTextTooltip(info,11,101);assert.equal(calls.length,after);
 c.updateNowPlayingTextTooltip(info,11,135);assert.equal(info.tooltip_activated,false);
 c.updateNowPlayingTextTooltip(info,11,141);assert.equal(info.tooltip_activated,40*scale>width);
 c.updateNowPlayingTextTooltip(info,11,200);assert.equal(info.tooltip_activated,false);
 c.measureNowPlayingTooltipRows(gr,info,[]);c.updateNowPlayingTextTooltip(info,11,101);assert.equal(info.tooltip_activated,false);assert.equal(info.line1_width,-1);
}
// Equal width is not truncated; cycling and metadata use currently displayed text.
const row={x:0,y:0,w:40,h:20,text:'ABCD',font:{Size:10}};c.measureNowPlayingTooltipRows(gr,info,[row]);c.updateNowPlayingTextTooltip(info,1,1);assert.equal(info.tooltip_activated,false);
row.text='New technical info';c.measureNowPlayingTooltipRows(gr,info,[row]);c.updateNowPlayingTextTooltip(info,1,1);assert.equal(calls.at(-1)[0],row.text);assert.equal(calls.at(-1)[3],450);assert.equal(calls.at(-1)[4],1200);
row.text='Short';row.w=500;c.measureNowPlayingTooltipRows(gr,info,[row]);c.updateNowPlayingTextTooltip(info,1,1);assert.equal(info.tooltip_activated,false);
console.log('PASS: real GDI tooltip metrics, visible-row hit-test, overflow/equality, hidden rows, scale/width changes, current text, original delay and no repeated activation');
// Original oTooltip must activate from its timer without a new mouse event.
const common=fs.readFileSync('themes/eole/js/JStheme_common.js','utf8'),events=[],timers=[];
const native={Text:'',set TrackActivate(v){events.push(['track',v])},Activate(){events.push(['activate'])},Deactivate(){},TrackPosition(x,y){events.push(['position',x,y])},SetMaxWidth(){}};
const host=vm.createContext({window:{Tooltip:native,ClearInterval(){}},console,g_cursor:{x:1,y:1},setTimeout(fn,delay,arg){timers.push({fn,delay,arg});return 1},clearTimeout(){}});
vm.runInContext(common.slice(common.indexOf('var eoleTooltips'),common.indexOf('\n};',common.indexOf('oTooltip = function'))+4),host);
const tip=new host.oTooltip();events.length=0;
tip.ActivateDelay('truncated',11,21,450,1200,false,'trackinfos');assert.equal(events.length,0);assert.equal(timers[0].delay,450);timers[0].fn(timers[0].arg);
assert.ok(events.some(e=>e[0]==='track'&&e[1]===true));assert.ok(events.some(e=>e[0]==='position'&&e[1]===11&&e[2]===21));assert.ok(events.some(e=>e[0]==='activate'));
assert.ok(!s.includes('nowPlayingRowTooltipExperiment'));assert.ok(!s.includes('nowPlayingNativeTooltipExperiment'));assert.ok(!s.includes('installNowPlayingNativeTooltipExperiment'));
console.log('PASS: original tracking positioning and delayed activation restored; experiment hooks removed');

const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');const s=fs.readFileSync('themes/eole/js/WSHnowplaying.js','utf8');
function fn(n){const a=s.indexOf('function '+n+'(');return s.slice(a,s.indexOf('\n}',a)+2);}
let scale=1,plays=0,rates=0;const gr={CalcTextWidth:(t,f)=>t.length*f.Size,CalcTextHeight:(t,f)=>f.Size*1.4};
const c=vm.createContext({EoleScaling:{scale:n=>Math.round(n*scale)},colors:{},properties:{showRating:true,doubleRowText:true},nowPlayingFonts:{},trackinfostext_state:{isActive:()=>true},g_infos:{metadb:{},txt_line1:'Title',txt_line2:'Album',txt_line3:'FLAC',show_info:true,setSize(){}},TextBtn_info:{setSize(){}},rbutton:Array.from({length:6},()=>({MouseUp(){rates++}})),gdi:{CreateImage:()=>({GetGraphics:()=>gr,ReleaseGraphics(){}})},calculate_visu_margin_left(){},window:{},g_resizing:{on_mouse(){}},ButtonStates:{hide:0},g_cover:{isHover:true,setSize(w,h){this.w=w;this.h=h;this.calls=(this.calls||0)+1}},cur_btn:{state:1,onClick(){plays++}},g_dble_click:false});
vm.runInContext(s.slice(0,s.indexOf('// Panel-local text fonts')),c);vm.runInContext(fn('on_size')+fn('on_mouse_lbtn_up')+fn('on_mouse_lbtn_down')+fn('on_mouse_lbtn_dblclk'),c);
function size(w,h){c.nowPlayingFonts={italicplus5:{Size:17*scale},min1:{Size:11*scale},min2:{Size:10*scale}};c.on_size(w,h);return [c.g_cover.w,c.g_cover.h,JSON.stringify(c.nowPlayingLayout)];}
for(scale of [1,2,1,2,1.5,2]){
 const before=size(300,500);size(200,500);assert.deepEqual(size(300,500),before);
 c.updateNowPlayingLayout(gr);assert.deepEqual([c.g_cover.w,c.g_cover.h,JSON.stringify(c.nowPlayingLayout)],before);
 const star=c.rbutton[2];assert.ok(star.visible);assert.ok(star.y>=c.g_cover.h);
 c.cur_btn={state:1,onClick(){plays++}};c.on_mouse_lbtn_down(star.x+1,star.y+1);c.on_mouse_lbtn_up(star.x+1,star.y+1);c.on_mouse_lbtn_dblclk(star.x+1,star.y+1);
}
assert.equal(plays,0);assert.equal(rates,6);
// Real oCover.resize preserves artwork proportions and fits both available axes.
const start=s.indexOf('this.resize = function(w,h)'),end=s.indexOf('\n\t}',start)+3;
c.target={w:100,h:300,artwork:{Width:200,Height:400},is_playing:false};c.globalProperties={keepProportion:true};c.FormatCover=(art,w,h)=>{assert.ok(Number.isInteger(w)&&w>0&&Number.isInteger(h)&&h>0);return {}};
vm.runInContext(s.slice(start,end).replace('this.resize','target.resize'),c);
for(const art of [{Width:200,Height:400},{Width:400,Height:200}])for(const w of [1,100,300])for(const h of [1,100,400]){Object.assign(c.target,{artwork:art,w,h});c.target.resize();assert.ok(c.target.w_resized<=w&&c.target.h_resized<=h);}
console.log('PASS: real resize/layout history independence, width/scale cycles, cover-rating separation and click priority');

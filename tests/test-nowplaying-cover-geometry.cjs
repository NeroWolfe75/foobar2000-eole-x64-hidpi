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
// Root layout keeps its original information panel allocation.
const layout=require('../themes/eole/js/JSlayout.js');
const state={layout_state:0,main_panel_state:0,rightplaylist_width:210,compacttitlebar:0,mini_controlbar:0,showtrackinfo_big:1,trackinfostext_state:1,
 nowplayinglib_state:1,nowplayingplaylist_state:1,nowplayingbio_state:1,nowplayingvisu_state:1,nowplayinglyrics_state:1,
 trackinfoslib_state:1,trackinfosplaylist_state:1,trackinfosbio_state:1,trackinfosvisu_state:1,trackinfoslyrics_state:1};
for(const height of [400,600,900])for(const scaleFactor of [1,1.5,2]){
 const plan=layout.calculate('root',900,height,state,40,Math.round(64*scaleFactor),Math.round(72*scaleFactor));
 const right=plan.now_playing.rect, info=plan.track_infos.rect, body=height-Math.round(64*scaleFactor)-Math.round(72*scaleFactor);
 const originalInfoHeight=Math.min(Math.floor(height/2),251);
 assert.equal(info[3],Math.min(originalInfoHeight,Math.max(0,body)),'information panel allocation is unchanged');
 assert.equal(right[3],Math.max(0,body-originalInfoHeight));
 c.nowPlayingFonts={italicplus5:{Size:17*scaleFactor},min1:{Size:11*scaleFactor},min2:{Size:10*scaleFactor}};
 scale=scaleFactor;
 const fitted=c.calculateNowPlayingLayout(gr,right[2],right[3],c.g_infos);
 assert.ok(fitted.coverHeight>=1,'cover retains available space after information');
}
for(const scaleFactor of [1,1.5,2]){
 scale=scaleFactor;c.nowPlayingFonts={italicplus5:{Size:17*scale},min1:{Size:11*scale},min2:{Size:10*scale}};
 const standard=c.calculateNowPlayingLayout(gr,210,300,c.g_infos);
 assert.equal(standard.stars.length,6,'five rating stars remain visible');
 assert.equal(standard.rows.length,3,'title, artist and extra information remain visible');
 const tight=c.calculateNowPlayingLayout(gr,210,200,c.g_infos);
 assert.equal(tight.stars.length,6,'low height keeps rating before shrinking cover');
 assert.ok(tight.rows.length>=2,`low height keeps title and artist at ${scaleFactor}x; got ${tight.rows.length}`);
 assert.ok(tight.coverHeight<standard.coverHeight,'cover yields space to essential information');
}
const textState=c.trackinfostext_state;
c.trackinfostext_state={isActive:()=>false};
c.on_size(210,200);
assert.equal(c.g_cover.h,200,'cover-only mode uses the full panel height');
assert.equal(c.nowPlayingLayout.rows.length,0);
assert.ok(c.rbutton.every(button=>!button.visible),'cover-only mode hides rating intentionally');
c.trackinfostext_state=textState;
console.log('PASS: real resize/layout history independence, width/scale cycles, cover-rating separation and click priority');

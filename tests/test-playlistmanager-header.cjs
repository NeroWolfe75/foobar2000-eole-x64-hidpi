const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');const s=fs.readFileSync('themes/eole/js/WSHsmoothplaylistmanager.js','utf8');let scale=1;const draws=[];
const c=vm.createContext({cFilterBox:{x:10},g_zoom_percent:100,managerFonts:{min1:{}},colors:{faded_txt:1},properties:{headerBarHeight:40,headerBarPaddingTop:0},EoleScaling:{scale:n=>Math.round(n*scale)},DT_RIGHT:1,DT_VCENTER:2,DT_CALCRECT:4,DT_NOPREFIX:8,DT_END_ELLIPSIS:16});
vm.runInContext(s.slice(0,s.indexOf('// Local CUI typography')),c);vm.runInContext('function managerPx(n){return EoleScaling.scale(n)}',c);
const gr={CalcTextWidth(t,f){return [...String(t)].reduce((n,ch)=>n+(ch==='l'?3:ch==='…'?9:7),0)*f.factor;},GdiDrawText(...args){draws.push(args)}};
for(const dpi of [96,192])for(scale of [dpi/96,1,1.25,1.5,1.75,2,1,2,1])for(const width of [30,80,150,300,600]){
 c.cFilterBox.x=Math.round(10*scale);c.managerFonts.min1={factor:scale};const box={w:Math.max(1,width-39*scale),empty_text:'Playlists...',font_empty:{factor:scale},text:'',edit:false};
 draws.length=0;const b=c.drawPlaylistManagerCounter(gr,width,box,'4 playlists');
 assert.ok(b.titleWidth>=0);
 if(b.showCounter){assert.equal(draws.length,1);assert.ok(b.titleX+b.titleWidth<=b.counterX);assert.ok(b.counterX+b.counterWidth<=width-Math.round(12*scale)+1e-8);}
 else assert.equal(draws.length,0);
 if(width===600)assert.equal(b.showCounter,true);if(width===30)assert.equal(b.showCounter,false);
 box.edit=true;assert.equal(c.drawPlaylistManagerCounter(gr,width,box,'4 playlists').showCounter,false);
 box.edit=false;box.text='query';assert.equal(c.drawPlaylistManagerCounter(gr,width,box,'4 playlists').showCounter,false);
}
// Real oFilterBox.draw temporarily clips placeholder paint while retaining input hit geometry.
const a=s.indexOf('this.draw = function(gr, x, y)',s.indexOf('oFilterBox = function')),b=s.indexOf('\n    };',a)+7;
c.box={headerTextBounds:{titleWidth:25},inputbox:{w:300,h:20,text:'',edit:false,draw(){assert.equal(this.w,25)}},search_bt:{h:20,draw(){}},reset_bt:{h:20,draw(){}}};
vm.runInContext(s.slice(a,b).replace('this.draw','box.draw'),c);c.box.draw(gr,10,0);assert.equal(c.box.inputbox.w,300);
console.log('PASS: actual header measurement/counter drawing, all DPI/scales/widths, ellipsis bounds, counter hiding, preserved input geometry');

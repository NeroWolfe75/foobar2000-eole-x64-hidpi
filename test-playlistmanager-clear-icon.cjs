const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');
const manager=fs.readFileSync('themes/eole/js/WSHsmoothplaylistmanager.js','utf8'),filters=fs.readFileSync('themes/eole/js/WSHfilter.js','utf8');
function getImages(s){const a=s.indexOf('    this.getImages = function()',s.indexOf('oFilterBox = function'));return s.slice(a,s.indexOf('\n\t};',a)+4).replace('this.getImages','target.getImages');}
function run(s,factor,zoom){
 function image(w,h,lines=[],resized=false){return {Width:w,Height:h,lines,GetGraphics:()=>({SetSmoothingMode(){},DrawLine(...line){lines.push(line)}}),ReleaseGraphics(){},Resize(w,h){assert.equal(resized,false);return image(w,h,lines.map(l=>l.map((n,i)=>i<4?n*w/this.Width:i===4?n*w/this.Width:n)),true)}}}
 const c=vm.createContext({target:{images:{}},properties:{darklayout:false,headerBarPaddingTop:0},g_zoom_percent:zoom,theme_img_path:'images',colors:{normal_txt:1,reseticon_down:2},gdi:{Image:()=>image(18,18),CreateImage:image},button:function(img){this.w=img.Width;this.h=img.Height;this.draw=function(gr,x,y){this.x=x;this.y=y}},managerPx:n=>Math.round(n*factor),managerImage:i=>factor===1?i:i.Resize(Math.round(i.Width*factor),Math.round(i.Height*factor)),filterImage:i=>factor===1?i:i.Resize(Math.round(i.Width*factor),Math.round(i.Height*factor))});
 vm.runInContext(getImages(s),c);c.target.getImages();return c;
}
for(const dpi of [96,192])for(const mode of ['auto',1,1.25,1.5,1.75,2,1,2,1])for(const zoom of [80,100,125]){
 const factor=mode==='auto'?dpi/96:mode,m=run(manager,factor,zoom),f=run(filters,factor,zoom);
 for(const k of ['resetIcon_off','resetIcon_ov','resetIcon_dn']){assert.equal(m.target.images[k].Width,f.target.images[k].Width);assert.deepEqual(m.target.images[k].lines,f.target.images[k].lines);}
 // Execute real PlaylistManager paint positioning; input box remains unchanged.
 const a=manager.indexOf('this.draw = function(gr, x, y)',manager.indexOf('oFilterBox = function')),b=manager.indexOf('\n    };',a)+7;
 m.target.inputbox={w:200,h:Math.round(22*factor),text:'query',draw(){}};vm.runInContext(manager.slice(a,b).replace('this.draw','target.draw'),m);m.target.draw({},10,5);
 const bt=m.target.reset_bt;assert.ok(Math.abs(bt.y+bt.h/2-(5+m.target.inputbox.h/2))<=0.5);assert.equal(bt.w,m.target.images.resetIcon_off.Width);
}
console.log('PASS: actual Filter/PlaylistManager clear rasters match size, strokes and palette; all scales/DPI/zoom; real paint centers hit rectangle');

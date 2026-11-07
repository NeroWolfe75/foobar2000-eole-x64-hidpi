const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');const source=fs.readFileSync('themes/eole/js/WSHnowplaying.js','utf8');
let factor=1;const c=vm.createContext({EoleScaling:{scale:n=>Math.round(n*factor)},colors:{normal_txt:1,faded_txt:2},properties:{},nowPlayingFonts:{}});
vm.runInContext(source.slice(0,source.indexOf('function updateNowPlayingLayout')),c);
const gr={CalcTextHeight:(t,f)=>f.Size*1.4};
for(const dpi of [96,192])for(factor of [dpi/96,1,1.25,1.5,1.75,2,1,2,1])for(const w of [20,100,300,600])for(const h of [0,1,30,100,400,900])for(const rating of [false,true])for(const double of [false,true]){
 c.properties.showRating=rating;c.properties.doubleRowText=double;
 c.nowPlayingFonts={italicplus5:{Size:17*factor},min1:{Size:11*factor},min2:{Size:10*factor}};
 const infos={txt_line1:'Long title '.repeat(50),txt_line2:'Artist | Album',txt_line3:'FLAC | 900K',show_info:true,metadb:{}};
 const r=c.calculateNowPlayingLayout(gr,w,h,infos);
 assert.ok(r.coverHeight>=1&&r.height>=0&&r.height<=h);
 const rects=[...r.stars.slice(1,2),...r.rows];for(const x of rects){assert.ok(x.x>=0&&x.x+x.w<=w+1e-8);assert.ok(x.y>=0&&x.y+x.h<=h+1e-8);}
 for(let i=1;i<rects.length;i++)assert.ok(rects[i].y>=rects[i-1].y+rects[i-1].h);
 if(h===900&&w===300)assert.equal(r.rows.length,double?3:2);
 if(h<30)assert.equal(r.rows.length,0);
}
// Real rating methods share paint rectangles, including invisible zero-rating button.
const a=source.indexOf('function ButtonUI_R()'),b=source.indexOf('function oInfos()',a);
Object.assign(c,{imgw:20,imgh:20,g_infos:{metadb:{},rating:2},rating_spacing:10,g_cursor:{getActiveZone:()=>'',setCursor(){}},IDC_HAND:1,IDC_ARROW:0,rating_hover_id:false});
vm.runInContext(source.slice(a,b),c);const button=new c.ButtonUI_R();Object.assign(button,{visible:true,x:20,y:30,width:40,height:40});
assert.equal(button.MouseMove(20,30,2),true);assert.equal(button.MouseMove(60,30,2),false);button.visible=false;assert.equal(button.MouseMove(30,40,2),false);
console.log('PASS: production text layout all scales/DPI, measured rows, priority hiding, narrow/tiny panels, no overlaps, rating hit rectangles');

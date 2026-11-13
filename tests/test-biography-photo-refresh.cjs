const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
const source = fs.readFileSync('themes/eole/js/biography/scripts/images.js', 'utf8');
const artist = 'Nightwish', folder = 'C:\\PHOTOS\\Nightwish\\';
const files = new Map([[folder + 'update.txt', 0]]), loaded = [];
const context = vm.createContext({
    ppt:{artistView:true,cycPhoto:true,imgFilterLfm:true,text_only:false,showFilmStrip:false},
    panel:{block:()=>false,id:{}},
    $:{file:p=>files.has(p),shuffle:a=>a,equal:(a,b)=>JSON.stringify(a)===JSON.stringify(b)},
    utils:{Glob:p=>[...files.keys()].filter(f=>f.startsWith(p.slice(0,-1))),GetFileSize:p=>files.get(p)},
    fso:{GetFileName:p=>p.split('\\').at(-1)},
    name:{isLfmImg:(f,a)=>f.startsWith(a+'_')&&/_[a-f0-9]{32}\.jpg$/i.test(f)},
    art:{cache:{}},filmStrip:{scroll:{pos:{art:{}}},check(){},logScrollPos(){}},seeker:{upd(){}},
});
vm.runInContext(source+'\nthis.Images = Images;', context);
const img = Object.create(context.Images.prototype);
Object.assign(img,{artist,art:{folder,folderSup:'',images:[],list:[],allFilesLength:1,ix:0,done:true,cusPhotoLocation:false},
    filter:{size:false},exclArr:[],init:true,blackListed:()=>false,filmOK:()=>false,
    setCheckArr(){},loadImg:(cache,key)=>loaded.push(key)});
context.img = img;
img.getArtImg(true,true);
assert.equal(img.art.images.length,0,'initial empty listing shows NO PHOTO');
for(let n=1;n<=5;n++) files.set(folder+artist+'_'+n.toString(16).padStart(32,'0')+'.jpg',2048);
img.refreshArtistPhotos(artist,folder);
assert.equal(img.art.images.length,5);
assert.equal(loaded.length,1);
assert.ok(loaded[0].startsWith(folder+artist+'_'));
const nextArtist='Five Finger Death Punch',nextFolder='C:\\PHOTOS\\Five Finger Death Punch\\';
img.artist=nextArtist;img.art.folder=nextFolder;img.clearArtCache(true);img.art.allFilesLength=0;
const previousLoads=loaded.length;
img.refreshArtistPhotos(artist,folder);
assert.equal(loaded.length,previousLoads,'late notification must not show previous artist');
assert.equal(img.art.images.length,0);
console.log('PASS: NO PHOTO -> 5 published photos -> image load; stale artist notification ignored');

const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path').win32,crypto=require('crypto');
const base='themes/eole/js/biography/scripts/',source=fs.readFileSync(base+'lastfm.js','utf8');
const serverSource=fs.readFileSync(base+'server.js','utf8'),callbacks=fs.readFileSync(base+'callbacks.js','utf8');
const loader=fs.readFileSync('themes/eole/js/SMPbiography.js','utf8');
assert.ok(!/diagnostics\.js|bioPhotoAudit/.test(loader),'production loader must not load diagnostic overrides');
assert.ok(!/cscript|\.vbs|\$\.run/.test(source.slice(source.indexOf('class DldArtImages'),source.indexOf('class LfmAlbum'))));
const id=n=>n.toString(16).padStart(32,'0'),url=n=>'https://lastfm.freetls.fastly.net/i/u/'+id(n),folder='C:\\TEST_CACHE\\Nightwish\\';
const photo=(n,artist='Nightwish')=>path.join('C:\\TEST_CACHE',artist,artist+'_'+id(n)+'.jpg');
function harness(options={}){
    const files=new Map(),dirs=new Set([folder.slice(0,-1)]),requests=[],timers=new Map(),events=[],logs=[];let now=1000000,serial=0,active=0,maxActive=0,artist='Nightwish';
    const png=Buffer.from([0xff,0xd8,0xff,2,3,4,5,6]);
    const fail=stage=>{if(options.fail===stage)throw Error('private path/details must not escape');};
    const put=(p,bytes=png)=>files.set(p,{bytes:Buffer.from(bytes),time:now});
    if(options.fresh)put(folder+'update.txt',Buffer.alloc(0));
    for(let i=1;i<=(options.photos||0);i++)put(photo(i));
    if(options.zeroPhoto)put(photo(1),Buffer.alloc(0));
    const fso={GetFileName:path.basename,GetTempName:()=>options.tempCollision?'collision':('bio'+(++serial)+'.tmp'),BuildPath:path.join,
        CreateTextFile(p,overwrite){assert.equal(overwrite,false);fail('reserve');if(files.has(p))throw Error('exists');put(p,Buffer.alloc(0));return {Close(){fail('reserve-close');}};},
        MoveFile(a,b){fail('move');assert.equal(path.dirname(a),path.dirname(b));assert.ok(a.endsWith('.part'));assert.ok(files.has(a));
            if(options.race)put(b,Buffer.from('KEEP'));if(files.has(b))throw Error('exists');files.set(b,files.get(a));files.delete(a);events.push(['publish',b]);},
        DeleteFile(p){assert.ok(p.endsWith('.part'));events.push(['delete-temp',p]);files.delete(p);}};
    class Http{
        constructor(){fail('http-create');this.readyState=0;this.live=false;}
        open(method,value,async){assert.equal(method,'GET');assert.equal(async,true);fail('open');this.url=value;this.gallery=value.includes('/+images');this.readyState=1;}
        setRequestHeader(k,v){events.push(['header',k,v]);}
        send(){fail('send');this.live=true;active++;maxActive=Math.max(maxActive,active);assert.equal(active,1);requests.push(this);}
        abort(){if(this.live){active--;this.live=false;}events.push(['abort']);if(this.onreadystatechange)this.onreadystatechange();}
        get status(){assert.equal(this.readyState,4,'no status reads at intermediate states');if(options.statusComError)throw {number:-2146697211};return this.code;}
        get responseText(){assert.ok(this.gallery);return options.largeGallery?'x'.repeat(2*1024*1024+1):'gallery';}
        getResponseHeader(k){assert.equal(this.readyState,4);if(k==='Content-Type')return options.type===undefined?'image/jpeg':options.type;
            assert.equal(k,'Content-Length');fail('headers');return options.length===undefined?'8':String(options.length);}
        get responseBody(){fail('body');return this.binary;}
        complete(code=200){this.code=code;this.binary={bytes:options.bytes||png};this.readyState=4;if(this.live){active--;this.live=false;}this.onreadystatechange();}
    }
    class Stream{
        Open(){fail('stream-open');}set Type(v){assert.equal(v,1);}Write(binary){fail('write');assert.equal(binary,requests.at(-1).binary);this.bytes=binary.bytes;}
        get Size(){return options.badStreamSize?7:this.bytes.length;}
        set Position(v){assert.equal(v,0);events.push(['position',v]);}
        Read(n){assert.equal(n,8);if(options.signatureComError)throw {number:-2146825287};fail('signature-read');return this.bytes.subarray(0,n);}
        SaveToFile(p,mode){assert.equal(mode,2);assert.ok(files.has(p),'file must first be reserved');fail('save');put(p,this.bytes);}
        Close(){fail('close');events.push(['close']);}
    }
    const cfg={dlArtImg:true,photoNum:options.photoNum||5,photoAutoAdd:options.autoAdd===undefined?true:options.autoAdd,
        photoLimit:options.limit||0,storageFolder:'C:\\TEST_STORAGE\\',pth:{foImgArt:'cache'},remap:{foImgArt:'cache'},sup:{foImgArt:'cache'},...options.cfg};
    const c=vm.createContext({Map,Set,Date:class extends Date{static now(){return now;}},cfg,ppt:{panelActive:true,multiServer:false},
        $:{server:true,file:p=>files.has(p),folder:p=>dirs.has(p.replace(/\\$/,'')),lastModified:p=>files.get(p).time,
            clean:s=>s.replace(/[\\/:*?"<>|]/g,'_'),htmlParse:(list,a,b,fn)=>{if(list)list.forEach(fn);},
            buildPth:p=>{fail('mkdir');dirs.add(p.replace(/\\$/,''));},
            run(){throw Error('artist photos must not launch a process');},save(){throw Error('use checked marker write');},
            jsonParse:()=>Array.from({length:5},()=>({'#text':'https://cdn.test/size/cover.jpg'}))},
        fso,utils:{Glob:p=>[...files.keys()].filter(f=>f.startsWith(p.slice(0,-1))),GetFileSize:p=>files.get(p)?.bytes.length||0,
            WriteTextFile(p,text,bom){assert.equal(text,'');assert.equal(bom,true);fail('marker');put(p,Buffer.alloc(0));events.push(['marker',p]);}},
        name:{artist:()=>artist,album:()=>'',title:()=>'',isLfmImg:(f,a)=>new RegExp('^'+a+'_[a-f0-9]{32}\\.jpg$','i').test(f)},
        panel:{isRadio:()=>false,cleanPth:(value,focus,type)=>path.join('C:\\TEST_CACHE',type==='server'?'SERVER_ONLY':artist)+'\\',lock:false},lib:{inLibrary:()=>true},tag:{genres:Array(701)},
        img:{blacklist:()=>options.blacklist||[],refreshArtistPhotos:(a,f)=>events.push(['refresh-artist-photos',a,f])},
        doc:{open(){fail('parse');},close(){events.push(['doc-close']);},createElement:()=>({set innerHTML(v){},getElementsByTagName:()=>options.links||Array.from({length:40},(_,i)=>({src:url(i+1).replace('/i/u/','/i/u/avatar170s/')}))})},
        timer:{decelerating(){events.push(['refresh']);},clear(){}},but:{on_script_unload(){}},txt:{deactivateTooltip(){}},window:{NotifyOthers:(n,v)=>events.push(['notify',n,v])},
        DldLastfmGenresWhitelist:class{search(){events.push(['genre-refresh']);}},
        console:{log:line=>{
            if(options.consoleThrows)throw Error('console unavailable');
            logs.push(line);
        }},md5:{hashStr:v=>crypto.createHash('md5').update(v).digest('hex')},setTimeout(fn,ms){assert.ok(ms===30000||ms===15000);const key=++serial;timers.set(key,fn);return key;},clearTimeout:key=>timers.delete(key),
        ActiveXObject:function(prog){if(prog==='Microsoft.XMLHTTP')return new Http();if(prog==='ADODB.Stream')return new Stream();
            assert.equal(prog,'Msxml2.DOMDocument.6.0');fail('signature-dom');return {createElement(){return {set dataType(v){assert.equal(v,'bin.hex');},set nodeTypedValue(v){assert.ok(v.length<=8);this.value=v;},get text(){return options.badSignatureHex?'not-hex':this.value.toString('hex');}};}};},
        gdi:{Image(p){fail('gdi');assert.ok(files.has(p));return options.nullImage||options.decoderMismatch?null:{Width:options.badDimensions?0:800,Height:600};}}
    });
    vm.runInContext(serverSource.slice(0,serverSource.indexOf('const damerauLevenshtein')),c);
    vm.runInContext(source.slice(source.indexOf('const MAX_ARTIST_PHOTO_BYTES'),source.indexOf('class LfmTrack'))+
        '\nthis.server=Object.create(Server.prototype);Object.assign(server,{artist:"",photoJob:null,photoStopped:false,photoHistory:new Map(),exp:86400000,lfm:{server:"www.last.fm"},imgToRecycle:[],expired:()=>false,checkTrack:()=>{},setImgRecycler:()=>{},urlDone:()=>false});this.Downloader=DldArtImages;this.Album=LfmAlbum;this.ServerClass=Server;',c);
    const unload=callbacks.slice(callbacks.indexOf('function on_script_unload()'),callbacks.indexOf('const windowMetricsPath'));
    vm.runInContext(unload,c);
    return {c,files,requests,timers,events,logs,put,get maxActive(){return maxActive;},get active(){return active;},get now(){return now;},
        advance(ms){now+=ms;},start(a='Nightwish',force=false){artist=a;c.server.getBio(force,{ix:0,arr:[],focus:false},0);},
        gallery(code=200){requests.at(-1).complete(code);},image(code=200){requests.at(-1).complete(code);},
        drain(code=200){for(let i=0;c.server.photoJob&&i<50;i++){assert.ok(!requests.at(-1).gallery);requests.at(-1).complete(code);}},
        state(){return [...c.server.photoHistory.values()].at(-1);},photos(){return [...files.keys()].filter(f=>/_[a-f0-9]{32}\.jpg$/.test(f));}};
}
let cases=0;
const good=harness();good.start();assert.equal(good.requests.length,1);assert.equal(good.photos().length,0);
const lateGallery=good.requests[0].onreadystatechange;
good.requests[0].readyState=2;lateGallery();good.requests[0].readyState=3;lateGallery();assert.equal(good.requests.length,1);
good.gallery();assert.equal(good.requests.length,2);assert.equal(good.photos().length,0);assert.ok(!good.files.has(folder+'update.txt'));
for(let i=0;i<5;i++){const callback=good.requests.at(-1).onreadystatechange;good.image();callback();
    assert.equal(good.photos().length,i+1);if(i<4)assert.ok(!good.files.has(folder+'update.txt'));}
assert.equal(good.requests.length,6);assert.equal(good.maxActive,1);assert.equal(good.active,0);assert.equal(good.timers.size,0);
assert.equal(good.state().outcome,'complete');assert.ok(good.files.has(folder+'update.txt'));assert.ok(![...good.files.keys()].some(p=>p.endsWith('.part')));
assert.ok(good.events.some(e=>e[0]==='refresh-artist-photos'&&e[1]==='Nightwish'&&e[2]===folder));
assert.ok(good.events.some(e=>e[0]==='notify'&&e[1]==='bio_artistPhotosPublished'));
good.start();good.start();assert.equal(good.requests.length,6);cases++;
for(const options of [{fresh:true},{zeroPhoto:true,fresh:true}]){const h=harness(options);h.start();assert.equal(h.requests.length,1);h.gallery();h.drain();assert.equal(h.photos().length,5);
    // A pre-existing zero-byte file is intentionally never overwritten; retry remains bounded.
    if(options.zeroPhoto){assert.equal(h.files.get(photo(1)).bytes.length,0);assert.equal(h.state().outcome,'partial');assert.ok(!h.events.some(e=>e[0]==='marker'));}cases++;}
for(const n of [1,3,7,20,40]){const h=harness({photoNum:n});h.start();h.gallery();h.drain();assert.equal(h.photos().length,n);assert.equal(h.requests.length,n+1);cases++;}
const partial=harness();partial.start();partial.gallery();partial.image();partial.drain(503);assert.equal(partial.photos().length,1);assert.equal(partial.state().outcome,'partial');
assert.ok(!partial.files.has(folder+'update.txt'));partial.start();assert.equal(partial.requests.length,6);partial.advance(60000);partial.start();partial.gallery();partial.drain();
assert.equal(partial.photos().length,5);assert.equal(partial.state().outcome,'complete');cases++;
const timedPartial=harness();timedPartial.start('Shinedown');timedPartial.gallery();
timedPartial.image();assert.equal(timedPartial.events.filter(e=>e[0]==='refresh-artist-photos').length,1);
assert.equal(timedPartial.events.filter(e=>e[0]==='notify'&&e[1]==='bio_artistPhotosPublished').length,1);
timedPartial.image();assert.equal(timedPartial.events.filter(e=>e[0]==='refresh-artist-photos').length,2);
for(let i=0;i<3;i++) [...timedPartial.timers.values()][0]();
assert.equal(timedPartial.state().outcome,'partial');assert.equal(timedPartial.photos().length,2);
assert.equal(timedPartial.photos().length,2);
assert.ok(timedPartial.files.has(photo(1,'Shinedown'))&&timedPartial.files.has(photo(2,'Shinedown')));
assert.equal(timedPartial.events.filter(e=>e[0]==='notify'&&e[1]==='bio_artistPhotosPublished').length,2);
assert.equal(timedPartial.maxActive,1);timedPartial.start('Shinedown');assert.equal(timedPartial.requests.length,6);
timedPartial.advance(60000);timedPartial.start('Shinedown');timedPartial.gallery();
assert.equal(timedPartial.requests.at(-1).url,url(3));timedPartial.drain();
assert.equal(timedPartial.photos().length,5);assert.equal(timedPartial.state().outcome,'complete');cases++;
const failed=harness({fresh:true});for(let attempt=0;attempt<3;attempt++){failed.start();failed.gallery(503);failed.start();assert.equal(failed.requests.length,attempt+1);failed.advance(attempt?300000:60000);}
failed.advance(99999999);failed.start();assert.equal(failed.requests.length,3);assert.equal(failed.state().attempts,3);cases++;
const full=harness({photos:5,fresh:true});full.start();full.start();assert.equal(full.requests.length,0);cases++;
const noNew=harness({photos:5});noNew.start();noNew.gallery();assert.equal(noNew.requests.length,1);assert.equal(noNew.state().outcome,'checked-no-new');assert.ok(noNew.files.has(folder+'update.txt'));cases++;
const none=harness({links:[]});none.start();none.gallery();assert.equal(none.state().outcome,'failed');assert.ok(!none.files.has(folder+'update.txt'));cases++;
const off=harness({photos:5,autoAdd:false});off.start();assert.equal(off.requests.length,0);cases++;
const noAddLimit=harness({photos:8,autoAdd:false,limit:5});noAddLimit.start();assert.equal(noAddLimit.requests.length,0);assert.equal(noAddLimit.c.server.imgToRecycle.length,3);cases++;
const fillGap=harness({photos:2,autoAdd:false,fresh:true});fillGap.start();fillGap.gallery();fillGap.drain();assert.equal(fillGap.requests.length,4);assert.equal(fillGap.photos().length,5);cases++;
const add=harness({photos:5,limit:5,links:Array.from({length:40},(_,i)=>({src:url(i+6).replace('/i/u/','/i/u/avatar170s/')}))});
add.start();add.gallery();assert.equal(add.c.server.imgToRecycle.length,0);add.image();assert.equal(add.c.server.imgToRecycle.length,0);add.drain();
assert.equal(add.photos().length,10);assert.equal(add.c.server.imgToRecycle.length,5);assert.ok(add.events.findIndex(e=>e[0]==='marker')>add.events.findIndex(e=>e[0]==='publish'));cases++;
const limitedPartial=harness({photos:5,limit:5,links:Array.from({length:5},(_,i)=>({src:url(i+6).replace('/i/u/','/i/u/avatar170s/')}))});
limitedPartial.start();limitedPartial.gallery();limitedPartial.image();limitedPartial.drain(500);assert.equal(limitedPartial.c.server.imgToRecycle.length,1);
assert.equal(limitedPartial.state().outcome,'partial');assert.ok(!limitedPartial.files.has(folder+'update.txt'));cases++;
const blocked=harness({blacklist:[id(1)+'.jpg']});blocked.start();blocked.gallery();assert.equal(blocked.requests[1].url,url(2));blocked.drain();assert.ok(!blocked.files.has(photo(1)));cases++;
for(const raw of ['http://lastfm.freetls.fastly.net/i/u/avatar170s/'+id(1),'https://lastfm.freetls.fastly.net.evil/i/u/avatar170s/'+id(1),
    'https://user@lastfm.freetls.fastly.net/i/u/avatar170s/'+id(1),'https://127.0.0.1/i/u/avatar170s/'+id(1),'https://lastfm.freetls.fastly.net/i/u/avatar170s/../evil']){
    const h=harness({links:[{src:raw}]});h.start();h.gallery();assert.equal(h.requests.length,1);assert.equal(h.state().outcome,'failed');cases++;}
const query=harness({photoNum:1,links:[{src:url(1).replace('/i/u/','/i/u/avatar170s/')+'?format=jpeg&v=1'}]});query.start();query.gallery();
assert.ok(query.requests[1].url.endsWith('?format=jpeg&v=1'));query.drain();assert.ok(query.files.has(photo(1)));cases++;
for(const host of ['lastfm.freetls.fastly.net','lastfm-img.freetls.fastly.net','lastfm-img2.akamaized.net','images.last.fm']){
    const filename='artist-photo-2026.jpeg',pathname='/i/u/770x0/'+filename;
    const src='https://'+host+'/i/u/avatar170s/770x0/'+filename+'?format=jpeg&v=1';
    const h=harness({photoNum:1,links:[{src}]});h.start();h.gallery();
    assert.equal(h.requests[1].url,'https://'+host+pathname+'?format=jpeg&v=1');h.drain();
    assert.ok(h.files.has(path.join(folder,'Nightwish_'+crypto.createHash('md5').update(pathname.slice(1)).digest('hex')+'.jpg')));cases++;
}
for(const artist of ['Five Finger Death Punch','A very long artist name with spaces and many additional words repeated to exercise the artist folder and filename']){
    const h=harness({photoNum:1});h.c.img.artist=artist;h.c.img.art={folder:path.join('C:\\TEST_CACHE',artist)+'\\',cusPhotoLocation:false};
    h.start(artist);assert.equal(h.c.server.photoJob.img_folder,h.c.img.art.folder);
    h.gallery();h.drain();assert.ok(h.photos().some(p=>p.includes(artist+'_'+id(1))));cases++;
}
const queryBlacklist=harness({blacklist:[id(1)+'.jpg'],links:[{src:url(1).replace('/i/u/','/i/u/avatar170s/')+'?v=1'}]});
queryBlacklist.start();queryBlacklist.gallery();assert.equal(queryBlacklist.requests.length,1);assert.equal(queryBlacklist.photos().length,0);cases++;
const duplicate=harness({links:Array.from({length:40},()=>({src:url(1).replace('/i/u/','/i/u/avatar170s/')}))});duplicate.start();duplicate.gallery();duplicate.drain();assert.equal(duplicate.requests.length,2);cases++;
const forced=harness({photos:5,fresh:true});forced.start();assert.equal(forced.requests.length,0);forced.start('Nightwish',true);forced.gallery();assert.equal(forced.state().outcome,'checked-no-new');cases++;
const oversizedGallery=harness({largeGallery:true});oversizedGallery.start();oversizedGallery.gallery();assert.equal(oversizedGallery.requests.length,1);assert.equal(oversizedGallery.state().outcome,'failed');cases++;
const collision=harness({tempCollision:true,photoNum:1});const otherTemp=path.join(folder,'collision.part');collision.put(otherTemp,Buffer.from('KEEP'));
collision.start();collision.gallery();collision.drain();assert.equal(collision.files.get(otherTemp).bytes.toString(),'KEEP');assert.ok(!collision.files.has(photo(1)));cases++;
for(const options of [{length:''},{length:'unknown'},{length:7},{length:2097153},{type:'application/octet-stream'},
    {length:'',bytes:Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])}]){
    const h=harness({...options,photoNum:1});h.start();h.gallery();h.drain();
    assert.equal(h.photos().length,1);assert.equal(h.state().outcome,'complete');cases++;
}
const maxBytes=5*1024*1024;
const allowedBytes=Buffer.alloc(maxBytes);allowedBytes.set([0xff,0xd8,0xff]);
const atLimit=harness({photoNum:1,length:maxBytes,bytes:allowedBytes});atLimit.start();atLimit.gallery();atLimit.drain();
assert.equal(atLimit.photos().length,1);assert.equal(atLimit.files.get(photo(1)).bytes.length,maxBytes);cases++;
const overBytes=Buffer.alloc(maxBytes+1);overBytes.set([0xff,0xd8,0xff]);
const actualTooLarge=harness({photoNum:1,length:'',bytes:overBytes});
actualTooLarge.start();actualTooLarge.gallery();actualTooLarge.drain();
assert.equal(actualTooLarge.photos().length,0);assert.ok(actualTooLarge.logs.some(line=>line.includes('stream-size')));
assert.ok(!actualTooLarge.events.some(e=>e[0]==='publish'));cases++;
for(const [options,operation] of [
    [{photoNum:1,length:maxBytes+1},'image-header-validation'],
    [{photoNum:1,length:'',bytes:Buffer.from('<html>fake image')},'image-signature'],
    [{photoNum:1,badSignatureHex:true},'signature-hex'],
    [{photoNum:1,signatureComError:true},'signature-read'],
    [{photoNum:1,decoderMismatch:true,type:'application/octet-stream'},'gdi-decode']
]){
    const h=harness(options);h.start();h.gallery();h.drain();
    assert.equal(h.logs.length,1,'one concise error per failed image');
    assert.ok(h.logs[0].includes(operation));
    assert.ok(!h.logs[0].includes('{')&&!h.logs[0].includes('TEST_CACHE')&&!h.logs[0].includes('fake image'));cases++;
}
for(const options of [{length:maxBytes+1},{badStreamSize:true},{nullImage:true},{badDimensions:true},{race:true},{badSignatureHex:true},{signatureComError:true},
    {bytes:Buffer.from('<html>not an image')},{bytes:Buffer.alloc(0)},{bytes:Buffer.from([0xff,0xd8,0xff,1,2]),decoderMismatch:true},
    ...['headers','body','stream-open','write','signature-read','signature-dom','reserve','reserve-close','save','close','gdi','move','marker','mkdir','parse','open','send','http-create'].map(fail=>({fail}))]){
    const h=harness(options);assert.doesNotThrow(()=>h.start());if(h.c.server.photoJob){h.gallery();h.drain();}
    assert.ok(![...h.files.keys()].some(p=>p.endsWith('.part')));assert.equal(h.timers.size,0);assert.equal(h.active,0);
    if(options.fail!=='marker')assert.ok(!h.files.has(folder+'update.txt'));assert.ok(h.state().outcome==='failed'||h.state().outcome==='partial');cases++;}
for(const phase of ['gallery','image'])for(const event of ['timeout','artist','unload']){
    const h=harness();h.start();if(phase==='image')h.gallery();const old=h.requests.at(-1),late=old.onreadystatechange;
    if(event==='timeout'){[...h.timers.values()][0]();if(phase==='image')h.drain(500);}
    else if(event==='artist')h.start('Radiohead');else h.c.on_script_unload();
    old.readyState=4;old.code=200;old.binary={bytes:Buffer.from([1,2])};late();
    assert.ok(!h.files.has(folder+'update.txt'));assert.ok(!h.photos().some(p=>p.startsWith(folder)));assert.ok(h.maxActive<=1);
    if(event==='unload'){h.start();assert.equal(h.c.server.photoStopped,true);assert.equal(h.timers.size,0);assert.equal(h.active,0);}cases++;}
const expiredCallback=harness();expiredCallback.start();expiredCallback.gallery();const oldTimeout=[...expiredCallback.timers.values()][0];expiredCallback.image();
oldTimeout();expiredCallback.drain();assert.equal(expiredCallback.photos().length,5);assert.equal(expiredCallback.state().outcome,'complete');cases++;
const role=harness();role.start();const callback=role.requests[0].onreadystatechange;role.c.$.server=false;callback();assert.equal(role.active,0);assert.equal(role.c.server.photoJob,null);cases++;
const cleared=harness();cleared.start();cleared.start('');assert.equal(cleared.requests.length,1);assert.equal(cleared.active,0);cases++;
const bounded=harness();for(let i=0;i<70;i++)bounded.start('Artist'+i);assert.equal(bounded.c.server.photoHistory.size,64);bounded.c.on_script_unload();cases++;
// Existing album-art VBScript path remains executable and separate from artist photos.
const album=harness();album.put(album.c.cfg.storageFolder+'foo_lastfm_img.vbs',Buffer.from('existing'));
album.c.$.run=(command,style)=>album.events.push(['vbs',command,style]);const a=new album.c.Album(()=>{});
Object.assign(a,{getStats:false,xmlhttp:{responseText:'album'},pth:'C:\\ALBUM\\cover',fo:'C:\\ALBUM\\'});a.analyse();
assert.equal(album.events.filter(e=>e[0]==='vbs').length,1);assert.match(album.events.find(e=>e[0]==='vbs')[1],/cscript.*foo_lastfm_img\.vbs/);cases++;
const noDuplicate=harness();noDuplicate.start();noDuplicate.start();noDuplicate.start();assert.equal(noDuplicate.requests.length,1);
noDuplicate.gallery();noDuplicate.drain();assert.equal(noDuplicate.state().outcome,'complete');
for(let i=0;i<20;i++)noDuplicate.start();assert.equal(noDuplicate.requests.length,6);assert.equal(noDuplicate.logs.length,0);cases++;
const freshEmpty=harness({fresh:true});freshEmpty.start();assert.equal(freshEmpty.requests.length,1);cases++;
for(const [fail,errorStage] of [['http-create','http-create'],['open','http-open'],['send','http-send'],['parse','gallery-parse'],['mkdir','cache-directory'],
    ['headers','Content-Length'],['body','responseBody-write'],['write','responseBody-write'],['signature-read','signature-read'],['signature-dom','signature-dom'],['reserve','temporary-reserve'],['save','temporary-save'],
    ['close','stream-close'],['gdi','gdi-decode'],['move','publish'],['marker','update-marker']]){
    const h=harness({photoNum:1,fail});h.start();if(h.c.server.photoJob){h.gallery();h.drain();}
    assert.ok(h.logs.some(r=>r.includes(errorStage)),fail+' must identify the reached operation');
    if(fail==='move')assert.ok(!h.files.has(photo(1)));
    cases++;
}
const noConsole=harness({consoleThrows:true});noConsole.start();noConsole.gallery();noConsole.drain();assert.equal(noConsole.photos().length,5);assert.equal(noConsole.state().outcome,'complete');cases++;
const httpTrace=harness();httpTrace.start();httpTrace.gallery(403);assert.ok(httpTrace.logs.some(r=>r.includes('gallery-http-status (403)')));cases++;
const status600=harness();status600.start('Shinedown');
assert.equal(status600.requests[0].url,'https://www.last.fm/music/Shinedown/+images');
const nightwishUrl=harness();nightwishUrl.start('Nightwish');
assert.equal(nightwishUrl.requests[0].url,'https://www.last.fm/music/Nightwish/+images');
status600.gallery(600);assert.equal(status600.requests.length,1);
assert.ok(status600.logs.some(r=>r.includes('gallery-http-status (600)')));
status600.start('Shinedown');assert.equal(status600.requests.length,1);
status600.advance(60000);status600.start('Shinedown');assert.equal(status600.requests.length,2);
status600.gallery(600);status600.start('Shinedown');assert.equal(status600.requests.length,2);
status600.advance(300000);status600.start('Shinedown');assert.equal(status600.requests.length,3);
status600.gallery(600);status600.advance(99999999);status600.start('Shinedown');
assert.equal(status600.requests.length,3);assert.equal(status600.state().attempts,3);cases++;
const comStatus=harness({statusComError:true});comStatus.start('Shinedown');comStatus.gallery(200);
assert.ok(comStatus.logs.some(r=>r.includes('status (-2146697211)')));cases++;
const imageHttpTrace=harness({photoNum:1});imageHttpTrace.start();imageHttpTrace.gallery();imageHttpTrace.image(503);
assert.ok(imageHttpTrace.logs.some(r=>r.includes('image-http-status (503)')));cases++;
const timeTrace=harness();timeTrace.start();[...timeTrace.timers.values()][0]();assert.ok(timeTrace.logs.some(r=>r.includes('timeout')));cases++;
for(const [field,value,reason] of [['role',false,'not-server'],['active',false,'panel-inactive'],['download',false,'downloads-disabled']]){
    const h=harness();if(field==='role')h.c.$.server=value;else if(field==='active')h.c.ppt.panelActive=value;else h.c.cfg.dlArtImg=value;
    h.start();h.start();assert.equal(h.requests.length,0);assert.equal(h.logs.length,0,reason);cases++;
}
for(const raw of ['https://lastfm.freetls.fastly.net:443/i/u/avatar170s/'+id(1)+'?format=jpg',
    'https://lastfm-img2.akamaized.net/i/u/avatar170s/'+id(1)+'.jpg?size=large',
    'https://images.last.fm/i/u/avatar170s/'+id(1).replace(/0/g,'%30')+'.jpg']){
    const h=harness({photoNum:1,links:[{src:raw}]});h.start();h.gallery();assert.equal(h.requests.length,2);
    assert.equal(h.requests[1].url,raw.replace('avatar170s/',''));h.drain();assert.ok(h.files.has(photo(1)));cases++;
}
for(const raw of ['https://unknown.invalid/i/u/avatar170s/'+id(1),
    'https://lastfm.freetls.fastly.net/outside/avatar170s/nonstandard-id',
    'http://lastfm.freetls.fastly.net/i/u/avatar170s/'+id(1)]){
    const h=harness({links:Array.from({length:40},()=>({src:raw}))});h.start();h.gallery();
    assert.equal(h.requests.length,1);assert.equal(h.state().outcome,'failed');cases++;
}
for(const host of ['unknown.invalid','lastfm.freetls.fastly.net.evil','evil-lastfm.freetls.fastly.net',
    'lastfm-img.freetls.fastly.net.evil','evil.lastfm-img.freetls.fastly.net','lastfm-img2.freetls.fastly.net']){
    const h=harness({links:Array.from({length:40},()=>({src:'https://'+host+'/i/u/avatar170s/'+id(1)+'?private=SECRET'}))});
    h.start();h.gallery();assert.equal(h.requests.length,1);
    assert.ok(h.logs.every(line=>!line.includes(host)&&!line.includes('SECRET')));cases++;
}
const credentials=harness({links:[{src:'https://user@lastfm.freetls.fastly.net/i/u/avatar170s/'+id(1)}]});
credentials.start();credentials.gallery();assert.equal(credentials.requests.length,1);
assert.equal(credentials.state().outcome,'failed');cases++;
const panelSource=fs.readFileSync(base+'panel.js','utf8');
for(const artist of ['Five Finger Death Punch','An Artist With '+ 'Long Name '.repeat(12)]){
    const h=harness();h.c.cfg.expandPath=p=>p;h.c.cfg.pth.foImgArt='C:/TEST_CACHE/'+artist+'/';
    h.c.$.eval=p=>p;h.c.$.replaceAt=(s,i,v)=>s.slice(0,i)+v+s.slice(i+1);
    vm.runInContext('panel.cleanPth = ({'+panelSource.slice(panelSource.indexOf('\tcleanPth('),panelSource.indexOf('\tclick(x, y, menu)'))+'}).cleanPth;',h.c);
    h.c.img.artist=artist;h.c.img.art={folder:h.c.panel.cleanPth(h.c.cfg.pth.foImgArt,false)};
    h.start(artist);assert.equal(h.c.server.photoJob.img_folder,h.c.img.art.folder);
    cases++;
}
for(const line of noConsole.logs)assert.ok(!/https?:|TEST_CACHE|TEST_STORAGE|<html/i.test(line));
console.log(`PASS: ${cases} production artist-photo downloader cases; real Server/getBio and Last.fm functions, sequential requests, cache/backoff, atomic publication, GDI/errors/cancellation, no photo processes and preserved album VBS`);

const fs = require('fs');
const vm = require('vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('themes/eole/js/biography/scripts/lastfm.js', 'utf8');
const serverSource = fs.readFileSync('themes/eole/js/biography/scripts/server.js', 'utf8');
const jpg = Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3, 4, 5]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const link = 'https://lastfm.freetls.fastly.net/i/u/300x300/cover.jpg';
function harness(options = {}) {
    const files = new Map(), requests = [], timers = new Map(), events = [];
    let serial = 0;
    class Http {
        open(method, url, async) { assert.equal(method, 'GET'); assert.equal(async, true); this.url = url; }
        send() { requests.push(this); }
        abort() { events.push('abort'); }
        getResponseHeader() { return options.length || '8'; }
        get responseBody() { return {bytes: options.bytes || jpg}; }
        complete(status = 200) { this.status = status; this.readyState = 4; this.onreadystatechange(); }
    }
    class Stream {
        Open() {} set Type(v) { assert.equal(v, 1); }
        Write(v) { this.bytes = v.bytes; } get Size() { return this.bytes.length; }
        set Position(v) { assert.equal(v, 0); }
        Read(n) { return this.bytes.subarray(0, n); }
        SaveToFile(p, mode) { assert.equal(mode, 2); assert.ok(files.has(p)); files.set(p, this.bytes); }
        Close() {}
    }
    const fso = {
        BuildPath: (dir, file) => dir + file, GetTempName: () => 'tmp' + ++serial,
        CreateTextFile(p, overwrite) { assert.equal(overwrite, false); assert.ok(!files.has(p)); files.set(p, Buffer.alloc(0)); return {Close() {}}; },
        MoveFile(a, b) { if (options.race) files.set(b, Buffer.from('KEEP')); assert.ok(!files.has(b)); files.set(b, files.get(a)); files.delete(a); events.push('publish'); },
        DeleteFile(p) { files.delete(p); }
    };
    const c = vm.createContext({
        cfg: {storageFolder: 'storage/', albStrip: false, imgRevHQ: false}, ppt: {multiServer: false},
        $: {server: true, file: p => files.has(p), buildPth: () => {}, jsonParse: () => Array.from({length: 5}, () => ({'#text': options.link === undefined ? link : options.link})), run() { throw Error('VBS launched'); }, trace() {}},
        server: {coverJob: null, coverSearch: null, auto_corr: 1, updateNotFound() {}, lfm: {def_EN: true}, url: {lfm: 'https://ws.audioscrobbler.com/2.0/?format=json'}, urlDone: () => false},
        fso, utils: {GetFileSize: p => files.get(p)?.length},
        gdi: {Image: () => options.decodeFail ? null : {Width: 300, Height: 300}},
        timer: {decelerating: v => {assert.equal(v, true); events.push('refresh');}},
        md5: {hashStr: () => 'hash'},
        ActiveXObject: function(name) { return name === 'Microsoft.XMLHTTP' ? new Http() : name === 'ADODB.Stream' ? new Stream() : {createElement: () => ({set dataType(v) {assert.equal(v, 'bin.hex');}, set nodeTypedValue(v) {this.value = v;}, get text() {return this.value.toString('hex');}})}; },
        setTimeout(fn, ms) {assert.equal(ms, 15000); const id = ++serial; timers.set(id, fn); return id;}, clearTimeout: id => timers.delete(id)
    });
    vm.runInContext(source.slice(source.indexOf('class LfmAlbum'), source.indexOf('class LfmTrack')) + '\nthis.Album = LfmAlbum;', c);
    vm.runInContext(serverSource.slice(0, serverSource.indexOf('const damerauLevenshtein')) + '\nthis.ServerClass = Server;', c);
    Object.setPrototypeOf(c.server, c.ServerClass.prototype);
    function start(prefix = 'cache/cover', revImg = false) {
        const a = new c.Album(() => {});
        c.server.coverSearch = a;
        Object.assign(a, {getStats: false, xmlhttp: {responseText: '{}'}, albumArtist: 'Artist', album: 'Album', albm: 'Album', fo: prefix.slice(0, prefix.lastIndexOf('/') + 1), pth: prefix, rev_img: revImg});
        a.analyse(); return a;
    }
    return {c, files, requests, timers, events, start};
}
let cases = 0;
for (const [prefix, revImg] of [['music/cover', false], ['cache/Artist - Album', true]]) {
    const h = harness(); h.start(prefix, revImg); assert.equal(h.requests.length, 1);
    const late = h.requests[0].onreadystatechange; h.requests[0].complete();
    assert.deepEqual(h.files.get(prefix + '.jpg'), jpg); assert.deepEqual(h.events.filter(v => v === 'refresh'), ['refresh']);
    late(); assert.equal(h.events.filter(v => v === 'publish').length, 1);
    h.start(prefix, revImg); assert.equal(h.requests.length, 1); cases++;
}
for (const options of [{status: 404}, {bytes: Buffer.from('badbytes')}, {bytes: Buffer.alloc(5 * 1024 * 1024 + 1, 1)}, {length: String(6 * 1024 * 1024)}, {decodeFail: true}, {link: 'http://evil.test/cover.jpg'}, {link: ''}, {link: 'https://evil.test/cover.jpg'}]) {
    const h = harness(options); h.start();
    if (h.requests.length) h.requests[0].complete(options.status || 200);
    assert.ok(!h.files.has('cache/cover.jpg')); assert.ok(!h.events.includes('refresh')); cases++;
}
const timeout = harness(); timeout.start(); const late = timeout.requests[0].onreadystatechange;
[...timeout.timers.values()][0](); timeout.requests[0].complete(); late();
assert.ok(!timeout.files.has('cache/cover.jpg')); cases++;
const changed = harness(); const old = changed.start(); const lateOld = changed.requests[0].onreadystatechange;
changed.c.server.cancelCoverDownload(); changed.start('cache/second'); changed.requests[0].complete(); lateOld();
assert.ok(!changed.files.has('cache/cover.jpg')); changed.requests[1].complete(); assert.ok(changed.files.has('cache/second.jpg')); cases++;
const cached = harness(); cached.files.set('cache/cover.jpg', Buffer.from('KEEP')); cached.start();
assert.equal(cached.requests.length, 0); assert.equal(cached.files.get('cache/cover.jpg').toString(), 'KEEP'); cases++;
const raced = harness({race: true}); raced.start(); raced.requests[0].complete();
assert.equal(raced.files.get('cache/cover.jpg').toString(), 'KEEP'); assert.ok(!raced.events.includes('refresh')); cases++;
const pngCover = harness({link: 'https://images.last.fm/i/u/size/cover.png', bytes: png}); pngCover.start(); pngCover.requests[0].complete();
assert.deepEqual(pngCover.files.get('cache/cover.png'), png); cases++;
console.log(`PASS: ${cases} cover downloader cases`);

const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const base = 'themes/eole/js/biography/scripts/';
const server = fs.readFileSync(base + 'server.js', 'utf8');
const lastfm = fs.readFileSync(base + 'lastfm.js', 'utf8');
const settings = fs.readFileSync(base + 'settings.js', 'utf8');
const loader = fs.readFileSync('themes/eole/js/SMPbiography.js', 'utf8');
assert.doesNotMatch(server + lastfm + settings + loader, /foo_lastfm_img\.vbs|cscript(?:\.exe)?|createImgDlFile/i);
assert.match(fs.readFileSync(base + 'helpers.js', 'utf8'), /WScript\.Shell/);
let cases = 2;
const method = settings.slice(settings.indexOf('\tcheckCfg() {'), settings.indexOf('\tcheckFiles(v) {'));
for (const scenario of [
    {current: true, legacy: true, marker: true, copied: false, created: false},
    {current: true, legacy: false, marker: false, copied: false, created: false},
    {current: false, legacy: true, marker: true, copied: true, created: false},
    {current: false, legacy: true, marker: false, copied: true, created: false},
    {current: false, legacy: false, marker: true, copied: false, created: true},
    {current: false, legacy: false, marker: false, copied: false, created: true},
    {current: false, legacy: true, marker: false, failCopy: true, copied: false, created: true}
]) {
    const files = new Set();
    const current = 'storage/biography.cfg', legacy = 'profile/yttm\\biography.cfg', marker = 'storage/foo_lastfm_img.vbs';
    if (scenario.current) files.add(current);
    if (scenario.legacy) files.add(legacy);
    if (scenario.marker) files.add(marker);
    if (scenario.legacy) files.add('profile/yttm\\blacklist_image.json');
    const events = [];
    const c = vm.createContext({
        fb: {ProfilePath: 'profile/'}, cfg: {storageFolder: 'storage/'}, settings: [],
        $: {file: p => files.has(p), save: (p) => {files.add(p); events.push('save');}, jsonParse: () => ({legacy: true})},
        fso: {CopyFile(a, b) {if (scenario.failCopy) throw Error('copy'); files.add(b); events.push('copy:' + a);}},
        item_properties: '', item_properties_alternative_grouping: '', nowplaying: '', radioParser: ''
    });
    const obj = vm.runInContext('({' + method + '})', c);
    Object.assign(obj, {bio: current, item_properties: 'storage/items', item_properties_alternative_grouping: 'storage/items2', nowplaying: 'storage/now', radioParser: 'storage/radio', createCfg() {events.push('create');}});
    const migrated = obj.checkCfg();
    assert.equal(!!migrated, scenario.copied);
    assert.equal(events.includes('copy:' + legacy), scenario.copied);
    assert.equal(events.includes('create'), scenario.created);
    cases++;
}
console.log(`PASS: ${cases} legacy-removal and configuration-migration cases`);

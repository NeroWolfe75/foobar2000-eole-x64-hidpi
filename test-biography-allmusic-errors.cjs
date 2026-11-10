const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('themes/eole/js/biography/scripts/allmusic.js', 'utf8');
const secret = '<html>Cloudflare 203.0.113.9 https://private.example X-Secret: token</html>';

function harness() {
	const logs = [], updates = [], requests = [], intervals = [], timeouts = [];
	const server = {album: 'Album', albumArtist: 'Artist', updateNotFound: value => updates.push(value), getBio: () => updates.push('getBio'), url: {am: 'https://allmusic.com/'}};
	const context = vm.createContext({
		ActiveXObject: function () {
			const request = {Status: 0, ResponseText: '', headers: [], Open(method, url) {this.method = method; this.url = url;}, SetRequestHeader(...pair) {this.headers.push(pair);}, SetTimeouts(...values) {this.timeouts = values;}, Send() {}, WaitForResponse() {}, Abort() {}};
			requests.push(request);
			return request;
		},
		setTimeout: fn => {timeouts.push(fn); return fn;}, clearTimeout() {},
		setInterval: fn => {intervals.push(fn); return fn;}, clearInterval() {},
		console: {log: value => logs.push(value)},
		$: {trace: (value, serverLog) => logs.push('Biography' + (serverLog ? ' Server' : '') + ': ' + value), file: () => false},
		server, cfg: {partialMatch: 'partial'},
		doc: {open() {}, close() {}, createElement: () => ({innerHTML: '', getElementsByTagName: () => []})}
	});
	vm.runInContext(source + '\nthis.api = {send, onStateChange, Bio: DldAllmusicBio, Rev: DldAllmusicRev, parse};', context);
	return {context, logs, updates, requests, intervals, timeouts, server};
}

async function settle() {await new Promise(resolve => setImmediate(resolve));}
function complete(h, status, response = secret) {
	const request = h.requests.at(-1);
	request.Status = status;
	request.ResponseText = response;
	h.intervals.at(-1)();
}
function downloader(h, kind) {
	const object = Object.create(kind === 'bio' ? h.context.api.Bio.prototype : h.context.api.Rev.prototype);
	Object.assign(object, {artist: 'Artist', album: 'Album', albumArtist: 'Artist', title: 'Title', pth_bio: 'bio.txt', pth_rev: 'rev.txt', dn_type: 'review', force: false, art: {}, userAgent: 'agent'});
	return object;
}

(async () => {
	let cases = 0;
	for (const [status, response] of [[403, secret], [403, 'Forbidden'], [404, 'Missing']]) {
		const h = harness();
		let rejected;
		h.context.api.send({URL: 'https://private.example', requestHeader: [['referer', 'https://private.example']]}).catch(error => {rejected = error;});
		complete(h, status, response);
		await settle();
		assert.deepEqual(Object.keys(rejected).sort(), ['category', 'status']);
		assert.equal(rejected.category, 'http');
		assert.equal(rejected.status, status);
		assert.equal(JSON.stringify(rejected).includes(secret), false);
		cases++;
	}
	for (const [kind, item, expected] of [['bio', 'id', 'biography'], ['bio', 'artist', 'biography'], ['bio', 'artistPage', 'biography'], ['rev', 'id', 'review'], ['rev', 'artistPage', 'biography']]) {
		const h = harness(), object = downloader(h, kind);
		object.search(item, 'https://private.example', 'https://private.example');
		complete(h, 403);
		await settle();
		assert.ok(h.logs.includes(`Biography Server: allmusic | ${expected} | HTTP 403 | http`), `${kind}/${item}: ${h.logs.join('; ')}`);
		assert.ok(!h.logs.join(' ').includes(secret));
		assert.ok(!/private\.example|203\.0\.113\.9|X-Secret|Cloudflare|<html>/.test(h.logs.join(' ')));
		cases++;
	}
	{
		const h = harness();
		let error;
		h.context.api.send({URL: 'https://private.example'}).catch(value => {error = value;});
		h.requests[0].WaitForResponse = () => {throw Error(secret);};
		h.timeouts[0]();
		await settle();
		assert.equal(error.category, 'transport');
		assert.equal(error.status, null);
		assert.ok(!JSON.stringify(error).includes(secret));
		cases++;
	}
	{
		const h = harness(), object = downloader(h, 'bio');
		object.search('id', 'https://private.example', 'https://private.example');
		const request = h.requests[0];
		assert.equal(request.url, 'https://private.example');
		assert.equal(request.method, 'GET');
		assert.deepEqual(request.headers.map(pair => pair[0]), ['referer', 'user-agent']);
		assert.deepEqual(request.timeouts, [5000, 5000, 5000, 5000]);
		request.WaitForResponse = () => {throw Error(secret);};
		h.timeouts[0]();
		await settle();
		assert.ok(h.logs.includes('Biography Server: allmusic | biography | HTTP ? | transport'));
		assert.ok(!h.logs.join(' ').includes(secret));
		assert.equal(h.updates.length, 0);
		cases++;
	}
	{
		const h = harness();
		let rejected;
		h.context.api.send({URL: 'https://private.example'}).catch(error => {rejected = error;});
		complete(h, 404);
		await settle();
		assert.equal(rejected.status, 404);
		cases++;
	}
	{
		const h = harness();
		h.context.ActiveXObject = function () {throw Error(secret);};
		let rejected;
		h.context.api.send({URL: 'https://private.example'}).catch(error => {rejected = error;});
		await settle();
		assert.equal(rejected.category, 'transport');
		assert.equal(rejected.status, null);
		assert.ok(!JSON.stringify(rejected).includes(secret));
		cases++;
	}
	{
		const h = harness(), object = downloader(h, 'rev');
		h.context.api.parse.amSearch = () => {throw Error(secret);};
		object.search('id', 'https://private.example', 'https://private.example');
		complete(h, 200, 'valid response');
		await settle();
		assert.deepEqual(h.updates.slice(0, 3), ['getBio', 'Bio partial rev.txt', 'Rev partial rev.txt']);
		assert.ok(!h.logs.join(' ').includes(secret));
		cases++;
	}
	console.log(`AllMusic error tests: ${cases} passed`);
})().catch(error => {console.error(error); process.exitCode = 1;});

// node --test. The experimental reader against a real HTTP server that behaves badly on purpose.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { after, beforeEach, test } from 'node:test';
globalThis.window = { addEventListener() {} };
const { readPackage } = await import(new URL('../work/apps/viewer-after/vendor/exelearning/package-reader.min.js', import.meta.url));
const { mediaOf, openRemote, RemoteArchive } = await import('./remote-archive.mjs');
const zip = clip => execFileSync('python3', ['-c', `
import sys, zipfile, io
b = io.BytesIO()
with zipfile.ZipFile(b, 'w') as z:
    z.writestr('index.html', '<p>One</p><a href="two.html">2</a>', zipfile.ZIP_DEFLATED)
    z.writestr('content/a b.mp4', bytes(${clip}))
    z.writestr('two.html', '<video src="content/a%20b.mp4"></video>', zipfile.ZIP_DEFLATED)
    z.writestr('content/other.mp3', bytes(${clip}))
sys.stdout.buffer.write(b.getvalue())`], { maxBuffer: 1e8 });
const bytes = zip(400_000);
let seen, behave;
const server = createServer((q, r) => {
    const m = /^bytes=(\d+)-(\d+)$/.exec(q.headers.range ?? '');
    seen.push(q.headers.range ?? 'whole');
    if (q.headers.authorization !== 'Bearer t') return r.writeHead(401).end();
    if (behave?.(q, r, seen.length)) return;
    if (!m) return r.end(bytes);
    r.writeHead(206).end(bytes.subarray(+m[1], +m[2] + 1));
}).listen(0, '127.0.0.1');
await once(server, 'listening');
after(() => { server.closeAllConnections(); server.close(); });
beforeEach(() => { seen = []; behave = null; });
const url = `http://127.0.0.1:${server.address().port}/`;
const host = (over = {}) => ({
    size: bytes.length, revision: async () => 'r1',
    fetch: (range, signal) => fetch(url, { headers: { range, authorization: 'Bearer t' }, signal }), ...over,
});
const whole = async () => (await fetch(url, { headers: { authorization: 'Bearer t' } })).blob();
const wholes = () => seen.filter(s => s === 'whole').length;

test('opens the pages without the media, and brings the media that a page names once', async () => {
    const course = await openRemote(host(), readPackage, whole);
    assert.equal(course.remote, true);
    assert.deepEqual([...course.entries.keys()], ['index.html', 'content/a b.mp4', 'two.html', 'content/other.mp3']);
    const opening = seen.length;
    assert.equal(wholes(), 0);
    assert.deepEqual(mediaOf(course.entries, 'index.html'), []);
    const needed = mediaOf(course.entries, 'two.html');
    assert.deepEqual(needed, ['content/a b.mp4']);
    await Promise.all([course.load(needed), course.load(needed)]);
    await course.load(needed);
    assert.equal(seen.length, opening + 1);
    assert.deepEqual(new Uint8Array(await course.entries.get(needed[0]).arrayBuffer()), new Uint8Array(400_000));
    assert.equal(course.entries.get(needed[0]).type, 'video/mp4');
    assert.ok(course.entries.get('content/other.mp3') instanceof RemoteArchive);
});
test('uses the body when the server sends the whole file, without asking again', async () => {
    behave = (q, r) => { r.end(bytes); return true; };
    const course = await openRemote(host(), readPackage, whole);
    assert.equal(course.remote, false);
    assert.equal(course.entries.get('content/a b.mp4').size, 400_000);
    assert.equal(wholes(), 0);
});
for (const [name, status] of [['an expired session', 401], ['a permission that was removed', 403], ['an unsatisfiable range', 416]]) {
    test(`leaves ${name} to the ordinary download`, async () => {
        behave = (q, r) => q.headers.range && (r.writeHead(status).end(), true);
        assert.equal((await openRemote(host(), readPackage, whole)).remote, false);
        assert.equal(wholes(), 1);
    });
}
test('never mixes two revisions', async () => {
    let n = 0;
    const course = await openRemote(host({ revision: async () => ++n < 2 ? 'r1' : 'r2' }), readPackage, whole);
    assert.equal(course.remote, false); // changed while opening
    let revision = 'r1';
    const open = await openRemote(host({ revision: async () => revision }), readPackage, whole);
    revision = 'r2';
    await assert.rejects(open.load(['content/a b.mp4']), /changed/); // changed later: the host opens it again
});
test('downloads the whole file when the provider gives no revision or size', async () => {
    for (const over of [{ revision: async () => null }, { size: 0 }]) assert.equal((await openRemote(host(over), readPackage, whole)).remote, false);
});
test('refuses a part of another length', async () => {
    behave = (q, r) => q.headers.range && (r.writeHead(206).end('short'), true);
    assert.equal((await openRemote(host(), readPackage, whole)).remote, false);
});
test('waits and tries again when the provider limits the requests or the network fails', async () => {
    behave = (q, r, n) => n === 1 ? (r.writeHead(429, { 'retry-after': '1' }).end(), true) : n === 2 ? (q.socket.destroy(), true) : false;
    const t = performance.now();
    assert.equal((await openRemote(host(), readPackage, whole)).remote, true);
    assert.ok(performance.now() - t > 900);
});
test('stops the pending reads when the course is closed', async () => {
    const course = await openRemote(host(), readPackage, whole);
    let closed;
    behave = (q, r) => { closed = once(r, 'close'); r.writeHead(206); r.write('x'); return true; };
    const loading = assert.rejects(course.load(['content/a b.mp4']));
    await new Promise(r => setTimeout(r, 100));
    course.dispose();
    await loading; await closed;
});
test('gives the same error as a download for what is not a package, or is offline', async () => {
    await assert.rejects(openRemote(host({ fetch: async () => { throw new TypeError('offline'); } }), readPackage, whole));
});

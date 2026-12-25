// Remote opening under simulated networks. Prints one JSON line for each run.
// node net.mjs COURSES PROFILES STRATEGIES PAIRS [traverse]     (comma separated lists)
import { createServer } from 'node:http';
import { createReadStream, existsSync, openSync, readFileSync, readSync, readdirSync, rmSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { createInflateRaw, inflateRawSync } from 'node:zlib';
const { default: pw } = await import(createRequire('/tools/').resolve('playwright'));
const [courses, profiles, strategies, pairs, traverse] = process.argv.slice(2);
// Round trip in ms and Mbit/s. One link shared by every connection. TCP's slow start is not simulated.
const NET = { local: [0, 0], fast: [10, 500], normal: [40, 100], previous: [80, 50], constrained: [120, 10], latency: [200, 20] };
const THRESHOLD = +(process.env.THRESHOLD || 20 * 1048576);
const wait = ms => ms > 0 ? new Promise(r => setTimeout(r, ms)) : null;
const types = { '.js': 'application/javascript', '.mjs': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.webm': 'video/webm', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const read = f => readFileSync('/sys/fs/cgroup/' + f, 'utf8');
const inUse = () => { const s = read('memory.stat'); return (+/^anon (\d+)/m.exec(s)[1] + +/^shmem (\d+)/m.exec(s)[1]) / 1048576; };
const cpu = () => +/usage_usec (\d+)/.exec(read('cpu.stat'))[1] / 1000;
const round = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v;

function indexOf(fd, size) { // the directory, for the server's own delivery and the naive strategy
    const tail = Buffer.alloc(Math.min(size, 65557)); readSync(fd, tail, 0, tail.length, size - tail.length);
    const end = tail.lastIndexOf('PK\x05\x06', undefined, 'latin1');
    const dir = Buffer.alloc(tail.readUInt32LE(end + 12)); readSync(fd, dir, 0, dir.length, tail.readUInt32LE(end + 16));
    const index = {}, head = Buffer.alloc(4);
    for (let at = 0; at < dir.length;) {
        const [n, x, c] = [28, 30, 32].map(o => dir.readUInt16LE(at + o)), name = dir.toString('utf8', at + 46, at + 46 + n), local = dir.readUInt32LE(at + 42);
        readSync(fd, head, 0, 4, local + 26);
        if (!name.endsWith('/')) index[name] = { start: local + 30 + head.readUInt16LE(0) + head.readUInt16LE(2), size: dir.readUInt32LE(at + 20), method: dir.readUInt16LE(at + 10) };
        at += 46 + n + x + c;
    }
    return { index, bytes: dir.length };
}
let net = NET.local, count, free = 0, file, fd, dir;
const reset = () => { count = { requests: 0, preflights: 0, directory: 0, bytes: 0 }; free = 0; };
async function send(r, length, chunk) { // bytes leave when the shared link has room for them
    const rate = net[1] * 1e6 / 8;
    for (let at = 0; at < length && !r.destroyed;) {
        const n = Math.min(rate ? 65536 : 1 << 20, length - at), data = chunk(at, n);
        if (rate) { const now = performance.now(); free = Math.max(free, now) + n / rate * 1000; await wait(free - now); }
        if (r.destroyed) return;
        count.bytes += n;
        if (!r.write(data)) await new Promise(done => { r.once('drain', done); r.once('close', done); });
        at += n;
    }
    r.end();
}
const part = start => (at, n) => { const b = Buffer.alloc(n); readSync(fd, b, 0, n, start + at); return b; };
const provider = createServer(async (q, r) => {
    r.setMaxListeners(0); // Every wait for a slow client adds one.
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    r.setHeader('access-control-allow-origin', '*');
    await wait(net[0]);
    if (q.method === 'OPTIONS') { count.preflights++; return r.writeHead(204, { 'access-control-allow-headers': 'authorization,range', 'access-control-max-age': '3600' }).end(); }
    count.requests++;
    const files = path.startsWith('/files/');
    if (!files && q.headers.authorization !== 'Bearer t') return r.writeHead(401).end();
    const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? '');
    if (path === '/meta.json') { const b = Buffer.from('{"revision":"1"}'); return send(r, b.length, () => b); }
    if (path === '/index.json') { // costs what the directory weighs
        const b = Buffer.from(JSON.stringify(dir.index)); count.bytes += dir.bytes; r.setHeader('content-type', 'application/json');
        if (net[1]) await wait(dir.bytes * 8 / net[1] / 1000);
        count.directory++; return r.end(b);
    }
    let start, size, whole;
    if (files) {
        const e = dir.index[path.slice(7)]; if (!e) return r.writeHead(404).end();
        r.setHeader('content-type', types[extname(path)] ?? 'application/octet-stream');
        if (e.method) { whole = inflateRawSync(part(e.start)(0, e.size)); size = whole.length; } else { start = e.start; size = e.size; }
        r.setHeader('accept-ranges', 'bytes'); r.setHeader('cache-control', 'private, max-age=600');
    } else { start = 0; size = statSync(file).size; r.setHeader('content-type', 'application/zip'); }
    const a = m ? +m[1] : 0, b = m ? Math.min(m[2] ? +m[2] : size - 1, size - 1) : size - 1;
    if (!files && m && b >= size - 65557 && b === size - 1) count.directory++;
    r.writeHead(m ? 206 : 200, { 'content-length': b - a + 1, ...(m && { 'content-range': `bytes ${a}-${b}/${size}` }) });
    await send(r, b - a + 1, whole ? (at, n) => whole.subarray(a + at, a + at + n) : part(start + a));
}).listen(0, '127.0.0.1');
const app = createServer((q, r) => {
    const path = new URL(q.url, 'http://x').pathname;
    const p = path.startsWith('/reader/') ? join('/apps/moodle-after', path.slice(8)) : join('/', path);
    if (!/^\/(reader|remote)\//.test(path) || !existsSync(p)) return r.writeHead(404).end();
    r.setHeader('content-type', types[extname(p)] ?? 'application/octet-stream'); createReadStream(p).pipe(r);
}).listen(0, '127.0.0.1');
await Promise.all([provider, app].map(s => new Promise(r => s.listening ? r() : s.once('listening', r))));
const at = s => `http://127.0.0.1:${s.address().port}`;

async function run(course, profile, strategy, n) {
    const out = { course, profile, strategy, round: n, ...(traverse && { traverse: true }), ok: false, step: 'open' };
    net = NET[profile]; reset(); rmSync('/tmp/profile', { recursive: true, force: true });
    const browser = await pw.chromium.launchPersistentContext('/tmp/profile', { viewport: { width: 1280, height: 800 }, ignoreDefaultArgs: ['--disable-dev-shm-usage'], args: ['--autoplay-policy=no-user-gesture-required'] });
    let peak = 0; const timer = setInterval(() => { peak = Math.max(peak, inUse()); }, 25);
    try {
        const page = browser.pages()[0], frame = page.frameLocator('#contentFrame'), limit = 400000;
        page.setDefaultTimeout(limit);
        await page.goto('about:blank'); await new Promise(r => setTimeout(r, 400));
        const cpu0 = cpu(), real = course === 'course57';
        const ready = id => (real ? frame.locator('main, #main, article, .exe-content').first() : frame.locator('#' + id)).waitFor();
        const loaded = () => frame.locator('body').evaluate(async () => {
            if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        });
        const mark = name => { out[name + 'Requests'] = count.requests; out[name + 'MiB'] = count.bytes / 1048576; };
        const go = async path => {
            await frame.locator('html').evaluate(e => { e.dataset.left = ''; });
            const t = performance.now(); await page.evaluate(p => { window.go(p); }, path);
            await frame.locator('html:not([data-left]) body').waitFor(); await ready(path === 'index.html' ? 'one' : 'two'); await loaded(); return performance.now() - t;
        };
        const media = action => frame.locator('video, audio').first().evaluate(async (v, action) => {
            const fail = new Promise((_, x) => { v.addEventListener('error', () => x(new Error('media ' + v.error?.message))); });
            const t = performance.now(); v.muted = true;
            await Promise.race([fail, (async () => {
                if (action === 'play') { const f = v.requestVideoFrameCallback && new Promise(r => v.requestVideoFrameCallback(r)); await v.play(); await f; }
                else { const s = new Promise(r => { v.onseeked = r; }); v.currentTime = v.duration * .9; await s; const from = v.currentTime; while (v.currentTime <= from) await new Promise(r => setTimeout(r, 5)); }
            })()]); return performance.now() - t;
        }, action);
        const url = `${at(app)}/remote/host.html?` + new URLSearchParams({ strategy, origin: at(provider), size: statSync(file).size, threshold: THRESHOLD });
        const t = performance.now(); await page.goto(url, { waitUntil: 'commit' });
        await ready('one'); out.firstPage = performance.now() - t; mark('firstPage');
        await loaded(); out.interactive = performance.now() - t; mark('interactive');
        const plays = async () => { if (!await frame.locator('video, audio').count()) return; out.step = 'play'; await media('play'); out.playback ??= performance.now() - t; if (out.playbackMiB === undefined) mark('playback'); out.step = 'seek'; out.seek = await media('seek'); mark('seek'); };
        await plays();
        out.step = 'navigate'; out.navigation = await go(real ? 'html/a-z-quiz.html' : 'two.html'); mark('navigation'); await plays();
        if (traverse) { out.step = 'traverse'; for (const p of Object.keys(dir.index).filter(p => /^(index|html\/[^/]+)\.html$/.test(p))) await go(p); out.allPages = performance.now() - t; }
        mark('total'); out.preflights = count.preflights; out.directoryRequests = count.directory; out.fallbacks = await page.evaluate(() => window.fallbacks);
        out.cpu = cpu() - cpu0; out.ok = true;
    } catch (e) { out.error = String(e.message).split('\n')[0].slice(0, 200); }
    clearInterval(timer); out.peakUse = peak;
    await browser.close(); await new Promise(r => setTimeout(r, 300));
    console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, round(v)]))));
}
for (const course of courses.split(',')) {
    file = `/fixtures/${course}.elpx`; fd = openSync(file, 'r'); dir = indexOf(fd, statSync(file).size);
    for (const profile of profiles.split(',')) for (let n = 1; n <= +pairs; n++) {
        const order = strategies.split(','); if (n % 2 === 0) order.reverse();
        for (const s of order) await run(course, profile, s, n);
    }
}
process.exit(0);

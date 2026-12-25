// One measured session in a fresh container and browser profile. Prints one JSON line.
// node run.mjs APPDIR COURSE.elpx [BROWSER] [SCENARIO]
// APPDIR has the standalone viewer (index.html) or a page that downloads the course (host.html).
// SCENARIO: basic (default), url (the viewer downloads the course), tabs, detached or replace.
import { createServer } from 'node:http';
import { createReadStream, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { createRequire } from 'node:module';
const { default: pw } = await import(createRequire('/tools/').resolve('playwright'));
const [app, fixture, browser = 'chromium', scenario = 'basic'] = process.argv.slice(2);
const out = { app: basename(app), fixture: basename(fixture, '.elpx'), browser, scenario, ok: false, step: 'start' };
const hosted = existsSync(join(app, 'host.html'));
const PROFILE = '/tmp/profile';
mkdirSync(PROFILE);

// The kernel's accounting of the container. anon + shmem cannot be dropped; file is the page cache.
// memory.stat counts shmem inside file as well, so the cache is file - shmem.
const read = f => readFileSync('/sys/fs/cgroup/' + f, 'utf8');
const memory = () => {
    const s = Object.fromEntries(read('memory.stat').trim().split('\n').map(l => l.split(' ')).map(([k, v]) => [k, +v]));
    return { anon: s.anon, shmem: s.shmem, cache: s.file - s.shmem, inUse: s.anon + s.shmem };
};
const cpu = () => +/usage_usec (\d+)/.exec(read('cpu.stat'))[1] / 1000;
const disk = () => [...read('io.stat').matchAll(/rbytes=(\d+) wbytes=(\d+)/g)].reduce((t, m) => [t[0] + +m[1], t[1] + +m[2]], [0, 0]);
const MB = v => v / 1048576;
const size = dir => { // files that disappear meanwhile are not an error
    let t = 0;
    try { for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isDirectory()) t += size(p); else try { t += lstatSync(p).blocks * 512; } catch {} } } catch {}
    return t;
};
const find = (dir, name) => { try { return readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).flatMap(e => e.name === name ? [join(dir, e.name)] : find(join(dir, e.name), name)); } catch { return []; } };
const blobs = () => find(PROFILE, 'blob_storage').reduce((t, d) => t + size(d), 0);
const pss = () => readdirSync('/proc').filter(p => /^\d+$/.test(p) && +p !== process.pid).reduce((t, p) => {
    try { return t + +/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${p}/smaps_rollup`, 'utf8'))[1] * 1024; } catch { return t; }
}, 0);
const peak = { anon: 0, shmem: 0, cache: 0, inUse: 0 };
let watching = false, blobPeak = 0;
setInterval(() => { if (watching) try { const m = memory(); for (const k in peak) peak[k] = Math.max(peak[k], m[k]); } catch {} }, 25);
setInterval(() => { if (watching) blobPeak = Math.max(blobPeak, size(PROFILE)); }, 500);

const types = { '.js': 'application/javascript', '.mjs': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = createServer((q, r) => {
    const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
    const p = path === '/pkg.elpx' ? fixture : join(app, path.replace(/\/$/, '/index.html'));
    if (!existsSync(p) || !statSync(p).isFile()) return r.writeHead(404).end();
    r.setHeader('content-type', types[extname(p)] || 'application/octet-stream');
    r.setHeader('content-length', statSync(p).size);
    createReadStream(p).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const step = name => { out.step = name; };
const timed = async (name, work) => { step(name); const t = performance.now(); await work(); out[name] = performance.now() - t; };
let ctx, page;

function helpers(p) {
    const frame = p.frameLocator('#contentFrame');
    const real = out.fixture === 'course57';
    return {
        frame,
        ready: id => real ? frame.locator('main, #main, article, .exe-content').first().waitFor() : frame.locator('#' + id).waitFor(),
        // Loaded and able to paint twice.
        interactive: () => frame.locator('body').evaluate(async () => {
            if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        }),
        async leave(id, selector) {
            await frame.locator('html').evaluate(e => { e.dataset.left = ''; });
            await frame.locator(selector).first().evaluate(a => a.click());
            await frame.locator('html:not([data-left]) body').waitFor();
            await this.ready(id);
        },
    };
}
const media = (frame, action, value) => frame.locator('video, audio').first().evaluate(async (v, [action, value]) => {
    const failed = new Promise((_, x) => { v.onerror = () => x(new Error('media ' + v.error?.message)); setTimeout(() => x(new Error('stalled')), 25000); });
    const moves = async from => { while (v.currentTime <= from) await new Promise(r => setTimeout(r, 5)); };
    v.muted = true;
    const work = action === 'play'
        ? async () => { const frame = v.requestVideoFrameCallback && new Promise(r => v.requestVideoFrameCallback(r)); await v.play(); await (frame ?? moves(0)); }
        : async () => { const seeked = new Promise(r => { v.onseeked = r; }); v.currentTime = v.duration * value; await seeked; await moves(v.currentTime); };
    await Promise.race([work(), failed]);
}, [action, value]);
const stored = () => page.waitForFunction(() => new Promise(r => { const q = indexedDB.open('exeviewer-content', 1); q.onsuccess = () => { const d = q.result; const g = d.transaction('files').objectStore('files').count(); g.onsuccess = () => { d.close(); r(g.result === 1); }; }; }));
const pick = file => page.locator('#fileInput').setInputFiles(file);
async function closeCourse() { await page.locator('#btnLoadNew').click(); await page.locator('#btnConfirmExit').click(); await page.locator('#dropZone').waitFor(); }
async function heap() { // JavaScript heap of the viewer page and of the frame, where Chromium gives it
    if (browser !== 'chromium') return;
    const get = async target => { const s = await ctx.newCDPSession(target); const h = await s.send('Runtime.getHeapUsage'); await s.detach(); return h; };
    try { const h = await get(page); out.heapPage = MB(h.usedSize); out.buffersPage = MB(h.backingStorageSize ?? 0); } catch {}
    try { const h = await get(page.frames().find(f => f.parentFrame())); out.heapFrame = MB(h.usedSize); } catch {}
}
const SAVED = '/fixtures/minimal.elpx';

try {
    ctx = await pw[browser].launchPersistentContext(PROFILE, {
        locale: 'en', viewport: { width: 1280, height: 800 },
        ...(browser === 'chromium' ? { ignoreDefaultArgs: ['--disable-dev-shm-usage'], args: ['--autoplay-policy=no-user-gesture-required'] } : {}),
    });
    out.version = ctx.browser()?.version() ?? '';
    const watch = p => p.on('crash', () => { out.crash = out.step; });
    ctx.on('page', watch);
    page = ctx.pages()[0] ?? await ctx.newPage(); watch(page);
    page.setDefaultTimeout(30000);
    await page.addInitScript(() => {
        window.__long = [];
        try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__long.push(e.duration))).observe({ entryTypes: ['longtask'] }); } catch {}
    });
    await page.goto(hosted ? base + 'none' : base).catch(() => {});
    if (!hosted) await page.locator('#dropZone').waitFor();
    await sleep(700);
    out.idleUse = MB(memory().inUse); const cpu0 = cpu(), disk0 = disk(); watching = true;
    const { frame, ready, interactive, ...h } = helpers(page); const leave = h.leave.bind({ ready });

    step('open');
    const t = performance.now();
    if (hosted) await page.goto(base + 'host.html');
    else if (scenario === 'url') await page.goto(`${base}?url=${encodeURIComponent(base + 'pkg.elpx')}`);
    else await pick(fixture);
    await ready('one'); out.firstPage = performance.now() - t;
    await interactive(); out.interactive = performance.now() - t;
    out.brokenImages = await frame.locator('body').evaluate(async b => {
        const all = [...b.querySelectorAll('img')];
        await Promise.all(all.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
        return all.filter(i => !i.naturalWidth).length;
    });
    if (await frame.locator('video, audio').count()) {
        await timed('play', () => media(frame, 'play')); out.toPlayback = performance.now() - t;
        await timed('seek50', () => media(frame, 'seek', .5));
        await timed('seek90', () => media(frame, 'seek', .9));
    } else await sleep(300);
    out.useOpen = MB(memory().inUse); out.pssOpen = MB(pss()); await heap();
    step('navigate');
    const nav = (n, id, s) => timed('nav' + n, () => leave(id, s));
    if (out.fixture === 'course57') {
        // The theme may hide the menu: click the link itself.
        for (const [i, name] of ['a-z-quiz', 'index', 'interactive-video'].entries()) await nav(i + 1, '', `#siteNav a[href$="${name}.html"]`);
    } else {
        await nav(1, 'two', '#to2'); await nav(2, 'one', '#to1'); await nav(3, 'two', '#to2');
    }
    await sleep(1500); out.useAfterNav = MB(memory().inUse);

    if (hosted) {
        step('close');
        out.longTasks = await page.evaluate(() => window.__long);
        await page.locator('#contentFrame').evaluate(f => f.remove()); await sleep(2000); out.useClosed = MB(memory().inUse);
    } else {
        step('saved'); await stored();
        out.indexedDB = MB((await page.evaluate(() => navigator.storage.estimate())).usage);
        out.blobFiles = MB(blobs());
        out.longTasks = await page.evaluate(() => window.__long);
        if (scenario === 'detached') {
            step('detached');
            await leave('one', '#to1'); // the new window opens the page on show
            const [tab] = await Promise.all([page.waitForEvent('popup'), page.locator('#btnNewWindow').click()]);
            const d = helpers(tab); await d.ready('one'); await media(d.frame, 'play'); await media(d.frame, 'seek', .9);
            out.useDetached = MB(memory().inUse);
        }
        if (scenario === 'tabs') {
            step('tabs');
            for (let i = 0; i < 2; i++) { const tab = await ctx.newPage(); await tab.goto(base); const d = helpers(tab); await d.frame.locator('#one, #two').first().waitFor(); }
            out.useTabs = MB(memory().inUse);
        }
        if (scenario === 'replace') {
            step('replace five times'); out.useRounds = [];
            for (let i = 0; i < 5; i++) {
                await closeCourse(); await pick(SAVED); await ready('one'); await stored(); await sleep(1500); out.useRounds.push(Math.round(MB(memory().inUse)));
                await closeCourse(); await pick(fixture); await ready('one'); await media(frame, 'play'); await stored();
            }
        }
        await timed('reopen', async () => { await page.reload(); await (out.fixture === 'course57' ? ready() : frame.locator('#one, #two').first().waitFor()); });
        step('close'); await closeCourse(); await sleep(2000); out.useClosed = MB(memory().inUse);
        await timed('replace', async () => { await pick(SAVED); await frame.locator('#one').waitFor(); });
    }
    out.cpu = cpu() - cpu0; const d = disk(); out.diskRead = MB(d[0] - disk0[0]); out.diskWrite = MB(d[1] - disk0[1]);
    out.ok = true; step('end');
} catch (e) { out.error = String(e.message).split('\n').slice(0, process.env.DEBUG ? 30 : 1).join(' | ').slice(0, process.env.DEBUG ? 3000 : 200); }
watching = false;
out.peakUse = MB(peak.inUse); out.peakAnon = MB(peak.anon); out.peakShmem = MB(peak.shmem); out.peakCache = MB(peak.cache); out.peakProfile = MB(blobPeak);
out.peakTotal = MB(+read('memory.peak'));
out.oom = +/oom_kill (\d+)/.exec(read('memory.events'))[1];
for (const k in out) if (typeof out[k] === 'number') out[k] = Math.round(out[k] * 10) / 10;
console.log(JSON.stringify(out));
await Promise.race([ctx?.close().catch(() => {}), sleep(3000)]);
process.exit(0);

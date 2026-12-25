// Does memory stay behind after many page changes or many courses? Chromium, with a forced garbage collection.
// node retention.mjs APPDIR: prints one JSON line for each scenario, in MiB of anonymous and shared memory.
import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { createRequire } from 'node:module';
const { default: pw } = await import(createRequire('/tools/').resolve('playwright'));
const app = process.argv[2], types = { '.js': 'application/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = createServer((q, r) => {
    const p = join(app, new URL(q.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
    if (!existsSync(p)) return r.writeHead(404).end();
    r.setHeader('content-type', types[extname(p)] ?? 'application/octet-stream'); createReadStream(p).pipe(r);
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const inUse = () => { const s = readFileSync('/sys/fs/cgroup/memory.stat', 'utf8'); return Math.round((+/^anon (\d+)/m.exec(s)[1] + +/^shmem (\d+)/m.exec(s)[1]) / 1048576); };
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const scenario of ['pages', 'courses']) {
    const browser = await pw.chromium.launch({ ignoreDefaultArgs: ['--disable-dev-shm-usage'] }), context = await browser.newContext({ locale: 'en' });
    const page = await context.newPage(), frame = page.frameLocator('#contentFrame'), before = [], after = [];
    const settle = async () => { // before and after collecting the garbage of the page and of the frame
        await wait(1500); before.push(inUse());
        for (const target of [page, page.frames().find(f => f.parentFrame())]) try { const s = await context.newCDPSession(target); await s.send('HeapProfiler.collectGarbage'); await s.detach(); } catch {}
        await wait(4000); after.push(inUse());
    };
    const open = async (file, ready) => {
        await page.locator('#fileInput').setInputFiles(`/fixtures/${file}.elpx`); await frame.locator(ready).first().waitFor();
    };
    await page.goto(`http://127.0.0.1:${server.address().port}/`); await page.locator('#dropZone').waitFor();
    if (scenario === 'pages') {
        await open('course57', 'main, article'); await settle();
        const links = await frame.locator('#siteNav a').count();
        for (let i = 1; i <= 120; i++) {
            await frame.locator('html').evaluate(e => { e.dataset.left = ''; });
            await frame.locator('#siteNav a').nth(i % links).evaluate(a => a.click());
            await frame.locator('html:not([data-left]) body').waitFor(); await frame.locator('main, article').first().waitFor();
            if (i % 30 === 0) await settle();
        }
    } else for (let i = 0; i <= 40; i++) {
        if (i) { await page.locator('#btnLoadNew').click(); await wait(500); await page.locator('#btnConfirmExit').click(); await page.locator('#exitModal').waitFor({ state: 'hidden' }); await page.locator('#dropZone').waitFor(); await wait(500); }
        await open(i % 2 ? 'video50' : 'minimal', '#one'); if (i % 8 === 0) await settle();
    }
    console.log(JSON.stringify({ app: basename(app), scenario, before, after })); await browser.close();
}
process.exit(0);

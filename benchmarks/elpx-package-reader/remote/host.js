// EXPERIMENTAL host page. The files come from another origin that asks for a token, as a provider does.
import '/reader/exe-external-media-host.min.js';
import { PREVIEW_SANDBOX, readPackage, renderPackage } from '/reader/package-reader.min.js';
import { mediaOf, openRemote } from '/remote/remote-archive.mjs';

const { strategy, origin, size, threshold } = Object.fromEntries(new URLSearchParams(location.search));
const frame = document.getElementById('contentFrame');
const get = (path, range, signal) => fetch(origin + path, { headers: { authorization: 'Bearer t', ...(range && { range }) }, signal });
const whole = async () => (await get('/pkg.elpx')).blob();

// One request for each file, as a virtual file system would do. The index is given, so its cost here is one
// request of the directory's size; the real one would read it with the shared reader.
async function openNaive() {
    const index = await (await get('/index.json')).json();
    const entries = new Map();
    const get1 = async path => {
        const { start, size, method } = index[path];
        if (!size) return new Uint8Array();
        const part = (await get('/pkg.elpx', `bytes=${start}-${start + size - 1}`)).body;
        return new Uint8Array(await new Response(method ? part.pipeThrough(new DecompressionStream('deflate-raw')) : part).arrayBuffer());
    };
    const media = /\.(mp4|webm|mp3|wav|ogg)$/i;
    const types = { mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg' };
    async function load(page) { // what the page names, and what those files name
        let wanted = [page];
        while (wanted.length) {
            const texts = await Promise.all(wanted.map(async path => {
                if (!entries.has(path)) {
                    const bytes = await get1(path);
                    entries.set(path, media.test(path) ? new Blob([bytes], { type: types[path.split('.').pop()] }) : bytes);
                }
                return path === page || /\.(css|js)$/.test(path) ? new TextDecoder().decode(entries.get(path)) : '';
            }));
            const text = texts.join('\n');
            wanted = Object.keys(index).filter(path => !entries.has(path) && !/\.(html?|xml)$/.test(path) && text.includes(path.split('/').pop()));
        }
    }
    // The reader checks links against the package, so it needs the names of the other pages.
    const pages = Object.keys(index).filter(path => /\.html?$/.test(path));
    return { entries, load, pages };
}

const child = await (await fetch('/reader/exe-external-media-child.min.js')).text();
let course, dispose, page;
window.fallbacks = 0;
async function show(position) {
    page = position.path;
    if (strategy === 'naive') await course.load(page);
    else if (course.remote) await course.load(mediaOf(course.entries, page));
    const entries = course.pages ? new Map([...course.pages.map(p => [p, new Uint8Array([32])]), ...course.entries]) : course.entries;
    dispose?.();
    dispose = renderPackage(frame, { entries, indexEntry: 'index.html', filename: 'course.elpx' }, {
        root: '', child, initial: position, onNavigate: next => { show(next); },
    });
}
window.go = path => show({ path });
if (strategy === 'server') {
    // The host publishes each file under an address that only opens this course, and the browser asks for ranges.
    frame.setAttribute('sandbox', PREVIEW_SANDBOX);
    window.go = path => { frame.src = `${origin}/files/${path}`; };
    window.go('index.html');
} else {
    frame.setAttribute('sandbox', PREVIEW_SANDBOX);
    window.exeExternalMediaHost.attach(frame, { inline: true, policy: { strict: true } });
    const remote = strategy === 'range' || (strategy === 'adaptive' && +size >= +threshold);
    if (strategy === 'naive') course = await openNaive();
    else if (remote) {
        course = await openRemote({
            size: +size, fetch: (range, signal) => get('/pkg.elpx', range, signal),
            revision: async () => (await (await get('/meta.json')).json()).revision,
        }, readPackage, whole);
        if (!course.remote) window.fallbacks++;
    } else course = await readPackage(await whole());
    await show({ path: 'index.html' });
}

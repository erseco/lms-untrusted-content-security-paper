// Differential test of two builds of eXeLearning's PackageReader, with zip.js as an independent reference.
// node difftest.mjs --old <PackageReader.js> --new <PackageReader.js> [--corpus <dir>] [--seed n] [--valid n] [--damaged n]
// Exit code 1: a valid archive, a limit, the corpus or a crafted case gave something not expected, a reader
// threw something other than ZipReadError, or both readers accepted an archive and gave different content.
import { createHash } from 'node:crypto';
import { globSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { crc32, deflateRawSync } from 'node:zlib';
import { configure, Uint8ArrayReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js';
import { build } from 'esbuild';

const { values: args } = parseArgs({ options: {
    old: { type: 'string' }, new: { type: 'string' }, corpus: { type: 'string' },
    seed: { type: 'string', default: '20261225' }, valid: { type: 'string', default: '1500' },
    damaged: { type: 'string', default: '6000' }, verbose: { type: 'boolean', default: false },
} });
if (!args.old || !args.new) throw new Error('Usage: node difftest.mjs --old <file> --new <file> [--corpus <dir>] [--seed n]');
configure({ useWebWorkers: false });

/** The reader sources mix .js, .ts and a bare fflate import: bundle each one with its own dependencies. */
async function load(path) {
    const { outputFiles } = await build({ entryPoints: [resolve(path)], bundle: true, format: 'esm', write: false, logLevel: 'error' });
    return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
}
const [oldReader, newReader] = [await load(args.old), await load(args.new)];

// ---- Seeded random numbers (mulberry32). Each case has its own stream, so one can be repeated alone.
function random(seed) {
    let a = seed >>> 0;
    const next = () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
    };
    const int = n => Math.floor(next() * n);
    return { int, chance: p => next() < p, pick: list => list[int(list.length)], bytes: n => Uint8Array.from({ length: n }, () => int(256)) };
}

// ---- ZIP writer in which every header field can be overridden.
const U32 = 0xffffffff;
const utf8 = text => new TextEncoder().encode(text);
const join8 = parts => new Uint8Array(Buffer.concat(parts));
function record(...fields) { // [bytes, value] pairs, little endian
    return join8(fields.map(([size, value]) => {
        const out = Buffer.alloc(size);
        for (let i = 0, v = BigInt(value); i < size; i++, v >>= 8n) out[i] = Number(v & 255n);
        return out;
    }));
}
const extraField = (id, data) => join8([record([2, id], [2, data.length]), data]);

/**
 * entry: { name (string or bytes), data, method, utf8, descriptor, zip64: ['originalSize', 'size', 'offset'],
 * extraBefore, extraAfter, localExtra, comment, gap, raw, central: {field overrides}, local: {field overrides} }
 */
function zip({ entries, comment = new Uint8Array(), trailing = new Uint8Array(), zip64 = false, order, prefix = new Uint8Array(),
    shift = 0, end = {}, beforeEnd = new Uint8Array(), directoryFirst = false }) {
    const parts = [];
    let length = 0;
    const add = bytes => { parts.push(bytes); length += bytes.length; };
    const marks = { local: [], central: [] };
    add(prefix);
    const done = [];
    const directorySize = () => entries.reduce((sum, e) => sum + 46 + (typeof e.name === 'string' ? utf8(e.name) : e.name).length, 0);
    let start = length;
    if (directoryFirst) { // Only for plain entries. The first four bytes still have to be a local header.
        add(record([4, 0x04034b50], [26, 0]));
        start = length;
        length += directorySize();
    }
    for (const e of entries) {
        const name = typeof e.name === 'string' ? utf8(e.name) : e.name;
        const data = e.data ?? new Uint8Array();
        const raw = e.raw ?? (e.method ? new Uint8Array(deflateRawSync(data)) : data);
        const flags = (e.utf8 === false ? 0 : 0x800) | (e.descriptor ? 8 : 0);
        const base = { flags, method: e.method ?? 0, crc: crc32(data), size: raw.length, originalSize: data.length, signature: 0x04034b50 };
        const local = { ...base, ...(e.descriptor && { crc: 0, size: 0, originalSize: 0 }), ...e.local };
        if (e.gap) add(e.gap);
        const offset = e.at === undefined ? length : done[e.at].offset; // `at` shares the local header of another entry
        const localName = e.local?.name ?? name;
        if (e.at === undefined) {
            marks.local.push(length);
            const extra = e.localExtra ?? new Uint8Array();
            add(record([4, local.signature], [2, 20], [2, local.flags], [2, local.method], [4, 0x5a210000], [4, local.crc],
                [4, local.size], [4, local.originalSize], [2, localName.length], [2, extra.length]));
            add(localName); add(extra); add(raw);
            if (e.descriptor) add(record(...(e.descriptor === 'signed' ? [[4, 0x08074b50]] : []), [4, crc32(data)], [4, raw.length], [4, data.length]));
        }
        done.push({ ...base, name, offset: offset + shift, signature: 0x02014b50, ...e.central, e });
    }
    const directory = [];
    let position = directoryFirst ? start : length;
    if (!directoryFirst) start = length;
    for (const i of order ?? done.keys()) {
        const { e, name, ...f } = done[i];
        const large = e.zip64 ?? [];
        const extra = join8([
            e.extraBefore ?? new Uint8Array(),
            large.length ? extraField(1, record(...['originalSize', 'size', 'offset'].filter(k => large.includes(k)).map(k => [8, f[k]]))) : new Uint8Array(),
            e.extraAfter ?? new Uint8Array(),
        ]);
        const field = k => large.includes(k) ? U32 : f[k];
        const entryComment = e.comment ?? new Uint8Array();
        marks.central.push(position);
        const bytes = join8([record([4, f.signature], [2, 45], [2, 45], [2, f.flags], [2, f.method], [4, 0x5a210000], [4, f.crc],
            [4, field('size')], [4, field('originalSize')], [2, name.length], [2, extra.length], [2, entryComment.length],
            [2, 0], [2, 0], [4, 0], [4, field('offset')]), name, extra, entryComment]);
        directory.push(bytes);
        position += bytes.length;
    }
    const all = join8(directory);
    if (directoryFirst) parts.splice(2, 0, all);
    else add(all);
    const n = done.length;
    if (zip64) {
        marks.zip64 = length;
        add(record([4, 0x06064b50], [8, 44], [2, 45], [2, 45], [4, 0], [4, 0], [8, n], [8, n], [8, all.length], [8, start + shift]));
        add(record([4, 0x07064b50], [4, 0], [8, marks.zip64 + shift], [4, 1]));
    }
    add(beforeEnd);
    marks.end = length;
    add(record([4, 0x06054b50], [2, 0], [2, 0], [2, end.count ?? (zip64 ? 0xffff : n)], [2, end.count ?? (zip64 ? 0xffff : n)],
        [4, zip64 ? U32 : all.length], [4, end.start ?? (zip64 ? U32 : start + shift)], [2, end.comment ?? comment.length]));
    add(comment); add(trailing);
    return { bytes: join8(parts), marks };
}

// ---- Reading and comparing.
const hash = bytes => createHash('sha1').update(bytes).digest('hex').slice(0, 12);
async function outcome(reader, input, limits) {
    try {
        const { entries, totalUncompressedBytes } = await reader.readPackage(input, limits ?? reader.DEFAULT_LIMITS);
        const list = await Promise.all(Array.from(entries, async ([name, value]) => {
            const kind = value instanceof Blob ? 'Blob ' + value.type : value?.constructor?.name;
            const bytes = value instanceof Blob ? await value.bytes() : value;
            return JSON.stringify([name, kind, bytes.length, hash(bytes)]);
        }));
        return 'OK ' + totalUncompressedBytes + ' ' + list.join(' ');
    } catch (error) {
        return error instanceof reader.ZipReadError ? error.code + ' ' + error.key : 'UNTYPED ' + error;
    }
}
/** [old reader, new from an ArrayBuffer, new from a Blob, new from a File], all at the same time. */
function read(bytes, limits) {
    return Promise.all([
        outcome(oldReader, bytes.slice().buffer, limits), outcome(newReader, bytes.slice().buffer, limits),
        outcome(newReader, new Blob([bytes]), limits), outcome(newReader, new File([bytes], 'course.elpx'), limits),
    ]);
}
/** Names as the readers give them. zip.js guesses the charset of an unmarked name, and the readers take Latin-1. */
async function reference(bytes, strictness = 'balanced') {
    try {
        const reader = new ZipReader(new Uint8ArrayReader(bytes), { filenameValidation: 'tolerant', strictness });
        const files = (await reader.getEntries()).filter(entry => !entry.directory);
        const list = [];
        for (const entry of files) {
            const name = entry.bitFlag.languageEncodingFlag ? entry.filename : Buffer.from(entry.rawFilename).toString('latin1');
            const data = await entry.getData(new Uint8ArrayWriter(), { checkCrc32: true });
            list.push([oldReader.normalizeEntryPath(name), data.length, hash(data)].join(' '));
        }
        return 'OK ' + list.join('|');
    } catch (error) {
        return 'ERROR ' + (error.message ?? error);
    }
}
const asReference = result => 'OK ' + (result.match(/\[".*?"\](?= |$)|\["(?:[^"\\]|\\.)*","[^"]*",\d+,"\w+"\]/g) ?? [])
    .map(text => JSON.parse(text)).map(([name, , size, sum]) => [name, size, sum].join(' ')).join('|');

const failures = [];
const fail = (what, detail) => failures.push(what + '\n    ' + detail);
const brief = text => text.length > 160 ? text.slice(0, 157) + '...' : text;

// ---- 1. Valid archives. The generator knows the content, so it says what each reader must give.
const MEDIA = { mp4: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav' };
const features = {};
const uses = (name, on) => { if (on) features[name] = (features[name] ?? 0) + 1; return on; };
function validSpec(r) {
    const taken = new Set();
    const entries = [];
    const expected = [];
    for (let i = 0, n = 1 + r.int(12); i < n; i++) {
        const extension = r.pick(['html', 'css', 'png', 'svg', 'txt', 'xml', ...Object.keys(MEDIA)]);
        const folder = r.pick(['', '', 'html/', 'content/resources/', 'content\\resources\\', './', 'a//b/', 'x/../y/', 'año/', '日本/', '😀/']);
        const isUtf8 = r.chance(0.7);
        const text = folder + r.pick(['f', 'ñandú', "it's a ", 'ü%20#?', 'ЖЯ']) + i + '.' + (r.chance(0.1) ? extension.toUpperCase() : extension);
        const name = utf8(text);
        // Not marked as UTF-8: the readers take each byte as one Latin-1 character.
        const path = newReader.normalizeEntryPath(isUtf8 ? text : Buffer.from(name).toString('latin1'));
        if (r.chance(0.12)) {
            uses('directory entry', true);
            entries.push({ name: 'folder' + i + '/' });
        }
        if (taken.has(path)) continue;
        taken.add(path);
        const size = r.pick([0, 1, 5, r.int(300), r.int(6000)]);
        const data = r.chance(0.5) ? r.bytes(size) : new Uint8Array(size).fill(65 + r.int(26));
        const method = r.pick([0, 8]);
        // Both readers take the extension from before a # or ?, as if the name were an address.
        const media = text.includes('#') ? undefined : MEDIA[extension];
        const zip64 = r.chance(0.1) ? ['originalSize', 'size', 'offset'] : ['originalSize', 'size', 'offset'].filter(() => r.chance(0.12));
        entries.push({
            name, data, method, utf8: isUtf8, zip64,
            descriptor: r.pick([false, false, 'signed', 'unsigned']),
            extraBefore: r.chance(0.2) ? extraField(0x5455, r.bytes(r.int(9))) : undefined,
            extraAfter: r.chance(0.2) ? extraField(0x7875, r.bytes(r.int(12))) : undefined,
            localExtra: r.chance(0.3) ? extraField(0x5455, r.bytes(r.int(40))) : undefined,
            comment: r.chance(0.15) ? r.bytes(r.int(30)) : undefined,
            gap: i && r.chance(0.1) ? r.bytes(r.int(50)) : undefined,
        });
        const e = entries.at(-1);
        uses('empty file', !size); uses(method ? 'deflate' : 'store', true); uses('data descriptor', e.descriptor);
        uses('zip64 entry, all fields', zip64.length === 3); uses('zip64 entry, some fields', zip64.length % 3);
        uses('name without UTF-8 flag', !isUtf8); uses('stored media', !method && media);
        uses('name normalized', path !== text && isUtf8); uses('extra fields', e.extraBefore || e.extraAfter); uses('gap', e.gap);
        expected.push({ i: entries.length - 1, path, data, type: media });
    }
    const spec = { entries, zip64: uses('zip64 end record', r.chance(0.15)) };
    if (uses('directory in another order', r.chance(0.25))) {
        spec.order = entries.map((_, i) => i);
        for (let i = spec.order.length; i-- > 1;) {
            const j = r.int(i + 1);
            [spec.order[i], spec.order[j]] = [spec.order[j], spec.order[i]];
        }
        expected.sort((a, b) => spec.order.indexOf(a.i) - spec.order.indexOf(b.i));
    }
    if (uses('archive comment', r.chance(0.3))) {
        spec.comment = r.bytes(r.int(r.chance(0.1) ? 60000 : 200));
        // Too close to the end to be a record. zip.js and the readers go on to the real one.
        if (uses('signature in the comment', r.chance(0.3))) spec.comment = join8([spec.comment, utf8('PK\x05\x06PK\x01\x02PK\x03\x04')]);
        if (uses('directory signatures in the comment', r.chance(0.3))) spec.comment = join8([utf8('PK\x01\x02PK\x03\x04PK\x06\x07'), spec.comment]);
    } else if (uses('trailing data', r.chance(0.1))) spec.trailing = r.bytes(r.int(1000)).fill(0);
    return { spec, expected };
}
const base = Number(args.seed);
const counts = { valid: 0, limits: 0, crafted: 0, damaged: 0, corpus: 0 };
const cases = [];
async function pool(n, run) { // Several at a time: it is faster, and it is also the test of concurrent reads.
    let next = 0;
    await Promise.all(Array.from({ length: 16 }, async () => { while (next < n) await run(next++); }));
}
const began = performance.now();
let referenceDiffers = 0;
await pool(Number(args.valid), async index => {
    const { spec, expected } = validSpec(random(base * 7919 + index));
    const { bytes, marks } = zip(spec);
    cases[index] = { bytes, marks };
    const total = expected.reduce((sum, { data }) => sum + data.length, 0);
    const wanted = 'OK ' + total + ' ' + expected.map(({ path, data, type }) =>
        JSON.stringify([path, type ? 'Blob ' + type : 'Uint8Array', data.length, hash(data)])).join(' ');
    counts.valid++;
    (await read(bytes)).forEach((result, i) => {
        if (result !== wanted) fail(`valid #${index}, ${['old', 'new ArrayBuffer', 'new Blob', 'new File'][i]}`, brief(result) + '\n    expected ' + brief(wanted));
    });
    const wantedReference = 'OK ' + expected.map(({ path, data }) => [path, data.length, hash(data)].join(' ')).join('|');
    const other = await reference(bytes);
    if (other !== wantedReference) {
        referenceDiffers++;
        fail(`valid #${index}, zip.js`, brief(other) + '\n    expected ' + brief(wantedReference));
    }
    const exact = { maxEntries: expected.length, maxUncompressedBytes: total, maxCompressedBytes: bytes.length };
    for (const [key, code] of [[null, 'OK'], ['maxEntries', 'TOO_MANY_ENTRIES'], ['maxUncompressedBytes', 'PACKAGE_TOO_LARGE error.decompressedTooLarge'],
        ['maxCompressedBytes', 'PACKAGE_TOO_LARGE error.packageTooLarge']]) {
        if (key && !exact[key]) continue;
        counts.limits++;
        const results = await read(bytes, key ? { ...exact, [key]: exact[key] - 1 } : exact);
        if (!results.every(result => result.startsWith(code))) fail(`limit ${key} #${index}`, results.map(brief).join('\n    '));
    }
});

// ---- 2. Crafted archives. Expected: [old, new ArrayBuffer, new Blob, new File], or one text for the four.
const text = 'text '.repeat(20);
const html = (name = 'index.html', more) => ({ name, data: utf8(text), ...more });
const clip = (name = 'clip.mp4', more) => ({ name, data: utf8('movie '.repeat(20)), ...more });
const inner = zip({ entries: [html('inner.html')] }).bytes;
const crafted = {
    'local name differs from the directory': [zip({ entries: [html('index.html', { local: { name: utf8('other-name.html') } })] }), 'OK'],
    'local method differs from the directory': [zip({ entries: [html('index.html', { local: { method: 8 } })] }), 'OK'],
    'local header without its signature': [zip({ entries: [html(), clip('b.mp4', { local: { signature: 0 } })] }), 'OK'],
    'wrong CRC': [zip({ entries: [html('index.html', { central: { crc: 1 }, local: { crc: 1 } })] }), 'OK'],
    'encrypted flag, stored': [zip({ entries: [html('index.html', { central: { flags: 1 }, local: { flags: 1 } })] }), 'OK'],
    'encrypted flag, deflated noise': [zip({ entries: [html('index.html', { method: 8, raw: new Uint8Array(40).fill(255), central: { flags: 1 } })] }), 'CORRUPT'],
    'deflate gives more than declared': [zip({ entries: [html('index.html', { method: 8, central: { originalSize: 10 } })] }), 'OK'],
    'deflate gives less than declared': [zip({ entries: [html('index.html', { method: 8, central: { originalSize: 200 } })] }), ['OK 100', 'OK 200', 'OK 200', 'OK 200']],
    'stored with another original size': [zip({ entries: [html('index.html', { central: { originalSize: 3 } })] }), 'OK 100'],
    'deflate of no bytes': [zip({ entries: [html('index.html', { method: 8, data: new Uint8Array(), raw: new Uint8Array() })] }), 'OK 0'],
    'declares 2 GB in few bytes': [zip({ entries: [html('index.html', { method: 8, central: { originalSize: 2 ** 31 } })] }), ['CORRUPT', 'PACKAGE_TOO_LARGE', 'PACKAGE_TOO_LARGE', 'PACKAGE_TOO_LARGE']],
    'damaged entry, then an unsafe one': [zip({ entries: [html('index.html', { method: 8, raw: new Uint8Array(40).fill(255) }), html('../x')] }), ['CORRUPT', 'UNSAFE_ENTRY', 'UNSAFE_ENTRY', 'UNSAFE_ENTRY']],
    'unknown method, then an unsafe one': [zip({ entries: [html('index.html', { central: { method: 12 } }), html('../x')] }), 'CORRUPT'],
    'unsafe name with an unknown method': [zip({ entries: [html('../x', { central: { method: 12 } })] }), 'UNSAFE_ENTRY'],
    'entry longer than the archive, then an unsafe one': [zip({ entries: [html('index.html', { central: { size: 60000 } }), html('../x')] }), ['CORRUPT', 'UNSAFE_ENTRY', 'UNSAFE_ENTRY', 'UNSAFE_ENTRY']],
    'directory entry outside the archive': [zip({ entries: [html(), { name: 'folder/', central: { offset: 9999999, size: 5 } }] }), ['CORRUPT', 'OK', 'OK', 'OK']],
    'two text entries on one local header': [zip({ entries: [html(), html('copy.html', { at: 0 })] }), 'OK'],
    'two stored videos on one local header': [zip({ entries: [clip(), clip('copy.mp4', { at: 0 })] }), 'OK'],
    'a text and a stored video on one local header': [zip({ entries: [html('a.txt'), clip('copy.mp4', { at: 0, data: utf8(text) })] }), ['OK', 'OK', 'CORRUPT', 'CORRUPT']],
    'stored entry that runs over the next, a text': [zip({ entries: [html('a.txt', { central: { size: 180 } }), html('b.txt')] }), 'OK'],
    'stored entry that runs over the next, a video': [zip({ entries: [html('a.txt', { central: { size: 180 } }), clip()] }), ['OK', 'OK', 'CORRUPT', 'CORRUPT']],
    'stored text that runs over the directory': [zip({ entries: [html('a.txt', { central: { size: 120 } })] }), ['OK', 'OK', 'CORRUPT', 'CORRUPT']],
    'stored video that runs over the directory': [zip({ entries: [clip('a.mp4', { central: { size: 140 } })] }), ['OK', 'OK', 'CORRUPT', 'CORRUPT']],
    'directory before the entries': [zip({ entries: [html(), clip()], directoryFirst: true }), ['OK', 'CORRUPT', 'CORRUPT', 'CORRUPT']],
    'more entries declared than there are': [zip({ entries: [html()], end: { count: 2 } }), 'CORRUPT'],
    'more entries declared, long comment': [zip({ entries: [html()], end: { count: 2 }, comment: new Uint8Array(500) }), ['UNSAFE_ENTRY', 'CORRUPT', 'CORRUPT', 'CORRUPT']],
    '65535 entries declared': [zip({ entries: [html()], end: { count: 65535 } }), 'CORRUPT'],
    'fewer entries declared than there are': [zip({ entries: [html(), html('b.html')], end: { count: 1 } }), 'OK 100'],
    'last directory entry longer than the directory': [(() => {
        const archive = zip({ entries: [html()] });
        new DataView(archive.bytes.buffer).setUint16(archive.marks.central[0] + 32, 60000, true);
        return archive;
    })(), 'CORRUPT'],
    'last name longer than the directory': [(() => {
        const archive = zip({ entries: [html()] });
        new DataView(archive.bytes.buffer).setUint16(archive.marks.central[0] + 28, 12, true);
        return archive;
    })(), ['OK', 'CORRUPT', 'CORRUPT', 'CORRUPT']],
    'no entries declared': [zip({ entries: [html()], end: { count: 0 } }), 'OK 0'],
    'directory entry without its signature': [zip({ entries: [html('index.html', { central: { signature: 0 } })] }), 'OK'],
    'directory position outside the archive': [zip({ entries: [html()], end: { start: 99999 } }), 'CORRUPT'],
    'directory position in a local header': [zip({ entries: [html()], end: { start: 0 } }), 'CORRUPT'],
    'ZIP64 size without its extra field': [zip({ entries: [html('index.html', { central: { size: U32 } })] }), ['CORRUPT', 'PACKAGE_TOO_LARGE', 'PACKAGE_TOO_LARGE', 'PACKAGE_TOO_LARGE']],
    'ZIP64 end record and the longest comment': [zip({ entries: [html()], zip64: true, comment: new Uint8Array(65535) }), 'OK'],
    'ZIP64 end record and a comment of 65515': [zip({ entries: [html()], zip64: true, comment: new Uint8Array(65515) }), 'OK'],
    'ZIP64 locator that points nowhere': [zip({ entries: [html()], beforeEnd: record([4, 0x07064b50], [4, 0], [8, 2 ** 40], [4, 1]) }), ['OK', 'CORRUPT', 'CORRUPT', 'CORRUPT']],
    'comment with a whole empty end record': [zip({ entries: [html()], comment: join8([record([4, 0x06054b50], [18, 0]), utf8('x')]) }), 'OK 0'],
    'comment with an end signature': [zip({ entries: [html()], comment: utf8('PK\x05\x06' + 'x'.repeat(40)) }), 'CORRUPT'],
    'longest comment': [zip({ entries: [html(), clip()], comment: new Uint8Array(65535) }), 'OK'],
    'data after the archive, 65535 bytes': [zip({ entries: [html()], trailing: new Uint8Array(65535) }), 'OK'],
    'data after the archive, 65536 bytes': [zip({ entries: [html()], trailing: new Uint8Array(65536) }), 'OK'],
    'data after the archive, 65538 bytes': [zip({ entries: [html()], trailing: new Uint8Array(65538) }), ['CORRUPT', 'OK', 'OK', 'OK']],
    'data before the archive, positions corrected': [zip({ entries: [html(), clip()], prefix: inner }), 'OK'],
    'data before the archive, positions not corrected': [zip({ entries: [html(), clip()], prefix: inner, shift: -inner.length }), null],
    'data before the archive, no local header first': [zip({ entries: [html()], prefix: utf8('#!/bin/sh\n') }), 'NOT_A_ZIP'],
    'archive without entries': [zip({ entries: [] }), 'NOT_A_ZIP'],
    'repeated name': [zip({ entries: [html(), html()] }), 'UNSAFE_ENTRY'],
    'names equal once normalized': [zip({ entries: [html('a/b.html'), html('.\\a//b.html')] }), 'UNSAFE_ENTRY'],
    'names equal but for their case or Unicode form': [zip({ entries: [html('A.html'), html('a.html'), html('ñ.html'), html('n\u0303.html')] }), 'OK'],
    'name that is not valid UTF-8': [zip({ entries: [html(new Uint8Array([0xff, 0x2e, 0x68]))] }), 'OK'],
    'name with a byte order mark': [zip({ entries: [html('\ufeffa.html')] }), 'OK'],
    'names as object keys': [zip({ entries: [html('10'), html('2'), html('constructor'), html('toString')] }), 'OK'],
    '__proto__': [zip({ entries: [html('__proto__')] }), 'UNSAFE_ENTRY'],
    'NUL in the name': [zip({ entries: [html('a\0.html')] }), 'UNSAFE_ENTRY'],
    'Unicode path extra field': [zip({ entries: [html('a.html', { extraBefore: extraField(0x7075, join8([record([1, 1], [4, crc32(utf8('a.html'))]), utf8('ñ.html')])) })] }), 'OK'],
    'cut in the end record': [{ bytes: zip({ entries: [html()] }).bytes.slice(0, -1) }, 'CORRUPT'],
    'only a signature': [{ bytes: utf8('PK\x03\x04') }, 'CORRUPT'],
    'no bytes': [{ bytes: new Uint8Array() }, 'NOT_A_ZIP'],
};
console.log('Crafted archives in which the readers, or their inputs, differ (old | new ArrayBuffer | Blob | File | zip.js):');
for (const [name, [{ bytes }, expected]] of Object.entries(crafted)) {
    counts.crafted++;
    const results = await read(bytes);
    const other = await reference(bytes);
    const wanted = Array.isArray(expected) ? expected : Array(4).fill(expected);
    if (expected && !results.every((result, i) => result.startsWith(wanted[i]))) fail('crafted: ' + name, results.map(brief).join('\n    '));
    const short = results.map(result => result.split(' ').slice(0, result.startsWith('OK') ? 2 : 1).join(' '));
    if (args.verbose || new Set(results).size > 1) console.log(`  ${name}: ${short.join(' | ')} | ${brief(other).slice(0, 70)}`);
}

// ---- 3. Valid archives with random damage. Differences are grouped, and the first case of each is named.
const groups = new Map();
const FIELDS = { local: [[0, 4], [6, 2], [8, 2], [18, 4], [22, 4], [26, 2], [28, 2]],
    central: [[0, 4], [8, 2], [10, 2], [20, 4], [24, 4], [28, 2], [30, 2], [32, 2], [42, 4]], end: [[0, 4], [8, 2], [10, 2], [12, 4], [16, 4], [20, 2]],
    zip64: [[0, 4], [24, 8], [32, 8], [48, 8], [56, 4], [64, 8]] };
function damage(r, { bytes, marks }) {
    if (r.chance(0.08)) return { bytes: bytes.slice(0, r.int(bytes.length)), what: 'cut' };
    const out = Buffer.from(bytes);
    if (r.chance(0.2)) {
        for (let i = 1 + r.int(4); i--;) out[4 + r.int(out.length - 4)] ^= 1 << r.int(8);
        return { bytes: new Uint8Array(out), what: 'bits' };
    }
    const where = r.pick(['local', 'central', 'central', 'end', ...(marks.zip64 ? ['zip64'] : [])]);
    const at = Array.isArray(marks[where]) ? r.pick(marks[where]) : marks[where];
    const [field, size] = r.pick(FIELDS[where]);
    const position = at + field;
    const width = Math.min(size, 4);
    const now = out.readUIntLE(position, width);
    const max = 2 ** (8 * width) - 1;
    const value = r.pick([0, 1, max, max - 1, now + 1, now - 1, now + r.int(100), now - r.int(100), r.int(max), r.int(bytes.length), now ^ (1 << r.int(16))]);
    const written = Math.min(max, Math.max(0, value));
    out.writeUIntLE(written, position, width);
    if (position < 4) out.writeUInt32LE(0x04034b50, 0); // Otherwise it is only NOT_A_ZIP.
    return { bytes: new Uint8Array(out), what: `${where}+${field}=${written}` };
}
await pool(cases.length ? Number(args.damaged) : 0, async index => {
    const r = random(base * 104729 + index);
    const from = r.int(cases.length);
    const { bytes, what } = damage(r, cases[from]);
    counts.damaged++;
    // Low limits: a damaged size must not make the test itself take hundreds of megabytes.
    const results = await read(bytes, { maxEntries: 5000, maxUncompressedBytes: 2e6, maxCompressedBytes: 2e6 });
    const [old, ...news] = results;
    let otherResult;
    const other = () => otherResult ??= reference(bytes);
    if (results.some(result => result.startsWith('UNTYPED'))) fail(`damaged #${index} (${what}), untyped error`, results.map(brief).join('\n    '));
    const content = result => result.replace(/^OK \d+/, 'OK');
    // A name longer than the directory takes bytes of the next record in one reader and is cut in the other.
    const files = result => result.replace(/\["(?:[^"\\]|\\.)*","[^"]*",/g, '[').replace(/^OK \d+/, 'OK');
    if (old.startsWith('OK')) for (const result of news) {
        // Only if zip.js finds nothing wrong in strict mode. Otherwise, say a name longer than the directory, both
        // answers are arbitrary, and the table below still counts them.
        if (result.startsWith('OK') && files(result) !== files(old) && (await reference(bytes, 'strict')).startsWith('OK')) fail(`damaged #${index} (${what}), different content`, results.map(brief).join('\n    '));
    }
    const code = (result, i) => !result.startsWith('OK') ? result.split(' ')[0]
        : !i || !old.startsWith('OK') || result === old ? 'OK' : content(result) === content(old) ? 'OK, other total' : files(result) === files(old) ? 'OK, other name' : 'OK, other content';
    let key = results.map(code).join(' | ');
    if (new Set(results).size > 1) key += ' | ' + ((await other()).startsWith('OK') ? 'OK' : 'ERROR');
    const group = groups.get(key) ?? { count: 0, first: index, what, fields: new Set() };
    group.count++;
    if (index <= group.first) Object.assign(group, { first: index, what });
    group.fields.add(what.split('=')[0]);
    groups.set(key, group);
});
console.log('Random damage (old | new ArrayBuffer | Blob | File, and zip.js if they differ):');
for (const [key, { count, first, what, fields }] of [...groups].sort((a, b) => b[1].count - a[1].count)) {
    const same = key.split(' | ').length === 4;
    console.log(`  ${String(count).padStart(5)}  ${key}${same ? '' : `   first #${first} ${what}; from ${[...fields].sort().join(', ')}`}`);
}

// ---- 4. Real packages.
if (args.corpus) {
    const files = globSync('**/*.{elpx,elp,zip}', { cwd: args.corpus }).filter(file => !file.split(/[\\/]/).includes('node_modules')).sort();
    const summary = {};
    for (const file of files) {
        const bytes = new Uint8Array(readFileSync(join(args.corpus, file)));
        counts.corpus++;
        const results = await read(bytes);
        const other = await reference(bytes);
        const code = results[0].split(' ')[0];
        const key = `readers ${code}, zip.js ${other.split(' ')[0]}`;
        summary[key] = (summary[key] ?? 0) + 1;
        if (new Set(results).size > 1) fail('corpus: ' + file, results.map(brief).join('\n    '));
        else if (code === 'OK' && other.startsWith('OK') && asReference(results[0]) !== other) fail('corpus, zip.js: ' + file, brief(asReference(results[0])) + '\n    ' + brief(other));
        else if (code.startsWith('OK') !== other.startsWith('OK')) console.log(`  corpus: ${file}: readers ${code}, zip.js ${brief(other)}`);
    }
    console.log('Corpus:', summary);
}

console.log('Features in the valid archives (entries or archives):', features);
console.log(`Seed ${args.seed}. Cases: ${JSON.stringify(counts)}. ${((performance.now() - began) / 1000).toFixed(1)} s.`);
for (const failure of failures.slice(0, 15)) console.log('FAIL ' + failure);
console.log(failures.length ? `${failures.length} failures (${referenceDiffers} of zip.js on valid archives)` : 'No failures');
process.exitCode = failures.length ? 1 : 0;

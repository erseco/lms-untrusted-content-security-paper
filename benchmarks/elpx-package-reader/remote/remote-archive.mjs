// EXPERIMENTAL. A package read by HTTP ranges, in the shape of a Blob, so that the shared reader opens it
// without changes: it reads slices of the directory and of the small entries, and leaves stored media as
// slices that nobody has downloaded yet.

/** The server sent the whole file. The caller opens `blob` as an ordinary download. */
export class WholeFile extends Error {
    constructor(blob) { super('The server ignored the range'); this.blob = blob; }
}
/** The parts cannot be read, or cannot be shown to come from one revision. The caller downloads the package. */
export class Unsuitable extends Error {}

const TAIL = 20 + 22 + 65535; // what the reader asks for first
const RETRIES = 2;

/**
 * `source` belongs to the host: `size`, `fetch(range, signal)` with its own authorization, and `revision()`,
 * which reads the provider's identifier of the content again. Nothing of it reaches the course.
 */
export class RemoteArchive extends Blob {
    constructor(source, start = 0, end = source.size, type = '', root = null) {
        super([], { type });
        Object.defineProperty(this, 'size', { value: Math.max(0, end - start) });
        this.source = source; this.start = start; this.root = root ?? this;
        if (!root) this.abort = new AbortController();
    }
    slice(start = 0, end = this.size, type = '') {
        const at = v => v < 0 ? Math.max(0, this.size + v) : Math.min(v, this.size);
        return new RemoteArchive(this.source, this.start + at(start), this.start + at(end), type, this.root);
    }
    async arrayBuffer() {
        if (!this.size) return new ArrayBuffer(0);
        return (await this.root.read(this.start, this.start + this.size)).arrayBuffer();
    }
    stream() { throw new Error('Download the part first'); }
    /** The real Blob of a part, for the page that needs it. */
    async download() { return new Blob([await this.root.read(this.start, this.start + this.size)], { type: this.type }); }
    dispose() { this.root.abort.abort(); this.root.tail = null; }

    async read(start, end) {
        // The end is kept: the reader looks for the directory there and then usually reads it from there too.
        const from = Math.max(0, this.size - TAIL);
        if (start >= from) {
            this.tail ??= this.range(from, this.size);
            return (await this.tail).slice(start - from, end - from);
        }
        return this.range(start, end);
    }
    async range(start, end) {
        for (let attempt = 0; ; attempt++) {
            this.abort.signal.throwIfAborted();
            let response;
            try { response = await this.source.fetch(`bytes=${start}-${end - 1}`, this.abort.signal); }
            catch (error) {
                if (this.abort.signal.aborted || attempt >= RETRIES) throw error;
                continue;
            }
            if (response.status === 200) throw new WholeFile(await response.blob());
            if (response.status === 206) {
                const blob = await response.blob().catch(() => null);
                // Browsers do not always let the page read Content-Range. The length is enough with the revision.
                if (blob?.size === end - start) return blob;
                if (blob || attempt >= RETRIES) throw new Unsuitable('Unexpected length');
                continue;
            }
            await response.body?.cancel();
            if ([429, 500, 502, 503].includes(response.status) && attempt < RETRIES) {
                await new Promise(r => setTimeout(r, Math.min(+response.headers.get('retry-after') || 2 ** attempt, 10) * 1000));
                continue;
            }
            throw new Unsuitable('HTTP ' + response.status);
        }
    }
}

/**
 * Entries of the package, as `readPackage` gives them, without its large media. Uses the whole file when the
 * server or the revision do not allow parts. `load(paths)` brings the media that a page needs.
 */
export async function openRemote(source, readPackage, whole) {
    const complete = async blob => ({ ...await readPackage(blob ?? await whole()), remote: false, load: async () => {}, dispose() {} });
    const revision = await source.revision();
    if (!revision || !source.size) return complete();
    const archive = new RemoteArchive(source);
    const same = async () => { if (await source.revision() !== revision) throw new Unsuitable('The package changed'); };
    try {
        const { entries, totalUncompressedBytes } = await readPackage(archive);
        await same();
        const pending = new Map();
        return {
            entries, totalUncompressedBytes, remote: true, dispose: () => archive.dispose(),
            async load(paths) {
                const missing = paths.filter(path => entries.get(path) instanceof RemoteArchive);
                const parts = await Promise.all(missing.map(path => {
                    if (!pending.has(path)) pending.set(path, entries.get(path).download().finally(() => pending.delete(path)));
                    return pending.get(path);
                }));
                if (missing.length) await same();
                missing.forEach((path, i) => entries.set(path, parts[i]));
            },
        };
    } catch (error) {
        archive.dispose();
        const cause = error.cause ?? error; // the reader wraps what a read throws
        if (cause instanceof WholeFile) return complete(cause.blob);
        if (cause instanceof Unsuitable) return complete();
        throw error;
    }
}

/** Audio and video that a page names, also through its own scripts and styles. */
export function mediaOf(entries, page) {
    const text = new TextDecoder().decode(entries.get(page));
    return [...entries].filter(([path, value]) => value instanceof Blob &&
        [path.split('/').pop(), encodeURIComponent(path.split('/').pop())].some(name => text.includes(name))).map(([path]) => path);
}

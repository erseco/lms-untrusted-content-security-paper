#!/usr/bin/env python3
"""Deterministic courses. Usage: make-fixtures.py OUT COURSE57 MANIFEST [--write] [--small]
All media is synthetic. The clip is encoded once and repeated without encoding until it reaches the size.
Compares the SHA-256 of each course with MANIFEST, or writes it there with --write."""
import hashlib, json, os, random, shutil, struct, subprocess, sys, zipfile, zlib, platform
out, course57, manifest_path = sys.argv[1:4]
write, small = '--write' in sys.argv, '--small' in sys.argv
os.makedirs(out, exist_ok=True)
MiB = 1 << 20
FIXED = (2026, 1, 1, 0, 0, 0)
clip = f'{out}/.clip.mp4'

def ffmpeg(*args): subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], check=True)
if not os.path.exists(clip):
    ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=4,noise=alls=24:allf=t:all_seed=1', '-f', 'lavfi', '-i', 'sine=440:d=4:r=48000',
           '-c:v', 'libvpx-vp9', '-b:v', '9M', '-minrate', '9M', '-maxrate', '9M', '-deadline', 'realtime', '-cpu-used', '6', '-g', '30',
           '-threads', '1', '-row-mt', '0', '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '64k',
           '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact', '-shortest', clip)

def video(mib, tag=''):
    path = f'{out}/.v{mib}{tag}.mp4'
    if not os.path.exists(path):
        n = max(0, round(mib * MiB / os.path.getsize(clip)) - 1)
        ffmpeg('-stream_loop', str(n), '-i', clip, '-c', 'copy', '-map_metadata', '-1', '-fflags', '+bitexact',
               '-movflags', '+faststart', *(['-metadata', 'comment=' + tag] if tag else []), path)
    return path

def png(seed, side=64):
    r = random.Random(seed)
    raw = b''.join(b'\0' + r.randbytes(side * 3) for _ in range(side))
    chunk = lambda k, d: struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d))
    # Stored blocks: the result does not depend on the zlib version.
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', side, side, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 0)) + chunk(b'IEND', b'')

def wav(mib):
    data = random.Random(7).randbytes(mib * MiB)
    return b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 2, 48000, 192000, 4, 16) + b'data' + struct.pack('<I', len(data)) + data

def pdf(mib):
    body, at = b'%PDF-1.4\n', []
    padding = random.Random(9).randbytes(mib * MiB)
    for i, o in enumerate((b'<</Type/Catalog/Pages 2 0 R>>', b'<</Type/Pages/Kids[3 0 R]/Count 1>>', b'<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]>>',
                           b'<</Length %d>>stream\n' % len(padding) + padding + b'\nendstream')):
        at.append(len(body)); body += b'%d 0 obj' % (i + 1) + o + b'endobj\n'
    return body + b'xref\n0 5\n0000000000 65535 f \n' + b''.join(b'%010d 00000 n \n' % a for a in at) + b'trailer<</Size 5/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF' % len(body)

def page(ident, body, links=''):
    return (f'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>{ident}</title>'
            '<link rel="stylesheet" href="content/css/base.css"><script src="libs/common.js"></script></head>'
            f'<body id="{ident}"><h1>{ident}</h1>{links}{body}</body></html>')

NAV = '<nav><a id="to1" href="index.html">One</a> <a id="to2" href="two.html">Two</a></nav>'
VID = lambda f: f'<video controls preload="metadata" src="content/resources/{f}" width="320"></video>'

def course(name, one, two, files, deflate_media=False):
    """files: {path: bytes or path on disk}. As the editor does, text is deflated and the rest is stored."""
    base = {'index.html': page('one', one, NAV), 'two.html': page('two', two, NAV),
            'content/css/base.css': 'body{font:16px sans-serif}', 'libs/common.js': 'window.ready=1;',
            'libs/exe_export.js': '', 'content.xml': '<ode/>'}
    with zipfile.ZipFile(f'{out}/{name}.elpx', 'w') as z:
        for path, data in {**base, **files}.items():
            info = zipfile.ZipInfo(path, FIXED)
            text = path.endswith(('.html', '.css', '.js', '.xml'))
            info.compress_type = zipfile.ZIP_DEFLATED if text or deflate_media else zipfile.ZIP_STORED
            if isinstance(data, str) and data.startswith(out):
                info.file_size = os.path.getsize(data)
                with open(data, 'rb') as f, z.open(info, 'w') as w: shutil.copyfileobj(f, w, MiB)
            else: z.writestr(info, data)

R = 'content/resources/'
course('minimal', '<p>Hello</p>', '<p>Bye</p>', {})
course('video10', VID('clip.mp4'), '<p>No media</p>', {R + 'clip.mp4': video(10)})
if not small:
    for n in (50, 100, 200, 500, 1024):
        course(f'video{n}', VID('clip.mp4'), '<p>No media</p>', {R + 'clip.mp4': video(n)})
    course('video200-deflate', VID('clip.mp4'), '<p>No media</p>', {R + 'clip.mp4': video(200)}, True)
    course('unused200', '<p>No media here</p>', '<p>None here either</p>', {R + 'clip.mp4': video(200)})
    course('later200', '<p>The video is on the next page</p>', VID('clip.mp4'), {R + 'clip.mp4': video(200)})
    four = {f'{R}clip{i}.mp4': video(50, 'abcd'[i]) for i in range(4)}
    course('four50', VID('clip0.mp4'), VID('clip1.mp4'), four)
    course('audio100', f'<audio controls preload="metadata" src="{R}sound.wav"></audio>', '<p>No media</p>', {R + 'sound.wav': wav(100)})
    course('pdf50', f'<a id="doc" href="{R}doc.pdf">PDF</a>', '<p>No media</p>', {R + 'doc.pdf': pdf(50)})
    for n in (1000, 4000):
        shown = ''.join(f'<img src="{R}img{i:04}.png">' for i in range(40))
        course(f'images{n}', shown, shown, {f'{R}img{i:04}.png': png(i) for i in range(n)})
    course('gallery1000', ''.join(f'<img src="{R}img{i:04}.png">' for i in range(1000)), '<p>End</p>', {f'{R}img{i:04}.png': png(i) for i in range(1000)})
    course('scorm', '<p>SCORM</p>', '<p>Second</p>', {'imsmanifest.xml': '<manifest identifier="m"/>', **{
        f'sco{i:03}/{kind}': f'/* {i} */ ' + 'abcdefghij ' * 200 for i in range(200) for kind in ('page.html', 'SCORM_API_wrapper.js', 'metadata.xml')}})
shutil.copy(course57, f'{out}/course57.elpx')

made = {}
for f in sorted(os.listdir(out)):
    if f.endswith('.elpx'):
        with open(f'{out}/{f}', 'rb') as h: made[f] = {'bytes': os.path.getsize(f'{out}/{f}'), 'sha256': hashlib.file_digest(h, 'sha256').hexdigest()}
if write:
    json.dump(made, open(manifest_path, 'w'), indent=1); print(f'{len(made)} courses written to the manifest')
else:
    known = json.load(open(manifest_path))
    wrong = [f for f in made if made[f] != known.get(f)]
    print(f'{len(made) - len(wrong)} of {len(made)} courses match the manifest'); [print('different:', f) for f in wrong]
    # The published hashes come from ARM64. The video encoder may give other bytes on another processor.
    if platform.machine() not in ('aarch64', 'arm64'): wrong = [f for f in wrong if 'video' not in f and not f.startswith(('four', 'unused', 'later'))]
    sys.exit(bool(wrong))

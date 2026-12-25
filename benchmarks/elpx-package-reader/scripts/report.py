#!/usr/bin/env python3
"""report.py RESULTS - rebuilds the summaries, tables and figures of a results directory from RESULTS/raw.
The output depends only on the raw data: the resampling uses a fixed seed. No dependencies."""
import csv, json, math, os, random, statistics as st, sys
res = sys.argv[1]
os.makedirs(f'{res}/figures', exist_ok=True)
load = lambda name: [json.loads(l) for l in open(f'{res}/raw/{name}')] if os.path.exists(f'{res}/raw/{name}') else []
T = lambda es, en: {'es': es, 'en': en}
COURSES = {
    'minimal': T('Mínimo', 'Minimal'), 'course57': T('57 páginas', '57 pages'), 'scorm': T('600 archivos SCORM', '600 SCORM files'),
    'images1000': T('1.000 imágenes', '1,000 images'), 'images4000': T('4.000 imágenes', '4,000 images'), 'gallery1000': T('Galería de 1.000', 'Gallery of 1,000'),
    'pdf50': T('PDF de 50 MiB', '50 MiB PDF'), 'audio100': T('Audio de 100 MiB', '100 MiB audio'),
    'video10': T('Vídeo de 10 MiB', '10 MiB video'), 'video50': T('Vídeo de 50 MiB', '50 MiB video'), 'video100': T('Vídeo de 100 MiB', '100 MiB video'),
    'video200': T('Vídeo de 200 MiB', '200 MiB video'), 'four50': T('4 vídeos de 50 MiB', 'Four 50 MiB videos'),
    'video200-deflate': T('Vídeo de 200 MiB comprimido', '200 MiB compressed video'), 'unused200': T('Vídeo de 200 MiB sin usar', '200 MiB video, not used'),
    'course57+all': T('57 páginas, vistas todas', '57 pages, all of them shown'),
    'later200': T('Vídeo de 200 MiB en otra página', '200 MiB video on another page'),
}
SCENARIOS = {'basic': T('', ''), 'url': T(', desde una dirección', ', from an address'), 'tabs': T(', tres pestañas', ', three tabs'),
             'detached': T(', ventana separada', ', detached window'), 'replace': T(', cinco sustituciones', ', replaced five times')}
MEMORY = {'2g': '', '1g': ', 1 GiB', '512m': ', 512 MiB'}
BROWSERS = {'chromium': '', 'firefox': ', Firefox', 'webkit': ', WebKit'}
METRICS = [ # field, name, unit
    ('peakUse', T('Pico de memoria anónima y compartida', 'Peak of anonymous and shared memory'), 'MiB'),
    ('peakTotal', T('Pico total del cgroup, con la caché de archivos', 'Peak of the whole cgroup, with the page cache'), 'MiB'),
    ('peakAnon', T('Pico de memoria anónima', 'Peak of anonymous memory'), 'MiB'), ('peakShmem', T('Pico de memoria compartida', 'Peak of shared memory'), 'MiB'),
    ('peakCache', T('Pico de la caché de archivos', 'Peak of the page cache'), 'MiB'),
    ('pssOpen', T('PSS de los procesos con el curso abierto', 'PSS of the processes with the course open'), 'MiB'),
    ('heapPage', T('Montón de JavaScript del visor', 'JavaScript heap of the viewer page'), 'MiB'), ('heapFrame', T('Montón de JavaScript del curso', 'JavaScript heap of the course'), 'MiB'),
    ('blobFiles', T('Archivos temporales de Blob', 'Temporary Blob files'), 'MiB'), ('indexedDB', T('Almacenamiento del origen', 'Storage of the origin'), 'MiB'),
    ('peakProfile', T('Pico del perfil en disco', 'Peak of the profile on disk'), 'MiB'), ('diskWrite', T('Escritura en disco', 'Disk writes'), 'MiB'), ('diskRead', T('Lectura de disco', 'Disk reads'), 'MiB'),
    ('firstPage', T('Primera página visible', 'First page visible'), 'ms'), ('interactive', T('Primera página cargada', 'First page loaded'), 'ms'),
    ('toPlayback', T('Hasta el primer fotograma', 'To the first frame'), 'ms'), ('seek50', T('Salto al 50 %', 'Seek to 50%'), 'ms'), ('seek90', T('Salto al 90 %', 'Seek to 90%'), 'ms'),
    ('nav1', T('Cambio de página', 'Page change'), 'ms'), ('reopen', T('Reapertura', 'Reopening'), 'ms'), ('replace', T('Sustitución del curso', 'Replacing the course'), 'ms'),
    ('longest', T('Bloqueo más largo del hilo principal', 'Longest block of the main thread'), 'ms'), ('cpu', T('CPU', 'CPU'), 'ms'),
    ('useAfterNav', T('Memoria tras navegar', 'Memory after navigating'), 'MiB'), ('useClosed', T('Memoria tras cerrar', 'Memory after closing'), 'MiB'),
    ('useTabs', T('Memoria con tres pestañas', 'Memory with three tabs'), 'MiB'), ('useDetached', T('Memoria con la ventana separada', 'Memory with the detached window'), 'MiB'),
    ('useLast', T('Memoria tras la quinta sustitución', 'Memory after the fifth replacement'), 'MiB'),
]
def num(v, lang, digits=0):
    s = f'{v:,.{digits}f}'
    return s.translate(str.maketrans(',.', '.,')) if lang == 'es' else s
def sign(v, lang, digits=0): return ('+' if v > 0 else '−' if v < 0 else '') + num(abs(v), lang, digits)
def interval(d):
    if len(d) < 5: return None
    rnd = random.Random(1); b = sorted(st.median(rnd.choices(d, k=len(d))) for _ in range(4000)); return b[100], b[3899]
def quart(v): return st.quantiles(v, n=4, method='inclusive') if len(v) > 1 else [v[0]] * 3

rows = load('reproduced.jsonl')
for r in rows:
    if 'longTasks' in r: r['longest'] = max(r['longTasks'] or [0])
    if r.get('useRounds'): r['useLast'] = r['useRounds'][-1]
old = lambda r: r['app'].endswith('-before')
hosted = lambda r: r['app'].startswith('moodle')
key = lambda r: (hosted(r), r['browser'], r['mem'], r['fixture'], r['scenario'])
rank = lambda k: (k[0], list(BROWSERS).index(k[1]), list(MEMORY).index(k[2]), list(SCENARIOS).index(k[4]), list(COURSES).index(k[3]))
keys = sorted({key(r) for r in rows}, key=rank)
def label(k, lang):
    return COURSES[k[3]][lang] + SCENARIOS[k[4]][lang] + ({'es': ', por HTTP', 'en': ', by HTTP'}[lang] if k[0] else '') + BROWSERS[k[1]] + MEMORY[k[2]]
group = lambda k, o: [r for r in rows if key(r) == k and old(r) == o]
vals = lambda k, o, m: {r['round']: r[m] for r in group(k, o) if r['ok'] and m in r}
done = lambda k, o: f"{sum(r['ok'] for r in group(k, o))}/{len(group(k, o))}"
def failure(k, o, lang):
    bad = [r for r in group(k, o) if not r['ok']]
    return T('sin memoria', 'out of memory')[lang] if bad and all(r.get('oom') for r in bad) else T('no completa', 'not completed')[lang]

summary = []
for k in keys:
    for m, name, unit in METRICS:
        a, b = vals(k, True, m), vals(k, False, m)
        if not a and not b: continue
        d = [b[i] - a[i] for i in sorted(b) if i in a]; ci = interval(d); qa, qb = a and quart(list(a.values())), b and quart(list(b.values()))
        summary.append({'host': 'http' if k[0] else 'viewer', 'browser': k[1], 'memory': k[2], 'course': k[3], 'scenario': k[4], 'metric': m, 'unit': unit,
            'completed_before': done(k, True), 'completed_after': done(k, False), 'before_median': a and round(st.median(a.values()), 1), 'before_q1': a and round(qa[0], 1), 'before_q3': a and round(qa[2], 1),
            'after_median': b and round(st.median(b.values()), 1), 'after_q1': b and round(qb[0], 1), 'after_q3': b and round(qb[2], 1), 'pairs': len(d),
            'paired_difference': round(st.median(d), 1) if d else None, 'ci95_low': ci and round(ci[0], 1), 'ci95_high': ci and round(ci[1], 1)})
for s in summary:
    for f in s: s[f] = None if s[f] == {} else s[f]
net = load('network.jsonl')
for r in net:
    if r.get('traverse'): r['course'] += '+all'
netsum = []
for k in dict.fromkeys((r['course'], r['profile'], r['strategy']) for r in net):
    g = [r for r in net if (r['course'], r['profile'], r['strategy']) == k]; good = [r for r in g if r['ok']]
    e = dict(zip(('course', 'profile', 'strategy'), k)); e['completed'] = f'{len(good)}/{len(g)}'
    for m in dict.fromkeys(m for r in good for m in r if isinstance(r[m], (int, float)) and m not in ('round', 'ok', 'traverse')):
        v = [r[m] for r in good if m in r]; e[m] = round(st.median(v), 2)
        if m in ('firstPage', 'playback', 'peakUse'): e[m + '_min'], e[m + '_max'] = min(v), max(v)
    netsum.append(e)
json.dump({'memory': summary, 'network': netsum}, open(f'{res}/summary.json', 'w'), indent=1, ensure_ascii=False)
def write_csv(name, data):
    if not data: return
    cols = list(dict.fromkeys(c for r in data for c in r))
    with open(f'{res}/{name}', 'w', newline='') as f: w = csv.DictWriter(f, cols, lineterminator='\n'); w.writeheader(); w.writerows(data)
write_csv('summary.csv', summary); write_csv('network.csv', netsum)

STRATEGIES = {'full': T('Descarga completa', 'Full download'), 'naive': T('Un rango por archivo', 'One range per file'), 'range': T('Rangos agrupados', 'Grouped ranges'),
              'adaptive': T('Adaptativa', 'Adaptive'), 'server': T('El servidor entrega cada archivo', 'The server delivers each file')}
PROFILES = {'local': T('Local', 'Local'), 'fast': '10 ms, 500 Mbit/s', 'normal': '40 ms, 100 Mbit/s', 'previous': '80 ms, 50 Mbit/s', 'constrained': '120 ms, 10 Mbit/s', 'latency': '200 ms, 20 Mbit/s'}
prof = lambda p, lang: PROFILES[p][lang] if isinstance(PROFILES[p], dict) else PROFILES[p]
for lang in ('es', 'en'):
    L = lambda es, en: T(es, en)[lang]
    with open(f'{res}/tables.{lang}.md', 'w') as f:
        f.write(L('# Tablas\n\nGeneradas por `scripts/report.py` a partir de `raw/`. Mediana y, entre corchetes, primer y tercer cuartil. La diferencia es la mediana de las parejas de cada ronda, con un intervalo del 95 % por remuestreo si hay cinco parejas o más. Un intervalo que contiene el cero no permite afirmar un cambio.\n',
                  '# Tables\n\nWritten by `scripts/report.py` from `raw/`. Median and, in brackets, first and third quartiles. The difference is the median of the pairs of each round, with a 95% bootstrap interval where there are five pairs or more. An interval that includes zero does not support a change.\n'))
        for m, name, unit in METRICS:
            sel = [k for k in keys if vals(k, True, m) or vals(k, False, m) or (m == 'peakUse')]
            if not sel: continue
            f.write(f"\n## {name[lang]} ({unit})\n\n| {L('Curso', 'Course')} | {L('Completas', 'Completed')} | {L('Antes', 'Before')} | {L('Después', 'After')} | {L('Diferencia', 'Difference')} | n |\n|---|---|---|---|---|---|\n")
            for k in sel:
                a, b = vals(k, True, m), vals(k, False, m); dg = 1 if m.startswith('heap') else 0
                def cell(v, o):
                    if not v: return failure(k, o, lang)
                    q = quart(list(v.values())); return f'{num(st.median(v.values()), lang, dg)} [{num(q[0], lang, dg)}–{num(q[2], lang, dg)}]'
                d = [b[i] - a[i] for i in sorted(b) if i in a]; ci = interval(d); base = st.median(a.values()) if a else 0; txt = '—'
                if d:
                    txt = sign(st.median(d), lang, dg) + (f" ({sign(ci[0], lang, dg)} {L('a', 'to')} {sign(ci[1], lang, dg)})" if ci else '')
                    if base >= 1: txt += f', {sign(100 * st.median(d) / base, lang)} %' if lang == 'es' else f', {sign(100 * st.median(d) / base, lang)}%'
                f.write(f'| {label(k, lang)} | {done(k, True)} · {done(k, False)} | {cell(a, True)} | {cell(b, False)} | {txt} | {len(d)} |\n')
        if netsum:
            f.write(L('\n# Lectura remota (simulada)\n\nMedianas. MiB y peticiones acumulados hasta cada momento, sin las autorizaciones previas de CORS. n es el número de ejecuciones completas.\n',
                      '\n# Remote reading (simulated)\n\nMedians. MiB and requests add up to each moment and leave out the CORS preflights. n is the number of completed runs.\n'))
            for c in dict.fromkeys(e['course'] for e in netsum):
                f.write(f"\n## {COURSES[c][lang]}\n\n| {L('Red', 'Network')} | {L('Estrategia', 'Strategy')} | {L('Primera página', 'First page')} (s) | MiB | {L('Peticiones', 'Requests')} | {L('Reproducción', 'Playback')} (s) | MiB | {L('Salto', 'Seek')} (ms) | {L('Cambio de página', 'Page change')} (s) | {L('MiB al terminar', 'MiB at the end')} | {L('Pico', 'Peak')} (MiB) | CPU (s) | n |\n|{'---|' * 13}\n")
                for e in (e for p in PROFILES for s in STRATEGIES for e in netsum if (e['course'], e['profile'], e['strategy']) == (c, p, s)):
                    g = lambda m, div=1, dg=2: num(e[m] / div, lang, dg) if m in e else '—'
                    f.write(f"| {prof(e['profile'], lang)} | {STRATEGIES[e['strategy']][lang]} | {g('firstPage', 1000)} | {g('firstPageMiB')} | {g('firstPageRequests', 1, 0)} | {g('playback', 1000)} | {g('playbackMiB', 1, 1)} | {g('seek', 1, 0)} | {g('navigation', 1000)} | {g('totalMiB', 1, 1)} | {g('peakUse', 1, 0)} | {g('cpu', 1000, 1)} | {e['completed'].split('/')[0]} |\n")

    def chart(path, title, note, items, series, log=False):
        """items: [(label, [(q1, median, q3) or text for each series])]"""
        W, LEFT, R, top = 900, 270, 80, 84; bar, gap = 15, 12; row = len(series) * (bar + 2) + gap; H = top + row * len(items) + 34
        hi = max(v[2] for _, vs in items for v in vs if isinstance(v, tuple))
        if log:
            lo = 0.1; end = 10 ** math.ceil(math.log10(hi)); x = lambda v: LEFT + (W - LEFT - R) * math.log10(max(v, lo) / lo) / math.log10(end / lo); ticks = [10 ** i for i in range(-1, int(math.log10(end)) + 1)]
        else:
            step = next(s for s in (50, 100, 200, 250, 500, 1000, 2000, 5000) if hi / s <= 6); end = (int(hi / step) + 1) * step; x = lambda v: LEFT + (W - LEFT - R) * v / end; ticks = range(0, end + 1, step)
        dg = lambda v: 1 if log and v < 10 else 0
        e = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="system-ui,sans-serif" font-size="12" role="img" aria-label="{title}"><rect width="{W}" height="{H}" fill="#fff"/>', f'<text x="16" y="26" font-size="16" font-weight="600" fill="#191919">{title}</text>']
        at = 16
        for c, t in series: e.append(f'<rect x="{at}" y="42" width="12" height="12" rx="2" fill="{c}"/><text x="{at + 17}" y="52" fill="#555">{t}</text>'); at += 34 + 7 * len(t)
        e.append(f'<text x="16" y="70" fill="#555">{note}</text>')
        for t in ticks: e.append(f'<line x1="{x(t):.1f}" x2="{x(t):.1f}" y1="{top - 6}" y2="{H - 28}" stroke="#e6e6e6"/><text x="{x(t):.1f}" y="{H - 12}" text-anchor="middle" fill="#555">{num(t, lang, 1 if t < 1 and t else 0)}</text>')
        for i, (name, vs) in enumerate(items):
            y = top + i * row; e.append(f'<text x="{LEFT - 10}" y="{y + len(series) * (bar + 2) / 2 + 3:.1f}" text-anchor="end" fill="#191919">{name}</text>')
            for (c, _), v, yy in zip(series, vs, (y + j * (bar + 2) for j in range(len(series)))):
                if not isinstance(v, tuple): e.append(f'<text x="{LEFT + 6}" y="{yy + 12}" fill="#191919">{v}</text>'); continue
                w = max(x(v[1]) - LEFT - 4, 0)
                e.append(f'<path d="M{LEFT} {yy}h{w:.1f}q4 0 4 4v{bar - 8}q0 4 -4 4h-{w:.1f}z" fill="{c}"/><line x1="{x(v[0]):.1f}" x2="{x(v[2]):.1f}" y1="{yy + bar / 2}" y2="{yy + bar / 2}" stroke="#191919" stroke-width="1.5"/><text x="{max(x(v[1]), x(v[2])) + 7:.1f}" y="{yy + 12}" fill="#191919">{num(v[1], lang, dg(v[1]))}</text>')
        open(f'{res}/figures/{path}.{lang}.svg', 'w').write('\n'.join(e + ['</svg>']) + '\n')
    pair = [('#257de0', L('Antes', 'Before')), ('#f47230', L('Después', 'After'))]
    note = L('Mediana y rango intercuartílico, {}. Menos es mejor.', 'Median and interquartile range, {}. Less is better.')
    def compare(path, m, title, unit, sel):
        items = []
        for k in filter(sel, keys):
            vs = []
            for o in (True, False):
                v = vals(k, o, m)
                if v: q = quart(list(v.values())); vs.append((q[0], st.median(v.values()), q[2]))
                else: vs.append(f'✕ {failure(k, o, lang)} ({done(k, o)})')
            items.append((label(k, lang), vs))
        if items: chart(path, title, note.format(unit), items, pair)
    basic = lambda k: k[4] in ('basic', 'url')
    compare('peak-memory', 'peakUse', L('Pico de memoria anónima y compartida', 'Peak of anonymous and shared memory'), 'MiB', basic)
    compare('peak-total', 'peakTotal', L('Pico total del contenedor, con la caché de archivos', 'Peak of the whole container, with the page cache'), 'MiB', basic)
    compare('first-page', 'firstPage', L('Tiempo hasta la primera página', 'Time to the first page'), 'ms', basic)
    compare('disk-writes', 'diskWrite', L('Escritura en disco', 'Disk writes'), 'MiB', lambda k: k[1] == 'chromium' and k[2] == '2g' and basic(k))
    if netsum:
        colors = [('#257de0', 'full'), ('#f47230', 'range'), ('#2a9d6e', 'server')]
        for m, slug, title in (('firstPage', 'network-first-page', L('Hasta la primera página, 80 ms y 50 Mbit/s', 'To the first page, 80 ms and 50 Mbit/s')), ('playback', 'network-playback', L('Hasta que se ve el vídeo, 80 ms y 50 Mbit/s', 'Until the video plays, 80 ms and 50 Mbit/s'))):
            items = []
            for c in COURSES:
                e = {x['strategy']: x for x in netsum if x['course'] == c and x['profile'] == 'previous'}
                if not e or not any(m in x for x in e.values()): continue
                items.append((COURSES[c][lang], [(e[s][m + '_min'] / 1000, e[s][m] / 1000, e[s][m + '_max'] / 1000) if s in e and m in e[s] else '—' for _, s in colors]))
            if items: chart(slug, title, L('Mediana, mínimo y máximo, segundos, escala logarítmica. Menos es mejor.', 'Median, minimum and maximum, seconds, logarithmic scale. Less is better.'), items, [(c, STRATEGIES[s][lang]) for c, s in colors], log=True)
print(f'{len(rows)} memory runs, {len(net)} network runs')

#!/usr/bin/env python3
"""Download the pinned revisions of config.json into work/. Usage: setup.py [WORKDIR]"""
import json, os, shutil, subprocess, sys
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
work = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, 'work'))
config = json.load(open(os.path.join(here, 'config.json')))
HOST = '''<!doctype html><title>host</title><body><div id="here"></div><script>
const f = document.createElement('iframe'); f.dataset.exeReader = '/pkg.elpx'; f.dataset.error = 'ERR'; f.id = 'contentFrame';
f.title = 'course'; f.width = 1000; f.height = 700; document.getElementById('here').append(f);
</script><script type="module" src="view.js"></script>'''

def checkout(name, repo, sha, path='.'):
    dest = os.path.join(work, 'apps', name)
    stamp = os.path.join(dest, '.revision')
    if os.path.exists(stamp) and open(stamp).read() == sha: return dest
    shutil.rmtree(dest, ignore_errors=True)
    source = os.path.join(work, 'src', name)
    shutil.rmtree(source, ignore_errors=True)
    os.makedirs(source)
    git = lambda *a: subprocess.run(['git', '-C', source, *a], check=True, stdout=subprocess.DEVNULL)
    git('init', '-q'); git('fetch', '-q', '--depth', '1', f'https://github.com/{repo}.git', sha); git('checkout', '-q', 'FETCH_HEAD')
    shutil.copytree(os.path.join(source, path), dest, ignore=shutil.ignore_patterns('.git'))
    if path != '.': open(os.path.join(dest, 'host.html'), 'w').write(HOST)
    open(stamp, 'w').write(sha)
    shutil.rmtree(source)
    return dest

for name, app in config['apps'].items():
    print(name, checkout(name, app['repo'], app['sha'], app.get('path', '.')))
c = config['corpus']
print('corpus', checkout('corpus', c['repo'], c['sha']))

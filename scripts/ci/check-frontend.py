#!/usr/bin/env python3
"""Check tracked public JavaScript and local static asset references."""
import json
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit


def main():
    repo = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path.cwd()
    names = set(filter(None, subprocess.check_output(['git', 'ls-files', '-z'], cwd=repo).decode().split('\0')))
    required = {
        'index.html', 'config.js', 'api-map.json', 'mosh-push-sw.js',
        'favicon.ico', 'mosh-shortcut.webmanifest',
        'icons/mosh-bronze-192.png', 'icons/mosh-bronze-512.png',
        'icons/mosh-bronze-touch-180.png', 'icons/mosh-bronze-favicon-32.png',
        'icons/mosh-bronze-favicon-48.png',
    }
    public_roots = {'css', 'js', 'pages', 'vendor'}
    for name in names:
        path = PurePosixPath(name)
        if ((path.name.startswith('.env') and path.name not in ('.env.example', '.env.testing.example')) or path.name.endswith(('.credential.xml', '.sql', '.sql.gz', '.sqlite', '.sqlite3', '.db', '.pem', '.key'))):
            raise RuntimeError('Private file tracked; remove it before review. Its content was not read.')
    public = {name for name in names if name in required or PurePosixPath(name).parts[0] in public_roots}
    if not required <= public:
        raise RuntimeError('Required frontend assets are missing.')
    for name in public:
        if (repo / name).is_symlink() or any(part.startswith('.') for part in PurePosixPath(name).parts):
            raise RuntimeError('Unsafe public asset path; review packaging first.')
    refs = set()

    def reference(value, base):
        if not value or value.startswith(('#', 'data:', 'blob:', 'mailto:', 'javascript:')):
            return
        parsed = urlsplit(value)
        if parsed.scheme or parsed.netloc or not parsed.path:
            return
        raw = unquote(parsed.path)
        path = PurePosixPath(raw.lstrip('/')) if raw.startswith('/') else PurePosixPath(base).parent / raw
        parts = []
        for part in path.parts:
            if part == '..':
                if not parts:
                    raise RuntimeError('Asset reference escapes public root.')
                parts.pop()
            elif part != '.':
                parts.append(part)
        name = '/'.join(parts)
        if name:
            refs.add(name)
            if name not in public:
                raise RuntimeError('Missing referenced public asset: ' + name)

    class Parser(HTMLParser):
        def __init__(self, base):
            super().__init__()
            self.base = base

        def handle_starttag(self, tag, attrs):
            attrs = dict(attrs)
            for key in ('src', 'poster'):
                if attrs.get(key):
                    reference(attrs[key], self.base)
            if tag == 'link' and attrs.get('href'):
                reference(attrs['href'], self.base)

    for icon in json.loads((repo / 'mosh-shortcut.webmanifest').read_text())['icons']:
        reference(icon['src'], 'mosh-shortcut.webmanifest')

    checked = 0
    for name in sorted(public):
        path = repo / name
        if name.endswith('.js'):
            result = subprocess.run(['node', '--check', str(path)], capture_output=True)
            if result.returncode:
                raise RuntimeError('JavaScript syntax failed in ' + name)
            checked += 1
        elif name.endswith('.html'):
            Parser(name).feed(path.read_text())
        elif name.endswith('.css'):
            for value in re.findall(r'url\(\s*[\'\"]?([^)\'\"]+)', path.read_text()):
                reference(value.strip(), name)

    def manifest_refs(value):
        if isinstance(value, dict):
            for item in value.values():
                manifest_refs(item)
        elif isinstance(value, list):
            for item in value:
                manifest_refs(item)
        elif isinstance(value, str) and re.match(r'^(?:\./)?(?:js|css|pages|vendor)/', value):
            reference(value, 'index.html')

    manifest_refs(json.loads((repo / 'api-map.json').read_text()))
    print(json.dumps({'javascript_files_checked': checked, 'asset_references_checked': len(refs), 'public_files': len(public), 'tracked_private_files': 0}))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print('CHECK FAILED: ' + str(error), file=sys.stderr)
        raise SystemExit(1)

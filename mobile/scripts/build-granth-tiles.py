"""Authoring only: python scripts/build-granth-tiles.py (requires Pillow built with libwebp 1.6.0).

Exports the wide Pustakalay Granth tile covers recorded as `granth-tile-*` in
assets/library-thumbnails/provenance.json, then stores each export hash there.
"""
from pathlib import Path
import hashlib
import json

from PIL import Image, features

assets = Path(__file__).resolve().parent.parent / 'assets'
folder = assets / 'library-thumbnails'
record = folder / 'provenance.json'
provenance = json.loads(record.read_text())

if features.version('webp') != '1.6.0':
    raise SystemExit(f"libwebp 1.6.0 is required for matching hashes, found {features.version('webp')}")

for name, asset in provenance['assets'].items():
    if not name.startswith('granth-tile-'):
        continue
    source = assets / asset['source']
    if hashlib.sha256(source.read_bytes()).hexdigest() != asset['sourceSha256']:
        raise SystemExit(f'{name}: source hash mismatch for {asset["source"]}')
    x, y, width, height = asset['crop']
    tile = Image.open(source).convert('RGB').crop((x, y, x + width, y + height))
    tile = tile.resize((asset['width'], asset['height']), Image.LANCZOS)
    target = folder / f'{name}.webp'
    tile.save(target, 'WEBP', quality=asset['quality'], method=6)
    asset['sha256'] = hashlib.sha256(target.read_bytes()).hexdigest()
    print(target.name, target.stat().st_size)

record.write_text(json.dumps(provenance, indent=2, ensure_ascii=False) + '\n')

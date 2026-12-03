#!/usr/bin/env python3
"""Unzip every model zip in model-uploads/ into src/assets/models/ (run from the repo root; the GitHub workflow does this).

  model-uploads/<category>/<name>.zip  ->  src/assets/models/<category>/<name>/...
  model-uploads/<name>.zip (no folder) ->  src/assets/models/other/<name>/...

Each zip that unzips fine is deleted (it stays in git history); a broken or unsafe zip is left where it is and reported.
Afterwards src/assets/models/index.json lists every model folder with its model files (glb/gltf/fbx/obj/dae/stl).
"""
import json
import os
import re
import shutil
import sys
import zipfile
from pathlib import Path, PurePosixPath

UPLOAD = Path('model-uploads')
OUT = Path('src/assets/models')
MODEL_EXT = ('.glb', '.gltf', '.fbx', '.obj', '.dae', '.stl')
JUNK_NAMES = {'.ds_store', 'thumbs.db', 'desktop.ini'}
MAX_TOTAL = 400 * 1024 * 1024  # uncompressed bytes per zip (zip-bomb guard)
MAX_FILE = 95 * 1024 * 1024  # GitHub refuses files over 100 MB


def slug(s: str) -> str:
    return re.sub(r'[^a-z0-9._-]+', '-', s.lower()).strip('-.') or 'model'


def safe_members(zf: zipfile.ZipFile):
    """(info, parts) for every real file in the zip; raises ValueError for an unsafe or too big zip."""
    items, total = [], 0
    for info in zf.infolist():
        if info.is_dir():
            continue
        name = info.filename.replace('\\', '/')
        p = PurePosixPath(name)
        if p.is_absolute() or '..' in p.parts or re.match(r'^[A-Za-z]:', name):
            raise ValueError(f'unsafe path in zip: {info.filename}')
        parts = p.parts
        if '__MACOSX' in parts or parts[-1].lower() in JUNK_NAMES or parts[-1].startswith('._'):
            continue
        if info.file_size > MAX_FILE:
            raise ValueError(f'{info.filename} is {info.file_size // 1048576} MB (limit 95 MB per file)')
        total += info.file_size
        if total > MAX_TOTAL:
            raise ValueError('zip is larger than 400 MB unzipped')
        items.append((info, parts))
    if not items:
        raise ValueError('zip has no files')
    # drop wrapper folders: one common top folder -> go inside it
    while all(len(p) > 1 for _, p in items) and len({p[0] for _, p in items}) == 1:
        items = [(i, p[1:]) for i, p in items]
    return items


def unzip_one(zpath: Path) -> Path:
    rel = zpath.relative_to(UPLOAD)
    category = slug(rel.parts[0]) if len(rel.parts) > 1 else 'other'
    dest = OUT / category / slug(zpath.stem)
    with zipfile.ZipFile(zpath) as zf:
        items = safe_members(zf)
        if dest.exists():
            shutil.rmtree(dest)  # re-upload of the same model replaces the old one
        for info, parts in items:
            target = (dest / Path(*parts)).resolve()
            if dest.resolve() not in target.parents:
                raise ValueError(f'unsafe path in zip: {info.filename}')
            target.parent.mkdir(parents=True, exist_ok=True)
            with zf.open(info) as src, open(target, 'wb') as out:
                shutil.copyfileobj(src, out)
    return dest


def write_index() -> None:
    models = []
    if OUT.exists():
        for cat in sorted(p for p in OUT.iterdir() if p.is_dir()):
            for m in sorted(p for p in cat.iterdir() if p.is_dir()):
                files = [f for f in m.rglob('*') if f.is_file()]
                entry = sorted(f.relative_to(OUT).as_posix() for f in files if f.suffix.lower() in MODEL_EXT)
                models.append({'category': cat.name, 'name': m.name, 'files': len(files), 'models': entry})
    text = json.dumps({'models': models}, indent=2) + '\n'
    idx = OUT / 'index.json'
    if not idx.exists() or idx.read_text() != text:
        OUT.mkdir(parents=True, exist_ok=True)
        idx.write_text(text)


def main() -> int:
    zips = sorted(p for p in UPLOAD.rglob('*') if p.is_file() and p.suffix.lower() == '.zip') if UPLOAD.exists() else []
    if not zips:
        print('No zip files in model-uploads/.')
        return 0
    failed = 0
    for z in zips:
        try:
            dest = unzip_one(z)
            n = sum(1 for f in dest.rglob('*') if f.is_file())
            print(f'OK   {z} -> {dest} ({n} files)')
            z.unlink()
        except (zipfile.BadZipFile, ValueError, OSError) as e:
            failed += 1
            print(f'::error file={z}::{z.name} could not be unzipped: {e}')
    write_index()
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())

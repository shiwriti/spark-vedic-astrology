"""Repack web/static/vendor/swisseph/swisseph.data with the ephemeris files in ephe/ (the ones the
Python engine uses), so the browser build computes identical positions and Delta-T.

The upstream swisseph-wasm bundle ships older DE431-based *.se1 files; ephe/ holds DE441-based ones.
Other bundled files (sefstars.txt, seleapsec.txt, seorbel.txt) are kept as-is. Idempotent.
Run: .venv/bin/python scripts/pack_ephe.py
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VENDOR = ROOT / "web" / "static" / "vendor" / "swisseph"
JS, DATA = VENDOR / "swisseph.js", VENDOR / "swisseph.data"
PAT = re.compile(r"loadPackage\(\{files:(\[.*?\]),remote_package_size:(\d+)\}\)")


def main() -> None:
    js = JS.read_text(encoding="utf-8")
    m = PAT.search(js)
    if not m:
        raise SystemExit("loadPackage metadata not found in swisseph.js")
    files = json.loads(re.sub(r"(\w+):", r'"\1":', m.group(1)))
    blob = DATA.read_bytes()
    if len(blob) != int(m.group(2)):
        raise SystemExit("swisseph.data size does not match its metadata")
    out, meta = bytearray(), []
    for f in files:
        name = f["filename"]
        local = ROOT / "ephe" / Path(name).name
        data = local.read_bytes() if name.endswith(".se1") and local.exists() else blob[f["start"]:f["end"]]
        meta.append(f'{{filename:"{name}",start:{len(out)},end:{len(out) + len(data)}}}')
        out += data
    DATA.write_bytes(bytes(out))
    JS.write_text(js[:m.start()] + f"loadPackage({{files:[{','.join(meta)}],remote_package_size:{len(out)}}})"
                  + js[m.end():], encoding="utf-8")
    print(f"packed {len(meta)} files, {len(out)} bytes")


if __name__ == "__main__":
    main()

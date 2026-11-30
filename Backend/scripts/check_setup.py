#!/usr/bin/env python3
"""Checks that the project is ready to run. Usage: python3 Backend/scripts/check_setup.py"""
import json, pathlib, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
ok = True


def line(good, text):
    global ok
    ok = ok and good
    print(("  OK   " if good else "  FIX  ") + text)


node = shutil.which("node")
if node:
    v = subprocess.run([node, "--version"], capture_output=True, text=True).stdout.strip()
    major, minor = (int(x) for x in v.lstrip("v").split(".")[:2])
    line((major, minor) >= (22, 5), f"Node.js {v} (needs 22.5 or newer)")
else:
    line(False, "Node.js is not installed")
for folder in ("Frontend", "Backend", "Database", "shared"):
    line((ROOT / folder).is_dir(), f"folder {folder}/")
line((ROOT / "Backend" / "server.js").is_file(), "Backend/server.js")
line((ROOT / "Frontend" / "index.html").is_file(), "Frontend/index.html")
try:
    c = json.loads((ROOT / "Database" / "data" / "content.json").read_text())
    line(True, "Database/data/content.json is valid")
    for p in c.get("photos", []):
        line((ROOT / "Database" / "assets" / "images" / p["src"]).is_file(), f"photo {p['src']}")
except Exception as e:  # noqa
    line(False, f"content.json problem: {e}")
line((ROOT / ".env").is_file() or True, ".env is optional (cp .env.example .env)")
print("\nAll good!  Start it with:  node Backend/server.js" if ok else "\nFix the lines marked FIX, then run this again.")
sys.exit(0 if ok else 1)

#!/usr/bin/env python3
"""Zips Database/data (content.json) and the songs list into Database/backup/.
Usage: python3 Backend/scripts/backup_database.py"""
import pathlib, time, zipfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "Database" / "data"
OUT = ROOT / "Database" / "backup"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    name = OUT / time.strftime("backup-%Y%m%d-%H%M%S.zip")
    n = 0
    with zipfile.ZipFile(name, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(SRC.glob("*")):
            if f.is_file() and f.suffix != ".key":   # the secret key is not backed up
                z.write(f, f.name)
                n += 1
    print(f"Saved {n} file(s) to {name.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

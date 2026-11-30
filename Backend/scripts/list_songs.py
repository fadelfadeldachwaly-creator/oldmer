#!/usr/bin/env python3
"""Prints every song found in Database/songs, grouped by folder.
Usage: python3 Backend/scripts/list_songs.py"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
SONGS = ROOT / "Database" / "songs"
AUDIO = {".mp3", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".wav", ".flac"}


def main():
    total = 0
    for folder in sorted(p for p in SONGS.iterdir() if p.is_dir() and not p.name.startswith(".")):
        files = sorted(f.name for f in folder.iterdir() if f.suffix.lower() in AUDIO)
        total += len(files)
        print(f"\n{folder.name}  ({len(files)})")
        for f in files:
            print("   -", f)
    print(f"\n{total} song(s) in total. Drop more files into the folders, they appear on the site by themselves.")


if __name__ == "__main__":
    main()

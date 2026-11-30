# Our Little World ♡

A private little website for two: one story timeline (chapters + special dates), memories, letters, music and the Fawzeyaa ghost theme.
No packages to install. Needs **Node.js 22.5 or newer**. Runs on **http://localhost:3013**.

## Start it
```bash
cd OurLittleWorld
node Backend/server.js        # or: npm start
```
Open http://localhost:3013. First time on a phone: type the password `jolita`, then **log in with your email** (only `fadel.dachwaly@icloud.com` and Jolene's email are allowed), choose a password, then draw your own pattern. After that only the pattern is needed, and it also tells the site who you are.
(Optional: `cp .env.example .env` if you want to change the port or the password.)

## Folders
| Folder | What is inside |
|---|---|
| `Frontend/` | `index.html`, `pages/` (one file per page), `components/`, `layouts/`, `styles/`, `scripts/` (small plain JS files), `cache-data/` (offline worker, download code, app manifest) |
| `Backend/` | `server.js` (port 3013) + `services/`, `utils/`, `config/`; Python tools in `scripts/` |
| `Database/` | `data/content.json` (all the texts), `passwords/` (accounts.json, patterns + PNGs), `data/people.json`, `data/notes.json`, `assets/images`, `assets/icons`, `songs/`, SQL placeholders |
| `shared/` | TypeScript types, constants and helpers |

## Log in and notes
- Only the two emails in `Database/data/people.json` can have an account (put Jolene's real email there, or set `JOLENE_EMAIL` in `.env`).
- Accounts and readable passwords: `Database/passwords/accounts.json`. Never upload `Database/passwords/`.
- There is no email checking: the only protection is that just the two allowed emails can sign up. If someone forgets their password, open `Database/passwords/accounts.json`, read it there, and tell them.
- **Notes** page: each person writes notes to the other and only sees the notes written TO them (`Database/data/notes.json`). The home page says "Hi Fadel" or "Hi Jolene".

## Pattern lock and offline
- Each person has their own pattern, saved in `Database/passwords/pattern-fadel.json` / `pattern-jolene.json` (readable) with a picture in `pattern-<name>.png`, and a light copy on each device so it also opens without internet. 5 wrong tries lock it for 30 seconds. Never upload `Database/passwords/`.
- **Settings** page: change the pattern, auto-lock (never / 1 / 5 / 15 / 30 minutes away), Fawzeyaa mode, ghost visits, calm mode (no animations), and **Download for offline**.
- Offline downloads are saved inside the app (browser Cache Storage, like downloads in a music app), not in her files or photos. The code is in `Frontend/cache-data/`. Needs `localhost` or an HTTPS site.

## Everyday jobs
- **Edit story, dates, birthdays, letters:** (`chapters`, `dates`, and `birthdays` e.g. `{"title":"Jolene's birthday","date":"2000-01-01"}`) `Database/data/content.json`
- **Add photos:** drop images into `Database/assets/images/`, they appear in Our Memories automatically
- **Add songs:** drop mp3 files into `Database/songs/<Amr Diab | Ramy Sabry | Tul8te | Random>/`
- `python3 Backend/scripts/check_setup.py` checks everything · `list_songs.py` lists songs · `backup_database.py` zips `Database/data`
- Tests: `npm test` · `python3 -m unittest discover -s Backend/tests/python`

## Going online
**Netlify:** see `DEPLOY-NETLIFY.md` (static site + one function + Netlify Blobs).
Other HTTPS host running Node: set `NODE_ENV=production` and `TRUST_PROXY=1` in `.env`.

## New in this version
- **Photo book** (Memories): one page per photo, the next page for its caption. Add photos/videos from the site (saved in `Database/assets/images/uploads`, details in `Database/data/gallery.json`). Captions of every photo can be edited in the site.
- **Date Idea**: both of you pick Where / When / What / Food privately, matches show when you both have picked (`Database/data/ideas.json`; options live in `content.json` → `dateIdeas`).
- **Home**: "Thinking of you ♡" one-tap note, "On this day" line, "Add to home screen" card.
- Jolene logs in with `jolenefaltas@gmail.com` (`Database/data/people.json`).
- **Colours** (Settings > Look & feel): Cream & Rose, Lavender, Sky, Mint, Sunset, Midnight, and the special **Winter** theme (falling snow, Christmas lights, a snowman who pops up).
# oldmer
# oldmer
# oldmer

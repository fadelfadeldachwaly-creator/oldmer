# Put Our Little World on Netlify

The site runs as: **static site** (`dist/`, built from `Frontend/` + photos + songs + icons) + **one function** (`netlify/functions/api.mjs`, the whole `/api`) + **Netlify Blobs** (everything you and Jolene save: accounts, patterns, notes, date ideas, letters, captions and uploaded photos). Nothing resets on refresh.

`node Backend/server.js` still works on your computer exactly as before.

## 1. Deploy from Git (not drag-and-drop)
Drag-and-drop skips `npm install`, so the function would not get `@netlify/blobs`.
1. Push this folder to a GitHub repo. It can be **private**; Netlify can read private repos. Do not commit `Database/passwords/` (already in `.gitignore`).
2. Netlify > **Add new site > Import from Git** > pick the repo.
3. Netlify reads `netlify.toml`: build `npm install && node Backend/scripts/build_netlify.js`, publish `dist`, functions `netlify/functions`. Click **Deploy**.

## 2. Check it works
Open the site, type the gate password, log in with your email, make a pattern, send a note. Then Netlify > your site > **Blobs**: you should see the stores `olw` and `olw-uploads`.

## 3. Only if you see "environment has not been configured to use Netlify Blobs"
Blobs normally configures itself inside a function. If not, add two variables in **Site configuration > Environment variables** and redeploy:
| Key | Value |
|---|---|
| `NETLIFY_SITE_ID` | Site configuration > General > Site ID |
| `NETLIFY_AUTH_TOKEN` | User settings > Applications > New access token |

The token is like a password for your Netlify account. Never paste it in chat or GitHub. If it leaks, revoke it and make a new one.

## Optional settings (same Environment variables page)
`GATE_PASSWORDS` (comma list, replaces the ones in `content.json`), `JOLENE_EMAIL`, `FADEL_EMAIL`, `SESSION_SECRET`.

## Things that are different online
- **Uploads are limited to about 4 MB per file** (a Netlify Function accepts ~6 MB). Big photos are shrunk by the browser automatically; videos only work if they are short and small.
- **Photos and songs that live in the folders** (`Database/assets/images`, `Database/songs`) are normal website files: they load fast, but anyone who knows an exact file URL could open it. The texts, letters, notes and uploaded photos are behind the gate. To add a photo or song: put it in the folder, commit, and Netlify redeploys.
- **Changing `Database/data/content.json`** (story, dates, gate password) also needs a commit/redeploy.
- Passwords are stored readable (your choice before). To read one: Netlify > Blobs > `olw` > `accounts`.
- Only two people write at once, so there is no locking; if you both save at the very same second, one save can win.

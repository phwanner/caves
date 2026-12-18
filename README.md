# caves.pwanner.com

Cave diving sites of the Riviera Maya: positions, access and cave maps.

Static site built with [Astro](https://astro.build), hosted on GitHub Pages (workflow in `.github/workflows/deploy.yml`).

## Structure

- `src/data/points.json` — every dived entrance shown on the home map (name, slug, position).
- `src/content/sites/<slug>.md` — one page per site. `type` is `cenote`, `system` or `underground`.
  A page appears on the map as a link when its slug matches a point.
- `public/maps/<slug>/` — cave map files for that page (PDF previews are `<name>.preview.jpg`).

## Local build

```
npm install
npm run build   # output in dist/
```

GitHub Pages: Settings → Pages → Source: GitHub Actions, custom domain `caves.pwanner.com` (CNAME `caves` → `phwanner.github.io` at Gandi).

The site is in pilot: pages carry `noindex` and `robots.txt` blocks crawlers until launch.

## Private content

A **Login** button in the header opens a user/password form. Once logged in (for the browser tab),
private content appears where it belongs: private markers on the main map (purple), a "Private notes"
block on the public page it relates to, private-only pages (`/private/?s=<slug>`) and a "Private" list on
`/sites`. Only the encrypted file `public/private/vault.json` is in the repository; the clear files stay in a
folder **outside** the repository.

To update it (needs a computer with Node.js 22 and git):

1. Keep the complete private folder outside the repository, one sub-folder per item. In each (all optional):
   - `link.txt`: slug of a public page (e.g. `aerolito`): the content is shown on that page when logged in;
   - `position.txt`: `lat, lng`: adds a private marker on the main map;
   - `access.txt`: access points of a private-only page, one per line: `label; lat, lng`;
   - `notes.txt`: plain text (blank line = new paragraph, URLs become links);
   - images (`.jpg`, `.png`; the file name is the caption).
   A sub-folder without `link.txt` becomes a private-only page.
2. From the repository root run:
   `CAVES_USER=<user> CAVES_PASS=<password> node scripts/build-private.mjs <private folder>`
3. Commit and push `public/private/vault.json`. GitHub Pages publishes it in a minute or two.

Each run replaces the whole vault, so always run it on the complete folder.

"Remember me" keeps the decryption key (never the password) in the browser until Logout. The script keeps the
vault's salt between runs so remembered logins survive content updates; when you change the password, they
stop working and people log in again. Set `CAVES_NEW_SALT=1` to force a new salt.

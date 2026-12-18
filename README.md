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

## Private section

`/private` shows an encrypted page that opens with a user and password. Only the encrypted file
`public/private/vault.json` is in the repository; the clear files stay in a folder **outside** the repository.

To update it (needs a computer with Node.js 22 and git):

1. Keep the complete private folder somewhere outside the repository. One sub-folder per section;
   in each: images (`.jpg`, `.png`; the file name is the caption), optional `notes.txt` (plain text) and
   optional `link.txt` (slug of the public page, e.g. `aerolito`).
2. From the repository root run:
   `CAVES_USER=<user> CAVES_PASS=<password> node scripts/build-private.mjs <private folder>`
3. Commit and push `public/private/vault.json`. GitHub Pages publishes it in a minute or two.

Each run replaces the whole vault, so always run it on the complete folder.

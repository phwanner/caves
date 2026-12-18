// Builds the encrypted private content: public/private/vault.json
//
// Usage (from the repository root):
//   CAVES_USER=... CAVES_PASS=... node scripts/build-private.mjs <private folder>
//
// The private folder must stay OUTSIDE the repository (it holds the clear files).
// One sub-folder per item. In each sub-folder (all files optional):
//   link.txt      slug of a PUBLIC page (e.g. aerolito): the content is shown on that page,
//                 in a "Private notes" block, only when logged in
//   position.txt  "lat, lng": adds a private marker on the main map (and makes a private-only
//                 page when there is no link.txt)
//   access.txt    access points, one per line: "label; lat, lng" (private-only pages)
//   notes.txt     plain text; blank line = new paragraph; URLs become links
//   *.jpg *.png   images, in file-name order (the file name is the caption)
// A sub-folder without link.txt becomes a private-only page, listed when logged in.
//
// Each run replaces the whole vault: always run it on the complete private folder.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, basename } from 'node:path';
import { webcrypto as crypto } from 'node:crypto';

const src = process.argv[2];
const user = process.env.CAVES_USER, pass = process.env.CAVES_PASS;
if (!src || !user || !pass) {
  console.error('Usage: CAVES_USER=... CAVES_PASS=... node scripts/build-private.mjs <private folder>');
  process.exit(1);
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const linkify = (s) => esc(s).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}">${u}</a>`);
const slugify = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim() : '');

const vault = { v: 2, points: [], extras: {}, pages: {} };
const folders = readdirSync(src).filter((d) => statSync(join(src, d)).isDirectory()).sort();
for (const name of folders) {
  const dir = join(src, name);
  let html = '';
  for (const para of read(join(dir, 'notes.txt')).split(/\n\s*\n/)) {
    if (para.trim()) html += `<p>${linkify(para.trim()).replace(/\n/g, '<br>')}</p>`;
  }
  const images = readdirSync(dir).filter((f) => MIME[extname(f).toLowerCase()]).sort();
  if (images.length) {
    html += '<div class="maps">';
    for (const f of images) {
      const uri = `data:${MIME[extname(f).toLowerCase()]};base64,${readFileSync(join(dir, f)).toString('base64')}`;
      const cap = esc(basename(f, extname(f)).replace(/[-_]+/g, ' '));
      html += `<figure class="map-card"><a class="thumb" href="${uri}" target="_blank"><img src="${uri}" alt="${cap}"></a><figcaption class="meta">${cap}</figcaption></figure>`;
    }
    html += '</div>';
  }

  const link = read(join(dir, 'link.txt'));
  const pos = read(join(dir, 'position.txt')).split(/[,\s]+/).filter(Boolean).map(Number);
  const hasPos = pos.length === 2 && pos.every(Number.isFinite);
  const access = read(join(dir, 'access.txt')).split('\n').map((l) => l.split(';')).filter((x) => x.length === 2)
    .map(([label, ll]) => { const [lat, lng] = ll.split(',').map(Number); return { label: label.trim(), lat, lng }; })
    .filter((a) => Number.isFinite(a.lat) && Number.isFinite(a.lng));
  const slug = link || slugify(name);
  if (link) vault.extras[link] = (vault.extras[link] || '') + html;
  else vault.pages[slug] = { name, ...(hasPos ? { lat: pos[0], lng: pos[1] } : {}), access, html };
  if (hasPos) vault.points.push({ slug, name, lat: pos[0], lng: pos[1], href: link ? `/sites/${link}` : `/private/?s=${slug}` });
}

const iter = 600000;
// Keep the salt of the existing vault so "Remember me" logins survive content updates
// (they stop working when the password changes, since the key no longer matches).
let salt = crypto.getRandomValues(new Uint8Array(16));
if (existsSync('public/private/vault.json') && !process.env.CAVES_NEW_SALT) {
  try { salt = Uint8Array.from(Buffer.from(JSON.parse(readFileSync('public/private/vault.json', 'utf8')).salt, 'base64')); } catch { /* keep the new salt */ }
}
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(`${user}:${pass}`), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(vault))));
const b = (u) => Buffer.from(u).toString('base64');
mkdirSync('public/private', { recursive: true });
writeFileSync('public/private/vault.json', JSON.stringify({ v: 2, iter, salt: b(salt), iv: b(iv), ct: b(ct) }));
console.log(`vault written: ${Object.keys(vault.extras).length} public pages with private notes, ${Object.keys(vault.pages).length} private pages, ${vault.points.length} private map points`);

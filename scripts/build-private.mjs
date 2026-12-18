// Builds the encrypted private section: public/private/vault.json
//
// Usage (from the repository root):
//   CAVES_USER=... CAVES_PASS=... node scripts/build-private.mjs <private folder>
//
// The private folder must stay OUTSIDE the repository (it holds the clear files).
// Each sub-folder is one section of the private page, shown in alphabetical order:
//   <private folder>/
//     Aerolito/
//       link.txt     optional: slug of the public page, e.g. aerolito
//       notes.txt    optional: plain text; blank line = new paragraph; URLs become links
//       *.jpg *.png  images, shown in file-name order (file name = caption)
//
// Rebuilding replaces the whole vault: always run it on the complete private folder.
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
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

let html = '';
const sections = readdirSync(src).filter((d) => statSync(join(src, d)).isDirectory()).sort();
for (const name of sections) {
  const dir = join(src, name);
  const slug = existsSync(join(dir, 'link.txt')) ? readFileSync(join(dir, 'link.txt'), 'utf8').trim() : '';
  html += slug ? `<h2><a href="/sites/${esc(slug)}">${esc(name)}</a></h2>` : `<h2>${esc(name)}</h2>`;
  if (existsSync(join(dir, 'notes.txt'))) {
    for (const para of readFileSync(join(dir, 'notes.txt'), 'utf8').split(/\n\s*\n/)) {
      if (para.trim()) html += `<p>${linkify(para.trim()).replace(/\n/g, '<br>')}</p>`;
    }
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
}

const iter = 600000;
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(`${user}:${pass}`), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(html)));
const b = (u) => Buffer.from(u).toString('base64');
mkdirSync('public/private', { recursive: true });
writeFileSync('public/private/vault.json', JSON.stringify({ v: 1, iter, salt: b(salt), iv: b(iv), ct: b(ct) }));
console.log(`vault written: ${sections.length} sections, ${Math.round(ct.length / 1024)} KB`);

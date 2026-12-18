// Private content: decrypted in the browser after login, kept for the browser tab (sessionStorage).
export interface Vault {
  v: 2;
  points: { slug: string; name: string; lat: number; lng: number; href: string }[];
  extras: Record<string, string>; // public page slug -> extra HTML shown on that page
  pages: Record<string, { name: string; lat?: number; lng?: number; access?: { label: string; lat: number; lng: number }[]; html: string }>; // private-only pages
}

const KEY = 'caves-vault';
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function getVault(): Vault | null {
  try {
    const s = sessionStorage.getItem(KEY);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

export async function login(user: string, pass: string): Promise<Vault> {
  const data = await (await fetch('/private/vault.json', { cache: 'no-store' })).json();
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(`${user}:${pass}`), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(data.salt), iterations: data.iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const text = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(data.iv) }, key, fromB64(data.ct)));
  const vault = JSON.parse(text) as Vault;
  try { sessionStorage.setItem(KEY, text); } catch { /* private browsing: works for this page only */ }
  return vault;
}

export function logout() {
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
}

// Browsers refuse to open data: URLs in a new tab: turn embedded images into blob: URLs and open them in a viewer.
export async function prepareImages(root: HTMLElement) {
  for (const a of root.querySelectorAll<HTMLAnchorElement>('a.thumb')) {
    if (!a.href.startsWith('data:')) continue;
    const url = URL.createObjectURL(await (await fetch(a.href)).blob());
    a.href = url;
    const img = a.querySelector('img');
    if (img) img.src = url;
    a.addEventListener('click', (ev) => { ev.preventDefault(); showImage(url); });
  }
}

function showImage(url: string) {
  let box = document.getElementById('lightbox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'lightbox';
    box.innerHTML = '<img alt="" /><p><a target="_blank" rel="noopener">Open in a new tab</a> · tap anywhere to close</p>';
    box.addEventListener('click', (ev) => { if ((ev.target as HTMLElement).tagName !== 'A') box!.hidden = true; });
    document.body.append(box);
  }
  box.querySelector('img')!.src = url;
  box.querySelector('a')!.href = url;
  box.hidden = false;
}

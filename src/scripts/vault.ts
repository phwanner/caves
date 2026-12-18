// Private content: decrypted in the browser after login, kept for the browser tab (sessionStorage).
export interface Vault {
  v: 2;
  points: { slug: string; name: string; lat: number; lng: number; href: string }[];
  extras: Record<string, string>; // public page slug -> extra HTML shown on that page
  pages: Record<string, { name: string; lat?: number; lng?: number; access?: { label: string; lat: number; lng: number }[]; html: string }>; // private-only pages
}

const KEY = 'caves-key';
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const toB64 = (u: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(u)));

// What is stored after login is the decryption key (never the password), so pages always show the latest vault.
// "Remember me" keeps it in localStorage (until logout); otherwise sessionStorage (until the tab is closed).
function stored(): { k: string; salt: string } | null {
  for (const st of [sessionStorage, localStorage]) {
    try { const s = st.getItem(KEY); if (s) return JSON.parse(s); } catch { /* storage unavailable */ }
  }
  return null;
}

async function fetchData() {
  return (await fetch('/private/vault.json', { cache: 'no-store' })).json();
}

async function open(key: CryptoKey, data: any): Promise<Vault> {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(data.iv) }, key, fromB64(data.ct));
  return JSON.parse(new TextDecoder().decode(plain));
}

let cache: Promise<Vault | null> | null = null;
export function loadVault(): Promise<Vault | null> {
  if (cache) return cache;
  cache = (async () => {
    const s = stored();
    if (!s) return null;
    try {
      const data = await fetchData();
      if (data.salt !== s.salt) { logout(); return null; } // password changed: log in again
      const key = await crypto.subtle.importKey('raw', fromB64(s.k), 'AES-GCM', false, ['decrypt']);
      return await open(key, data);
    } catch (e) {
      if ((e as Error)?.name === 'OperationError') logout(); // key no longer matches the vault
      return null;
    }
  })();
  return cache;
}

export async function login(user: string, pass: string, remember: boolean): Promise<Vault> {
  const data = await fetchData();
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(`${user}:${pass}`), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(data.salt), iterations: data.iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
  const vault = await open(key, data); // throws on a wrong user or password
  const entry = JSON.stringify({ k: toB64(await crypto.subtle.exportKey('raw', key)), salt: data.salt });
  logout();
  try { (remember ? localStorage : sessionStorage).setItem(KEY, entry); } catch { /* private browsing: this page only */ }
  cache = Promise.resolve(vault);
  return vault;
}

export function logout() {
  for (const st of [sessionStorage, localStorage]) { try { st.removeItem(KEY); st.removeItem('caves-vault'); } catch { /* ignore */ } }
  cache = null;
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

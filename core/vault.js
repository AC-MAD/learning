/**
 * Loads subject data. Published data is AES-GCM encrypted ({v,salt,iter,iv,ct}, base64);
 * the password is asked once per device, only the derived key is kept in localStorage.
 */
import { h } from './ui.js';
const KEY = 'learning_vault';
let memory = null; // key for this page load, if storage is blocked
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const to64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));

async function derive(pw, salt, iter) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(salt), iterations: iter }, base, 256));
}
async function open(box, raw) {
  const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(box.iv) }, k, un64(box.ct))));
}
export async function loadData(url, mount) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Datei ${url} fehlt (${res.status}).`);
  const box = await res.json();
  if (!box.ct) return box;
  try { const s = memory || JSON.parse(localStorage.getItem(KEY)); if (s?.salt === box.salt) return await open(box, un64(s.key)); } catch { /* ask again */ }
  return new Promise((done) => {
    const pw = h('input', { class: 't', type: 'password', id: 'pw', autocomplete: 'current-password' }), msg = h('p', { class: 'no-t', role: 'alert' }), go = h('button', { class: 'btn primary' }, 'Öffnen');
    mount.replaceChildren(h('form', { class: 'card', style: 'max-width:420px;margin:12vh auto', onsubmit: async (e) => {
      e.preventDefault(); go.disabled = true; go.textContent = 'Prüfe …';
      try {
        const raw = await derive(pw.value, box.salt, box.iter), data = await open(box, raw);
        memory = { salt: box.salt, key: to64(raw) };
        try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* private mode */ }
        done(data);
      } catch { msg.textContent = 'Das Passwort stimmt nicht.'; go.disabled = false; go.textContent = 'Öffnen'; pw.select(); }
    } }, h('h1', {}, 'Lernplattform'), h('label', { for: 'pw' }, 'Passwort (einmal pro Gerät)'), pw, msg, h('div', { class: 'row' }, go)));
    pw.focus();
  });
}

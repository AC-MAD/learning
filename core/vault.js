/**
 * Loads subject data. Published data is AES-GCM encrypted ({v,salt,iter,iv,ct}, base64);
 * the password is asked once per device, only the derived key is kept in localStorage.
 */
import { h } from './ui.js';
import { icon, subjectIcon } from './icons.js';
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
/** Reads a file without ever asking: null if it is missing, if this device has no key yet or the key does not fit. */
export async function readQuiet(url) {
  try { const res = await fetch(url), box = res.ok ? await res.json() : null; if (!box?.ct) return box; const s = memory || JSON.parse(localStorage.getItem(KEY)); return s?.salt === box.salt ? await open(box, un64(s.key)) : null; } catch { return null; }
}
export async function loadData(url, mount) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Datei ${url} fehlt (${res.status}).`);
  const box = await res.json();
  if (!box.ct) return box;
  try { const s = memory || JSON.parse(localStorage.getItem(KEY)); if (s?.salt === box.salt) return await open(box, un64(s.key)); } catch { /* ask again */ }
  return new Promise((done) => {
    const pw = h('input', { class: 't', type: 'password', id: 'pw', autocomplete: 'current-password', autocapitalize: 'off', spellcheck: 'false' }), msg = h('p', { class: 'no-t mark-l', role: 'alert' }), go = h('button', { class: 'btn primary big' }, 'Öffnen');
    const see = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Passwort zeigen', 'aria-pressed': 'false', onclick: () => { const on = pw.type === 'password'; pw.type = on ? 'text' : 'password'; see.setAttribute('aria-pressed', String(on)); pw.focus(); } }, icon('eye', 23));
    document.body.classList.add('focus');
    mount.replaceChildren(h('form', { class: 'card lock', onsubmit: async (e) => {
      e.preventDefault(); go.disabled = true; go.textContent = 'Prüfe …';
      try {
        const raw = await derive(pw.value, box.salt, box.iter), data = await open(box, raw);
        memory = { salt: box.salt, key: to64(raw) };
        try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { /* private mode */ }
        document.body.classList.remove('focus'); done(data);
      } catch { msg.replaceChildren(icon('alert', 20), 'Das Passwort stimmt nicht.'); go.disabled = false; go.textContent = 'Öffnen'; pw.select(); }
    } }, h('span', { class: 'mark' }, subjectIcon(document.body.dataset.subject || 'algo', 40)), h('h1', {}, 'Lernplattform'), h('p', { class: 'hint' }, 'Einmal pro Gerät, danach öffnen sich alle Fächer von selbst.'),
      h('label', { for: 'pw' }, 'Passwort'), h('div', { class: 'pw' }, pw, see), msg, go, h('a', { class: 'quiet', href: '../' }, icon('left', 20, 2.2), 'Zurück zu allen Fächern')));
    pw.focus();
  });
}

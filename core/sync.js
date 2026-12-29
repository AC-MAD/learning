/**
 * Keeps progress equal on all devices. Saving stays local and instant; this runs behind it.
 * Encrypted here with a key made from the site password, so the server never sees progress.
 * Meta per subject in localStorage `sync_<key>`: { salt, rev, ws, base, pending: { w, state } }.
 */
import { createStore } from './store.js';
import { merge, stable } from './merge.js';
import { API } from './sync-url.js';

const enc = new TextEncoder(), un64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const to64 = (b) => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const EMPTY = { version: 2, known: {}, miss: {}, runs: {}, mocks: [], attempts: [], mastery: {}, settings: {} };
const strip = (s) => { const c = JSON.parse(JSON.stringify(s)); if (c.settings) delete c.settings.theme; return c; };

let cached = null;
async function keyring() {
  let v; try { v = JSON.parse(localStorage.getItem('learning_vault')); } catch { return null; }
  if (!v?.key || !v.salt) return null;
  if (cached?.salt === v.salt) return cached;
  const base = await crypto.subtle.importKey('raw', un64(v.key), 'HKDF', false, ['deriveBits']);
  const part = (info) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode(info) }, base, 256);
  const aes = await crypto.subtle.importKey('raw', await part('learning-sync-data'), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return (cached = { salt: v.salt, aes, token: hex(await part('learning-sync-login')) });
}
/** Login of this device for the other small servers of the site; null as long as the password was not entered. */
export const loginToken = () => keyring().then((k) => k?.token || null, () => null);
async function seal(k, id, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return to64(iv) + '.' + to64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, k.aes, enc.encode(JSON.stringify(data))));
}
async function unseal(k, id, body) {
  const [iv, ct] = body.split('.');
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv), additionalData: enc.encode(id) }, k.aes, un64(ct))));
}
/** Same key for the shared desk and the photos (live.js): login, and text or bytes sealed for one id. Null as long as the password was not entered. */
export async function sealer() {
  const k = await keyring().catch(() => null); if (!k) return null;
  return { token: k.token, seal: (id, data) => seal(k, id, data), open: (id, body) => unseal(k, id, body),
    async sealBytes(id, bytes) { const iv = crypto.getRandomValues(new Uint8Array(12)); return to64(iv) + '.' + to64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, k.aes, bytes)); },
    async openBytes(id, body) { const [iv, ct] = body.split('.'); return crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv), additionalData: enc.encode(id) }, k.aes, un64(ct)); } };
}
async function call(k, path, put) {
  const body = put && JSON.stringify(put);
  const res = await fetch(API + path, { method: put ? 'PUT' : 'GET', headers: { Authorization: 'Bearer ' + k.token, ...(put ? { 'Content-Type': 'application/json' } : {}) }, body, keepalive: Boolean(body) && document.visibilityState === 'hidden' && body.length < 60000, signal: AbortSignal.timeout?.(15000) });
  if (!res.ok && res.status !== 409) throw new Error('sync ' + res.status);
  return { conflict: res.status === 409, ...(await res.json()) };
}

const metaKey = (id) => 'sync_' + id;
function readMeta(id, salt) {
  try { const m = JSON.parse(localStorage.getItem(metaKey(id))); if (m?.salt === salt && localStorage.getItem(id) !== null) return m; } catch { /* start fresh */ }
  return { salt, rev: 0, ws: [], base: null, pending: null };
}
function writeMeta(id, m) {
  try { localStorage.setItem(metaKey(id), JSON.stringify(m)); } catch { try { localStorage.removeItem(metaKey(id)); } catch { /* storage blocked */ } }
}

const lock = (name, fn) => (navigator.locks ? navigator.locks.request(name, fn) : fn());

/** One round for one subject. Returns true if this device learned something new from the server. */
async function run(store, k, pull) {
  const id = store.key; let m = readMeta(id, k.salt), changed = false;
  const take = async (doc) => { // everything after the await is one step: nothing can be saved in between
    const d = doc.body ? await unseal(k, id, doc.body) : { ws: [], state: EMPTY };
    const base = m.pending && d.ws.includes(m.pending.w) ? m.pending.state : m.base;
    store.load();
    const before = stable(store.state), next = merge(base, store.state, d.state);
    if (stable(next) !== before) { store.replace(next); changed = true; }
    m = { salt: k.salt, rev: doc.rev, ws: d.ws, base: d.state, pending: null }; writeMeta(id, m);
  };
  if (pull || !m.base || m.pending) await take(await call(k, '/v1/doc/' + id));
  for (let i = 0; i < 5; i++) {
    const state = strip(store.state);
    if (stable(state) === stable(strip(m.base))) return changed;
    const w = crypto.randomUUID(), ws = [...m.ws, w].slice(-20);
    const body = await seal(k, id, { v: 1, ws, state });
    m = { ...m, pending: { w, state } }; writeMeta(id, m); // if the answer gets lost, the next round still knows this arrived
    const res = await call(k, '/v1/doc/' + id, { rev: m.rev, body });
    if (res.conflict) { await take(res); continue; }
    m = { salt: k.salt, rev: res.rev, ws, base: state, pending: null }; writeMeta(id, m);
  }
  throw new Error('sync busy');
}
async function sync(store, pull) {
  const k = API && (await keyring()); if (!k) return false;
  return lock(metaKey(store.key), () => run(store, k, pull));
}

/** Subject page: load on start and return, send shortly after each change. Resolves after the first round (at most 2 s). */
export function attachSync(store, onChange) {
  if (!API) return Promise.resolve();
  let timer = 0, started = false;
  const go = (pull) => { clearTimeout(timer); timer = 0; return sync(store, pull).then((c) => { if (c && started) onChange?.(); }, () => {}); };
  store.onSave(() => { clearTimeout(timer); timer = setTimeout(() => go(false), 1500); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { store.load(); go(true); } else if (timer) go(false); });
  addEventListener('online', () => go(true));
  const first = go(true);
  return Promise.race([first, new Promise((r) => setTimeout(r, navigator.onLine === false ? 0 : 2000))]).then(() => { started = true; });
}

/** Start page: all subjects at once. Returns { state: 'off'|'locked'|'ok'|'fail', changed }. */
const stores = new Map();
export async function syncAll(ids) {
  if (!API) return { state: 'off', changed: false };
  const k = await keyring().catch(() => null); if (!k) return { state: 'locked', changed: false };
  try {
    const { docs } = await call(k, '/v1/docs');
    const out = await Promise.all(ids.map((id) => {
      if (!stores.has(id)) stores.set(id, createStore(id));
      const s = stores.get(id), m = readMeta(id, k.salt); s.load();
      if (m.base && !m.pending && m.rev === (docs[id] || 0) && stable(strip(s.state)) === stable(strip(m.base))) return false;
      return sync(s, true);
    }));
    return { state: 'ok', changed: out.includes(true) };
  } catch { return { state: 'fail', changed: false }; }
}

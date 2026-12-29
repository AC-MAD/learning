/**
 * Photos and speech for the assistant: makes them small on this device before anything is sent.
 * shrink(file) -> { blob, w, h } to show and store, strips(blobs) -> data URLs for the server, listen(...) -> one recording,
 * keep: small notes that survive a reload (a chosen photo when iOS throws the page away behind the camera).
 */
export class MediaTrouble extends Error { constructor(kind) { super(kind); this.kind = kind; } } // pic, mic, silent

/* ---------- photos ---------- */
export const MANY = 4;
const SIDE = 2000, BYTES = 900000, CHARS = 2750000; // longest side, size of one photo, all pictures of one question as text
const url64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });

/** The browser's own decoder: turns the picture as the camera meant it and reads HEIC where the device can. */
async function withImage(blob, fn) {
  const url = URL.createObjectURL(blob), img = new Image();
  try { await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; }); if (!img.naturalWidth) throw 0; return await fn(img); }
  catch { throw new MediaTrouble('pic'); } finally { URL.revokeObjectURL(url); }
}
async function jpeg(img, side, q) {
  const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => { c.toBlob(ok, 'image/jpeg', q); }), out = { blob, w: c.width, h: c.height }; c.width = c.height = 0; // iOS gives canvas memory back only like this
  if (!blob) throw 0; return out;
}
/** Sharp enough to read, small enough for a phone on the way: first less quality, then fewer pixels. */
const fit = (blob, max) => withImage(blob, async (img) => {
  let out = null; for (const [side, q] of [[SIDE, 0.82], [SIDE, 0.7], [SIDE, 0.58], [1700, 0.6], [1400, 0.6], [1150, 0.55], [900, 0.5]]) { out = await jpeg(img, side, q); if (out.blob.size <= max) break; }
  return out;
});
export const shrink = (file) => fit(file, BYTES);
/** How many strips: the model sees every picture equally small, so a whole page would lose the small writing (measured in server-tutor/TEST.md). */
export const cuts = (w, h, photos) => (Math.max(w, h) < 1000 || photos > 3 ? 1 : photos === 3 ? 2 : h > w ? 3 : 2);
/** Strip i of k with 10 % overlap: [top, height] */
export const strip = (i, k, h) => { const a = Math.max(0, Math.round((i - 0.1) * h / k)), b = Math.min(h, Math.round((i + 1.1) * h / k)); return k === 1 ? [0, h] : [a, b - a]; };
/** Photos of one question for /v1/ask, cut across from top to bottom, photo after photo, together never more than the server takes. */
export async function strips(blobs) {
  let out = []; for (const q of [0.8, 0.68, 0.56, 0.44, 0.32]) {
    out = []; for (const b of blobs) await withImage(b, async (img) => {
      const f = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * f), h = Math.round(img.naturalHeight * f), k = cuts(w, h, blobs.length);
      for (let i = 0; i < k; i++) { const [y, sh] = strip(i, k, h), c = document.createElement('canvas'); c.width = w; c.height = sh; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, y / f, img.naturalWidth, sh / f, 0, 0, w, sh); const p = await new Promise((ok) => { c.toBlob(ok, 'image/jpeg', q); }); c.width = c.height = 0; if (!p) throw 0; out.push(await url64(p)); }
    });
    if (out.reduce((n, x) => n + x.length, 0) <= CHARS) break;
  }
  return out;
}

/* ---------- speech ---------- */
export const LONGEST = 60; // more is too much work for the free plan of the server
const RATE = 16000;
/** Mono, 16 kHz, 16 bit. Every new value is the mean of the old ones it covers. */
function wav(buf) {
  const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i)), step = buf.sampleRate / RATE, n = Math.min(Math.floor(buf.length / step), RATE * LONGEST), v = new DataView(new ArrayBuffer(44 + n * 2)); let peak = 0;
  const word = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); word(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * step), b = Math.max(a + 1, Math.min(buf.length, Math.floor((i + 1) * step))); let s = 0; for (const c of chans) for (let k = a; k < b; k++) s += c[k];
    s = Math.max(-1, Math.min(1, s / ((b - a) * chans.length))); peak = Math.max(peak, Math.abs(s)); v.setInt16(44 + i * 2, s * 32767, true);
  }
  if (n < RATE * 0.4 || peak < 0.012) throw new MediaTrouble('silent'); return new Uint8Array(v.buffer);
}
async function toWav(blob) {
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext; let buf; // only decodes: needs no tap and is never "suspended"
  try { buf = await new C(1, 1, 44100).decodeAudioData(await blob.arrayBuffer()); } catch { throw new MediaTrouble('silent'); }
  return (await url64(new Blob([wav(buf)]))).split(',')[1];
}
/**
 * Starts recording; call it directly in the tap. tick(seconds) every second, full() when the time is over or the device ends it.
 * stop() -> WAV as base64, cancel() throws it away. The microphone is always given back.
 */
export async function listen({ tick, full }) {
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { throw new MediaTrouble('mic'); }
  const free = () => { clearInterval(beat); document.removeEventListener('visibilitychange', hid); stream.getTracks().forEach((t) => t.stop()); }, parts = []; let rec, beat = 0;
  const over = () => { if (rec?.state === 'recording') full?.(); }, hid = () => { if (document.hidden) over(); };
  try {
    rec = new MediaRecorder(stream, { audioBitsPerSecond: 64000 }); rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const ended = new Promise((ok) => { rec.onstop = ok; rec.onerror = ok; }), began = performance.now(); rec.start(); tick?.(0); // in one piece: iOS does not always read its own pieces again
    beat = setInterval(() => { const s = Math.floor((performance.now() - began) / 1000); if (s >= LONGEST) over(); else tick?.(s); }, 250);
    stream.getTracks().forEach((t) => t.addEventListener('ended', over)); document.addEventListener('visibilitychange', hid);
    const end = async () => { if (rec.state !== 'inactive') { rec.stop(); await Promise.race([ended, new Promise((r) => { setTimeout(r, 3000); })]); } free(); };
    return { async stop() { await end(); return toWav(new Blob(parts, { type: rec.mimeType || 'audio/mp4' })); }, cancel: end };
  } catch { free(); throw new MediaTrouble('mic'); }
}

/* ---------- notes that survive a reload: on this device only, never part of a backup ---------- */
let base = null;
const open = () => (base ||= new Promise((ok, no) => { const r = indexedDB.open('lern-ask', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ok(r.result); r.onerror = no; }));
const run = async (mode, fn) => { try { const s = (await open()).transaction('k', mode).objectStore('k'), r = fn(s); return await new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = no; }); } catch { return null; } };
export const keep = { get: (k) => run('readonly', (s) => s.get(k)), set: (k, v) => run('readwrite', (s) => s.put(v, k)), del: (k) => run('readwrite', (s) => s.delete(k)) };

/**
 * The shared desk of the owner's devices (contract tasks/assistent.md, 3.4 and 4.3): which task is open where, open questions, photos.
 * Everything is sealed here with the key of sync.js; the server only sees who wrote when. Without the room every device works alone.
 */
import { TUTOR } from './tutor-url.js';

/** OPEN: a task is open here and nobody else is there yet. Shorter than the 6 s after which a phone answers by itself, so the first photo of the day also lands here. */
const FAST = 2500, OPEN = 4000, SLOW = 8000, DEAD = 30000, AGAIN = 60000, PICS = 24;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
function mine() {
  try { let d = localStorage.getItem('sync_dev'); if (!/^[a-z0-9]{8,24}$/.test(d || '')) { d = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => (x % 36).toString(36)).join(''); localStorage.setItem('sync_dev', d); } return d; }
  catch { return (mine.id ||= [...crypto.getRandomValues(new Uint8Array(16))].map((x) => (x % 36).toString(36)).join('')); }
}

/**
 * box: sealer() of sync.js. desk(): what is open here or null. news(items, now): changed questions, called after every round, also without news.
 * busy(): something runs here, so look more often. change(): others or their desk changed.
 */
export function createRoom({ box, desk = () => null, news, busy = () => false, change = () => {} }) {
  const me = mine(), pics = new Map(), none = new Set(), loading = new Map();
  let since = 0, up = null, misses = 0, others = 0, theirs = null, timer = 0, more = false, on = false, turn = null, sent = null, sentAt = 0;
  try { since = Number(localStorage.getItem('sync_live')) || 0; } catch { /* storage blocked */ }

  async function call(path, { method = 'GET', body, ms = 8000, keepalive = false } = {}) {
    const res = await fetch(TUTOR + path, { method, keepalive, headers: { Authorization: 'Bearer ' + box.token, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout?.(ms) });
    if (!res.ok && res.status !== 409 && res.status !== 404) throw new Error('room ' + res.status);
    return { status: res.status, ...(await res.json().catch(() => ({}))) };
  }
  const must = async (...a) => { const r = await call(...a); if (r.status !== 200) throw new Error('room ' + r.status); return r; };

  /** Tells the others what is open here: when it changed, and now and then so that it stays fresh. */
  async function show() {
    const d = desk(), text = d ? JSON.stringify(d) : null; if (text === sent && (!text || performance.now() - sentAt < AGAIN)) return;
    await must('/v1/live/desk', { method: 'PUT', body: { dev: me, body: d ? await box.seal('desk:' + me, d) : null } }); sent = text; sentAt = performance.now();
  }
  const read = async (id, body) => { try { return body ? await box.open(id, body) : null; } catch { return null; } };
  async function round() {
    try {
      await show(); let r = await must(`/v1/live?me=${me}&since=${since}`); if (r.seq < since) { since = 0; r = await must(`/v1/live?me=${me}&since=0`); } // the room started over
      const list = []; for (const it of r.items || []) { const body = await read(it.id, it.body); if (body) list.push({ ...it, body, answer: await read(it.id + ':a', it.answer) }); }
      const d = r.desk ? await read('desk:' + r.desk.dev, r.desk.body) : null, was = `${others}|${theirs?.t}|${theirs?.topic}|${up}`;
      if (sent && r.mine === false) { sent = null; await show(); } more = Boolean(r.more);
      since = r.seq; up = true; misses = 0; others = r.others || 0; theirs = d && { ...d, t: r.desk.t }; if (was !== `${others}|${theirs?.t}|${theirs?.topic}|true`) change();
      await news(list, r.now);
    } catch (e) { if (!/^room|fetch|network|load|abort|time/i.test(e.message)) console.warn('live:', e.message); more = false; if (++misses > 1 || !up) { const was = up; up = false; others = 0; theirs = null; if (was !== false) change(); } await news([], Date.now()); } // one lost round on the way is no reason to forget the other device
  }
  function plan() { clearTimeout(timer); if (on && !document.hidden) timer = setTimeout(poll, more ? 0 : misses > 3 ? DEAD : misses > 1 ? SLOW : others || busy() ? FAST : sent ? OPEN : SLOW); }
  /** One round at a time; a second wish waits for the running one and then starts its own. */
  let next = null;
  function poll() {
    clearTimeout(timer); if (!on || document.hidden || navigator.onLine === false) return Promise.resolve();
    if (turn) return (next ||= turn.then(() => { next = null; return poll(); }));
    return (turn = round().finally(() => { turn = null; plan(); }));
  }

  /* ---------- photos ---------- */
  function hold(id, blob) { if (pics.has(id)) return pics.get(id); pics.set(id, { blob, url: URL.createObjectURL(blob) }); if (pics.size > PICS) { const [old, p] = pics.entries().next().value; pics.delete(old); URL.revokeObjectURL(p.url); } return pics.get(id); }
  async function fetchPic(id) {
    if (pics.has(id)) return pics.get(id); if (none.has(id)) return null;
    if (!loading.has(id)) loading.set(id, (async () => { const r = await call('/v1/pic/' + id, { ms: 40000 }); if (r.status !== 200 || !r.body) { none.add(id); return null; } return hold(id, new Blob([await box.openBytes(id, r.body)], { type: 'image/jpeg' })); })().finally(() => loading.delete(id)));
    return loading.get(id);
  }

  const wake = () => { if (document.hidden) clearTimeout(timer); else poll(); };
  const room = {
    me, poll, get up() { return up; }, get others() { return others; }, get desk() { return theirs; },
    start() { if (on || !TUTOR) return; on = true; document.addEventListener('visibilitychange', wake); addEventListener('online', wake); addEventListener('pageshow', (e) => { if (e.persisted) { sent = null; poll(); } });
      addEventListener('pagehide', () => { if (sent) { call('/v1/live/desk', { method: 'PUT', keepalive: true, body: { dev: me, body: null } }).catch(() => {}); sent = null; } }); return poll(); },
    /** Something opened or closed here: tell it soon, not only in the next round. */
    nudge() { clearTimeout(timer); if (on && !document.hidden) timer = setTimeout(poll, 350); },
    /** Everything up to here is done with; the next start of a page begins there. */
    mark() { try { localStorage.setItem('sync_live', String(since)); } catch { /* storage blocked */ } },
    async post(id, body) { await must('/v1/live/item', { method: 'POST', body: { id, dev: me, body: await box.seal(id, body) } }); },
    async take(id) { const r = await call(`/v1/live/item/${id}/take`, { method: 'POST', body: { dev: me } }); return r.status === 200 && r.ok !== false; },
    /** 'ok', 'lost' (another device has it now) or 'down' */
    async tell(id, what, body) { try { const r = await call(`/v1/live/item/${id}/${what}`, { method: 'POST', body: { dev: me, ...body } }); return r.status === 200 ? 'ok' : r.status === 409 ? 'lost' : 'down'; } catch { return 'down'; } },
    step: (id, step) => room.tell(id, 'step', { step }), fail: (id, step) => room.tell(id, 'fail', { step }),
    async done(id, answer) { const body = await box.seal(id + ':a', answer); return room.tell(id, 'done', { body }); },
    hold, url: (id) => pics.get(id)?.url || null, pic: (id) => fetchPic(id).catch(() => null),
    /** Sends a photo; one more try, because a phone changes between Wi-Fi and mobile data. */
    async putPic(id, blob) { hold(id, blob); const body = await box.sealBytes(id, await blob.arrayBuffer()), go = () => must('/v1/pic/' + id, { method: 'PUT', body: { body }, ms: 45000 }); try { await go(); } catch { await wait(800); await go(); } },
  };
  return room;
}

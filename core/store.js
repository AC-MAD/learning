/**
 * Per-subject localStorage store with safe legacy migration,
 * mastery tracking, attempt logs, mock history, and JSON file export/import.
 */
import { talks } from './merge.js';

const DEFAULT_DATA = () => ({
  version: 2,
  known: {},       // protocol item id -> boolean
  miss: {},        // typeId -> open error count (compatible with legacy algo)
  runs: {},        // typeId -> { n, ok } (compatible with legacy algo)
  mocks: [],       // [{ t, label, got, max, byType, durationSec }]
  attempts: [],    // [{ t, type, mode, seed, got, max, ok, firstError }]
  q: {},           // quick question -> { t, ok, sure, days: different days answered right, day }
  mastery: {},     // typeId -> { soloWins: [{ t, seed }], lastReview, intervalIdx, nextDue }
  chat: {},        // typeId -> last messages with the tutor [{ t, role, text }]
  chatAt: {},      // typeId -> when that talk was last cleared
  settings: { theme: 'auto' },
});

/**
 * Open a namespaced store. Preserves any existing legacy keys (e.g. `algodat_v1`).
 * @param {string} key localStorage key
 */
export function createStore(key) {
  let state = DEFAULT_DATA();
  const listeners = [];

  function load() {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          state = {
            ...DEFAULT_DATA(),
            ...parsed,
            known: { ...(parsed.known || {}) },
            miss: { ...(parsed.miss || {}) },
            runs: { ...(parsed.runs || {}) },
            mocks: Array.isArray(parsed.mocks) ? parsed.mocks : [],
            attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
            q: { ...(parsed.q || {}) },
            mastery: { ...(parsed.mastery || {}) },
            chat: { ...(parsed.chat || {}) },
            chatAt: { ...(parsed.chatAt || {}) },
            settings: { theme: 'auto', ...(parsed.settings || {}) },
          };
        }
      }
    } catch {
      // Keep default state if storage is unavailable or corrupted
    }
    return state;
  }

  function write() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore quota / privacy errors
    }
  }

  function save() {
    write();
    listeners.forEach(fn => fn());
  }

  /** Take over a state merged by the sync. */
  function replace(next) {
    state = { ...DEFAULT_DATA(), ...next, settings: { theme: 'auto', ...(next.settings || {}) } };
    write();
  }

  load();
  // Another tab saved: follow it, otherwise the next save here would undo it.
  globalThis.addEventListener?.('storage', e => { if (e.key === key) load(); });

  function recordAttempt({ type, mode = 'solo', seed = null, got = 0, max = 1, ok = null, firstError = null, min = null, now = Date.now() }) {
    const passed = ok !== null ? Boolean(ok) : (max > 0 ? got >= max * 0.8 : false);
    const r = state.runs[type] || { n: 0, ok: 0 };
    r.n += 1;
    if (passed) r.ok += 1;
    state.runs[type] = r;

    state.miss[type] = passed
      ? Math.max(0, (state.miss[type] || 0) - 1)
      : (state.miss[type] || 0) + 1;

    state.attempts.push({ t: now, type, mode, seed, got, max, ok: passed, firstError: passed ? null : firstError, ...(min ? { min: Math.round(Math.min(45, Math.max(0.5, min)) * 10) / 10 } : {}) });
    if (state.attempts.length > 600) state.attempts = state.attempts.slice(-600);

    const m = state.mastery[type] || { soloWins: [], lastReview: 0, intervalIdx: 0, nextDue: 0 };
    const sameDay = m.lastReview && new Date(m.lastReview).toDateString() === new Date(now).toDateString();
    m.lastReview = now;
    if (passed) {
      m.intervalIdx = sameDay && m.intervalIdx > 0 ? m.intervalIdx : Math.min(4, (m.intervalIdx || 0) + 1);
      if (mode === 'solo' || mode === 'mixed' || mode === 'mock') {
        const seedKey = seed != null ? String(seed) : `t:${now}`;
        if (!m.soloWins.some(w => String(w.seed) === seedKey)) {
          m.soloWins.push({ t: now, seed: seedKey });
        }
      }
    } else {
      m.intervalIdx = 0;
    }
    state.mastery[type] = m;
    save();
    return passed;
  }

  function setNextDue(type, ts) {
    const m = state.mastery[type] || { soloWins: [], lastReview: 0, intervalIdx: 0, nextDue: 0 };
    m.nextDue = ts;
    state.mastery[type] = m;
    save();
  }

  function recordMock(entry) {
    state.mocks.push({ t: Date.now(), ...entry });
    save();
  }

  function toggleKnown(itemId) {
    state.known[itemId] = !state.known[itemId];
    save();
    return state.known[itemId];
  }

  /** Answer to a quick question. Only a right answer that was not a guess counts for its day; a wrong one starts over. */
  function setQuick(id, ok, sure = true, now = Date.now()) {
    const o = state.q[id] || { days: 0, day: '' }, d = new Date(now), day = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    state.q[id] = { t: now, ok: Boolean(ok), sure: Boolean(sure), days: !ok ? 0 : sure && o.day !== day ? (o.days || 0) + 1 : o.days || 0, day: ok && sure ? day : o.day || '' };
    save();
  }

  /** Question and answer of the tutor belong together and are saved at once. */
  function addChat(id, question, answer, asked = Date.now()) {
    const t = Math.max(asked, (state.chatAt[id] || 0) + 1, (state.chat[id]?.at(-1)?.t || 0) + 1);
    const list = [...(state.chat[id] || []), { t, role: 'user', text: question }, { t: Math.max(Date.now(), t + 1), role: 'assistant', text: answer }];
    Object.assign(state, talks({ chat: { ...state.chat, [id]: list }, chatAt: state.chatAt }));
    save();
  }

  function clearChat(id) {
    state.chatAt[id] = Math.max(Date.now(), state.chat[id]?.at(-1)?.t || 0);
    delete state.chat[id];
    save();
  }

  function setSetting(name, value) {
    state.settings[name] = value;
    save();
  }

  function getTheme() {
    return state.settings?.theme || 'auto';
  }

  function exportJson() {
    return JSON.stringify({ key, exportedAt: new Date().toISOString(), data: state }, null, 2);
  }

  function exportToFile(filename) {
    const blob = new Blob([exportJson()], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || `${key}-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importFromFile(file) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const payload = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (!payload || typeof payload !== 'object' || (!payload.runs && !payload.known && !payload.mastery)) {
      throw new Error('Ungültige Backup-Datei.');
    }
    state = {
      ...DEFAULT_DATA(),
      ...payload,
      known: { ...(payload.known || {}) },
      miss: { ...(payload.miss || {}) },
      runs: { ...(payload.runs || {}) },
      mocks: Array.isArray(payload.mocks) ? payload.mocks : [],
      attempts: Array.isArray(payload.attempts) ? payload.attempts : [],
      q: { ...(payload.q || {}) },
      mastery: { ...(payload.mastery || {}) },
      chat: { ...(payload.chat || {}) },
      chatAt: { ...(payload.chatAt || {}) },
      settings: { theme: 'auto', ...(state.settings || {}), ...(payload.settings || {}) },
    };
    save();
    return state;
  }

  function resetProgress() {
    const settings = { ...state.settings };
    state = DEFAULT_DATA();
    state.settings = settings;
    save();
  }

  return {
    key,
    get state() { return state; },
    load,
    save,
    replace,
    onSave: fn => listeners.push(fn),
    recordAttempt,
    setNextDue,
    recordMock,
    toggleKnown,
    setQuick,
    addChat,
    clearChat,
    setSetting,
    getTheme,
    exportJson,
    exportToFile,
    importFromFile,
    resetProgress,
  };
}

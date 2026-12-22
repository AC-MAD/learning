/**
 * Study plan across all subjects. Pure: same input, same plan.
 * Every day each 45-minute block goes to the subject with the most open work per remaining day.
 * Up to 2 days before an exam that exam comes first.
 */
export const NEED = { algo: 420, mathe: 560, bwl: 420, marketing: 420, logistik: 450, rechner: 400, winfo: 400 }; // minutes, weak subjects more
export const BLOCK = 45;
/** Day table for this exam season: subjects in order, optional advice. More hours than listed are filled by need. */
const L = 'logistik', M = 'marketing', B = 'bwl', A = 'mathe', R = 'rechner', W = 'winfo';
export const TABLE = {
  '12-23': [[L, M, A, B]], '12-24': [[A, L], 'Bis 15 Uhr, dann ist Weihnachten.'], '12-25': [[M, B], 'Nur zwei Blöcke. Mehr muss heute nicht.'], '12-26': [[L, B, A, R]], '12-27': [[M, L, W, A]],
  '12-28': [[L, L, B, R, A], 'Logistik: eine Probeklausur mit Uhr und danach die Korrektur.'], '12-29': [[M, B, R, W, A]], '12-30': [[M, M, L, W, R], 'Marketing: eine Probeklausur mit Uhr und danach die Korrektur.'], '12-31': [[B, B, A], 'BWL: eine Probeklausur mit Korrektur. Ab 16 Uhr frei.'],
  '01-01': [[L, M, W], 'Ab mittags. Danach für den 4. Januar nichts Neues mehr anfangen.'], '01-02': [[B, M, L, L, M], 'Generalprobe: drei Probeklausuren zu je 60 Minuten mit Pausen, danach nur korrigieren.'], '01-03': [[B, L, M, B], 'Nur verlorene Punkte und wacklige Karten. A5-Blatt fertig schreiben, Tasche packen, um 18 Uhr Schluss.'],
  '01-04': [[]], '01-05': [[R, R, W, W], 'Je eine Probeklausur für Rechnerarchitektur und Wirtschaftsinformatik, dann die Fehler.'], '01-06': [[A, A], 'Nach den Klausuren erst eine lange Pause, dann Mathe.'], '01-07': [[A, A, A, A], 'Eine Probeklausur mit 90 Minuten, danach nur die eigenen Fehler. Um 18 Uhr Schluss.'], '01-08': [[]],
};
const DAY = 864e5, day0 = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const left = (date, t) => Math.round((new Date(date + 'T00:00') - day0(t)) / DAY);

/** Rough minutes already spent, from saved attempts and mock exams. */
export function minutesDone(st, before = Infinity) {
  const a = (st?.attempts || []).filter((x) => (x.t || 0) < before), cards = a.filter((x) => /^(card|drill):/.test(String(x.type))).length;
  return (a.length - cards) * 6 + cards + (st?.mocks || []).filter((m) => (m.t || 0) < before).reduce((s, m) => s + Math.round((m.durationSec || 0) / 60), 0);
}
/** @returns {{date:Date, blocks:{id:string,n:number}[], exams:string[]}[]} one entry per day until the last exam */
export function plan(subjects, states, perDay = 4, now = Date.now()) {
  const start = day0(now), rest = Object.fromEntries(subjects.map((s) => [s.id, Math.max(BLOCK, (NEED[s.id] || 400) - minutesDone(states[s.id], +start))])), out = [];
  const last = Math.max(...subjects.map((s) => left(s.date, now)));
  for (let i = 0; i <= last; i++) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), open = subjects.map((s) => ({ s, d: left(s.date, +date) })), exams = open.filter((x) => x.d === 0).map((x) => x.s.id), cnt = {};
    const ahead = open.filter((x) => x.d > 0); if (!ahead.length) { out.push({ date, blocks: [], exams }); continue; }
    const key = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, row = date >= new Date(2026, 11, 23) && date <= new Date(2027, 0, 8) ? TABLE[key] : null;
    if (row && row[0].every((id) => ahead.some((x) => x.s.id === id))) { const list = perDay < 4 ? row[0].slice(0, perDay) : row[0]; for (const id of list) { cnt[id] = (cnt[id] || 0) + 1; rest[id] = Math.max(5, rest[id] - BLOCK); }
      for (let b = list.length; row[0].length >= 4 && b < perDay; b++) { const p = ahead.filter((x) => (cnt[x.s.id] || 0) < 3).sort((a, c) => rest[c.s.id] / c.d - rest[a.s.id] / a.d || a.d - c.d)[0]; if (!p) break; cnt[p.s.id] = (cnt[p.s.id] || 0) + 1; rest[p.s.id] = Math.max(5, rest[p.s.id] - BLOCK); }
      out.push({ date, exams, blocks: Object.entries(cnt).map(([id, n]) => ({ id, n })), note: row[1] }); continue; }
    const soon = Math.min(...ahead.map((x) => x.d)), pool = soon <= 2 ? ahead.filter((x) => x.d === soon) : ahead, size = exams.length ? Math.min(2, perDay) : perDay;
    for (let b = 0; b < size; b++) {
      const cap = Math.max(2, Math.ceil(size / pool.length));
      const pick = pool.filter((x) => (cnt[x.s.id] || 0) < cap).sort((a, c) => rest[c.s.id] / c.d - rest[a.s.id] / a.d || a.d - c.d)[0] || pool[0];
      cnt[pick.s.id] = (cnt[pick.s.id] || 0) + 1; rest[pick.s.id] = Math.max(5, rest[pick.s.id] - BLOCK);
    }
    out.push({ date, exams, blocks: Object.entries(cnt).map(([id, n]) => ({ id, n })) });
  }
  return out;
}
/** What to do in the blocks of one subject today. */
export function advice(daysLeft, done, n) {
  if (daysLeft <= 2) return n > 1 ? 'Eine Probeklausur unter Zeit, danach nur die Aufgaben mit verlorenen Punkten.' : 'Eine alte Klausur auf Papier lösen und ehrlich korrigieren.';
  if (done < 45) return 'Öffne das Fach und drück auf „Los geht’s“. Es führt dich durch das wichtigste Thema.';
  return n > 1 ? 'Im Fach immer „Dein nächster Schritt“ machen, zwei Themen weit. Zum Schluss 10 Minuten Karteikarten.' : 'Im Fach „Dein nächster Schritt“ machen, dann 10 Minuten Karteikarten.';
}

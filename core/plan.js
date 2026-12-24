/**
 * Study plan across all subjects. Pure: same input, same plan.
 * Every day each 45-minute block goes to the subject with the most open work per remaining day.
 * Up to 2 days before an exam that exam comes first.
 */
// Minutes until the exam. Follows the share of the final grade (Mathe 6, IT 3.5 + 3.5, BWL 1 2 + 2 + 2 of 180), BWL 1 slightly more: three subjects on one day. Many slides are no reason for more time, and BWL allows an A5 page.
export const NEED = { algo: 420, mathe: 765, bwl: 270, marketing: 315, logistik: 315, rechner: 450, winfo: 405 };
export const BLOCK = 45;
/**
 * Day table for this exam season: [subjects in order, advice, subjects with a mock exam that day, full: the day needs all its blocks].
 * Before 1 January the time goes into the core lists; single mock exams start with the dress rehearsal on 2 January (Mathe on 29 December).
 */
const L = 'logistik', M = 'marketing', B = 'bwl', A = 'mathe', R = 'rechner', W = 'winfo';
export const TABLE = {
  '12-23': [[L, M, A, B]], '12-24': [[A, L], 'Bis 15 Uhr, dann ist Weihnachten.'], '12-25': [[W, A], 'Nur zwei Blöcke. Mehr muss heute nicht.'], '12-26': [[R, A, W, R]], '12-27': [[M, A, R, W], 'Heute eine EPK auf Papier zeichnen und im Blatt-Prüfer testen.'],
  '12-28': [[L, L, A, R, W], 'Logistik: die Kernliste weiter, zwei Aufgaben auf Papier.'], '12-29': [[A, A, R, W, R], 'Mathe: eine Probeklausur mit 90 Minuten auf Papier.', [A]], '12-30': [[M, M, W, R, A], 'Marketing: kurze Antworten auf Englisch, mit der Hand geschrieben.'], '12-31': [[B, B, A], 'BWL: die Kernliste und die erste Fassung vom A5-Blatt. Ab 16 Uhr frei.'],
  '01-01': [[W, A, R], 'Ab mittags. Für den 4. Januar heute nichts Neues mehr.'], '01-02': [[B, M, L, L, M], 'Generalprobe: drei Probeklausuren zu je 60 Minuten mit Pausen, danach nur korrigieren.', [B, M, L], true], '01-03': [[B, L, M, B], 'Nur verlorene Punkte. A5-Blatt fertig schreiben, Tasche packen, um 18 Uhr Schluss.'],
  '01-04': [[]], '01-05': [[R, R, W, W], 'Beide Probeklausuren direkt hintereinander, zusammen 2 Stunden wie in der echten Klausur. Dann die Fehler.', [R, W]], '01-06': [[A, A], 'Nach den Klausuren erst eine lange Pause, dann Mathe.'], '01-07': [[A, A, A, A], 'Eine Probeklausur mit 90 Minuten, danach nur die eigenen Fehler. Um 18 Uhr Schluss.', [A]], '01-08': [[]],
};
const keyOf = (d) => `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const rowOf = (d) => (d >= new Date(2026, 11, 23) && d < new Date(2027, 0, 9) ? TABLE[keyOf(d)] : null);
/** Does the plan have a mock exam for this subject today? */
export const mockToday = (id, now = Date.now()) => Boolean(rowOf(new Date(now))?.[2]?.includes(id));
const DAY = 864e5, day0 = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const left = (date, t) => Math.round((new Date(date + 'T00:00') - day0(t)) / DAY);

/** Minutes already spent: measured time per task, reading, solving together, quick questions and mock exams. */
export function minutesDone(st, before = Infinity) {
  const a = (st?.attempts || []).filter((x) => (x.t || 0) < before), cards = a.filter((x) => /^(card|drill):/.test(String(x.type))).length;
  const tasks = a.filter((x) => x.mode !== 'mock' && !/^(card|drill):/.test(String(x.type))).reduce((s, x) => s + (x.min || 6), 0); // the time of a mock exam is counted below
  const read = Object.values(st?.settings?.steps || {}).reduce((s, x) => s + (x.v < before ? 5 : 0) + (x.g < before ? 5 : 0), 0), quick = Object.entries(st?.q || {}).filter(([k, x]) => !k.startsWith('weg:') && (x.t || 0) < before).length / 3; // weg: is the fact behind questions that count already
  return Math.round(tasks + cards + read + quick) + (st?.mocks || []).filter((m) => (m.t || 0) < before).reduce((s, m) => s + Math.round((m.durationSec || 0) / 60), 0);
}
/** @returns {{date:Date, blocks:{id:string,n:number}[], exams:string[]}[]} one entry per day until the last exam */
export function plan(subjects, states, perDay = 4, now = Date.now()) {
  const start = day0(now), rest = Object.fromEntries(subjects.map((s) => [s.id, Math.max(BLOCK, (NEED[s.id] || 400) - minutesDone(states[s.id], +start))])), out = [];
  const last = Math.max(...subjects.map((s) => left(s.date, now)));
  for (let i = 0; i <= last; i++) {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i), open = subjects.map((s) => ({ s, d: left(s.date, +date) })), exams = open.filter((x) => x.d === 0).map((x) => x.s.id), cnt = {};
    const ahead = open.filter((x) => x.d > 0); if (!ahead.length) { out.push({ date, blocks: [], exams }); continue; }
    const row = rowOf(date);
    if (row && row[0].every((id) => ahead.some((x) => x.s.id === id))) { const list = row[3] ? row[0] : row[0].slice(0, perDay); for (const id of list) { cnt[id] = (cnt[id] || 0) + 1; rest[id] = Math.max(5, rest[id] - BLOCK); }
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

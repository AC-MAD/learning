/**
 * Study plan across all subjects. Pure: same input, same plan.
 * Every day each 45-minute block goes to the subject with the most open work per remaining day.
 * Up to 2 days before an exam that exam comes first.
 */
export const NEED = { algo: 420, mathe: 900, bwl: 540, marketing: 540, logistik: 540, rechner: 480, winfo: 420 }; // minutes, weak subjects more
export const BLOCK = 45;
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

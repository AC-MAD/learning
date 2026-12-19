/** Task generators: Logistik (Gissel). Same contract as rechner.js / mathe.js. */
import { rng } from './rechner.js';
import { f } from './mathe.js';

const num = (id, label, v, tol) => ({ id, label, kind: 'num', answer: Math.round(v * 1e4) / 1e4, tol: tol ?? Math.max(0.02, Math.abs(v) * 0.003) });

/** Classical yield function, four phases (2024, 8 P.) */
export function yieldFunction(seed, prm) {
  const r = rng(seed);
  const { a, b } = prm || { a: r.pick([0.5, 1, 1.5, 2, 2.5]), b: r.int(3, 20) * 1.5 };
  const x = (q) => -a * q ** 3 + b * q ** 2;
  const r1 = b / (3 * a), r2 = b / (2 * a), r3 = (2 * b) / (3 * a);
  return { type: 'yieldFunction', seed, points: 8,
    prompt: `Gegeben ist folgende Ertragsfunktion: x(r) = −${f(a)}r³ + ${f(b)}r².\nBerechnen Sie die Durchschnittsertragsfunktion und die Grenzertragsfunktion. Berechnen Sie die Übergänge der vier Phasen des klassischen Ertragsgesetzes und geben Sie jeweils r und x(r) an. Wo ist der Gesamtertrag maximal und wo die Produktivität des Faktors r?`,
    fields: [num('r1', 'Übergang I/II: r', r1), num('x1', 'x(r)', x(r1)), num('r2', 'Übergang II/III: r', r2), num('x2', 'x(r)', x(r2)), num('r3', 'Übergang III/IV: r', r3), num('x3', 'x(r)', x(r3))],
    steps: [
      { do: `Durchschnittsertrag: e(r) = x(r)/r = −${f(a)}r² + ${f(b)}r\nGrenzertrag: x'(r) = −${f(3 * a)}r² + ${f(2 * b)}r`, why: 'Durchschnitt = durch r teilen, Grenzertrag = ableiten.' },
      { do: `Grenzertrag maximal: x''(r) = −${f(6 * a)}r + ${f(2 * b)} = 0  ⇒  r = ${f(r1)},  x = ${f(x(r1))}`, why: 'Ende Phase I: Wendepunkt der Ertragsfunktion.' },
      { do: `Durchschnittsertrag maximal: e'(r) = −${f(2 * a)}r + ${f(b)} = 0  ⇒  r = ${f(r2)},  x = ${f(x(r2))}`, why: 'Ende Phase II: hier ist die Produktivität am größten. Kontrolle: Grenzertrag = Durchschnittsertrag.' },
      { do: `Gesamtertrag maximal: x'(r) = 0  ⇒  r = ${f(r3)},  x = ${f(x(r3))}`, why: 'Ende Phase III: danach sinkt der Gesamtertrag (Phase IV). r = 0 ist die zweite Lösung und kein Maximum.' }],
    trap: 'Höchste Produktivität (Durchschnittsertrag) und höchster Gesamtertrag sind zwei verschiedene Punkte.', seenIn: [2024] };
}

/** Industrial learning curve (2023; 2021) */
export function learningCurve(seed, prm) {
  const r = rng(seed);
  const q = prm || { n: r.pick([50, 100, 200, 250, 400, 500]), t1: r.int(10, 60), L: r.pick([0.8, 0.85, 0.9, 0.95, 0.975]), k: r.pick([1.5, 3, 3.6, 5, 6, 7.2, 10]) };
  const { n, t1, L, k } = q;
  const t2 = t1 * L, m = Math.round(n * k), d = Math.log2(m / n), tm = t1 * L ** d;
  return { type: 'learningCurve', seed, points: 5,
    prompt: `Bei einem Verfahren wurde der Lerneffekt gemessen. Beim ${n}. Teil werden ${f(t1)} Minuten zur Herstellung benötigt, beim ${2 * n}. Teil noch ${f(t2)} Minuten. Berechnen Sie die Lernrate, die relative Aufwandsreduzierung und die Zeit für das ${m}. Teil.`,
    fields: [num('L', 'Lernrate in %', L * 100), num('R', 'Relative Aufwandsreduzierung in %', (1 - L) * 100), num('t', `Zeit für das ${m}. Teil in min`, tm, tm * 0.005)],
    steps: [
      { do: `Lernrate L = ${f(t2)} / ${f(t1)} = ${f(L)} = ${f(L * 100)} %`, why: `Von ${n} auf ${2 * n} Teile hat sich die Menge genau einmal verdoppelt. Die Lernrate gilt pro Verdopplung.` },
      { do: `Relative Aufwandsreduzierung = 1 − ${f(L)} = ${f((1 - L) * 100)} %`, why: 'Anteil der Zeit, der bei jeder Verdopplung wegfällt.' },
      { do: `Anzahl Verdopplungen: d = log₂(${m}/${n}) = ln(${f(m / n)})/ln(2) = ${f(d)}`, why: 'd muss keine ganze Zahl sein.' },
      { do: `t = ${f(t1)} · ${f(L)}^${f(d)} = ${f(tm, 2)} min`, why: 'Ausgangszeit mal Lernrate hoch Anzahl der Verdopplungen.' }],
    trap: 'Linear weitergerechnet statt über Verdopplungen. Außerdem 19:30 min = 19,5 min, nicht 19,3.', seenIn: [2021, 2023] };
}

/** Capacity balance with a bottleneck (2023) */
export function capacity(seed, prm) {
  const r = rng(seed);
  const q = prm || { ms: r.int(2, 8) * 0.5, tp: r.pick([0.25, 0.5, 0.75, 1, 1.25, 1.5, 2]), mh: r.int(7, 16), from: r.int(6, 9), len: r.int(7, 10), br: r.pick([0.5, 1]), days: r.pick([4, 5, 5, 6]) };
  const { ms, tp, mh, from, len, br, days } = q;
  const wh = len - br, day = Math.min(mh, wh), tot = day * days, lot = Math.floor((tot - ms) / tp + 1e-9);
  return { type: 'capacity', seed, points: 7,
    prompt: `Für die kommende Woche (${days} Arbeitstage) steht ein Auftrag an, für den eine Maschine einmalig ${f(ms)} h eingerichtet werden muss und dann für jedes Teil ${f(tp)} h braucht. Die Maschine kann täglich ${mh} Stunden laufen, muss aber durchgehend von einem Mitarbeiter bedient werden. Dieser arbeitet täglich von ${from}:00 bis ${from + len}:00 Uhr mit ${f(br * 60)} Minuten Pause. Welche Losgröße kann gefertigt werden?`,
    fields: [num('m', 'Kapazität Maschine in h', mh * days), num('w', 'Kapazität Mitarbeiter in h', wh * days), { id: 'x', label: 'Losgröße in Stück', kind: 'int', answer: String(lot) }],
    steps: [
      { do: `Angebot Maschine: ${mh} h · ${days} = ${f(mh * days)} h\nAngebot Mitarbeiter: (${len} − ${f(br)}) h · ${days} = ${f(wh * days)} h`, why: 'Für jeden Potentialfaktor getrennt; die Pause zählt nicht.' },
      { do: `Engpass: ${mh === wh ? 'beide gleich' : mh < wh ? 'Maschine' : 'Mitarbeiter'} mit ${f(tot)} h`, why: 'Beide werden gleichzeitig gebraucht, deshalb zählt das Minimum.' },
      { do: `Bedarf: ${f(ms)} + ${f(tp)}·x ≤ ${f(tot)}`, why: 'Rüstzeit fällt einmal je Los an, Stückzeit je Teil.' },
      { do: `x ≤ (${f(tot)} − ${f(ms)}) / ${f(tp)} = ${f((tot - ms) / tp)}  ⇒  x = ${lot} Stück`, why: 'Immer abrunden: ein angefangenes Teil ist kein fertiges Teil.' }],
    trap: 'Mit der Maschinenzeit gerechnet, obwohl der Mitarbeiter der Engpass ist.', seenIn: [2023] };
}

/** ABC analysis: values, ranking, cumulated share (2021: 9 P., 2024: 6 P.) */
export function abc(seed, prm) {
  const r = rng(seed);
  let items = prm;
  while (!items) {
    const c = Array.from({ length: 6 }, (_, i) => ({ id: `1904-${i + 1}`, q: r.int(2, 50) * 5, p: r.pick([0.5, 1, 2, 4, 5, 8, 12.5, 25, 40, 75]) }));
    const v = c.map((z) => z.q * z.p);
    if (new Set(v).size === 6) items = c;
  }
  const rows = items.map((z) => ({ ...z, v: z.q * z.p })).sort((m, n) => n.v - m.v);
  const total = rows.reduce((s, z) => s + z.v, 0);
  let cum = 0;
  rows.forEach((z) => { cum += z.v; z.share = (z.v / total) * 100; z.cum = (cum / total) * 100; });
  return { type: 'abc', seed, points: 9,
    prompt: 'Führen Sie die Rechenschritte einer ABC-Analyse für folgende Bestellpositionen durch: Beschaffungswerte, Rangfolge und kumulierte relative Wertanteile.',
    table: { head: ['Position', 'Menge', 'Stückpreis in €'], rows: items.map((z) => [z.id, z.q, f(z.p, 2)]) },
    fields: [num('sum', 'Gesamtwert in €', total), { id: 'order', label: 'Rangfolge (höchster Wert zuerst)', kind: 'sequence', answer: rows.map((z) => z.id) },
      ...rows.map((z, i) => num(`c${i + 1}`, `Rang ${i + 1}: kumulierter Anteil in %`, z.cum, 0.06))],
    steps: [
      { do: rows.map((z) => `${z.id}: ${z.q} · ${f(z.p, 2)} = ${f(z.v, 2)} €`).join('\n'), why: 'Wert = Menge · Preis, dann absteigend sortieren.' },
      { do: `Gesamtwert = ${f(total, 2)} €`, why: 'Basis für alle Anteile.' },
      { do: rows.map((z) => `${z.id}: ${f(z.share, 2)} %  →  kumuliert ${f(z.cum, 2)} %`).join('\n'), why: 'Anteil = Wert / Gesamtwert; jeweils aufaddieren. Letzter Wert = 100 %.' },
      { do: `Jede Position steht für ${f(100 / rows.length, 2)} % der Positionen (x-Achse der Lorenzkurve).`, why: 'Danach die in der Aufgabe genannten Grenzen anwenden, sie sind jedes Jahr anders formuliert.' }],
    trap: 'Vor dem Kumulieren nicht sortiert oder Grenzen aus dem Kopf statt aus der Aufgabe genommen.', seenIn: [2021, 2023, 2024] };
}

export const GENERATORS = { yieldFunction, learningCurve, capacity, abc };

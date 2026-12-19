/** Short calculation tasks: BWL, Wirtschaftsinformatik, Marketing (English). */
import { rng } from './rechner.js';
import { f } from './mathe.js';
const eur = (v) => Math.round(v).toString().replace(/\B(?=(\d{3})+$)/g, '.') + ' €';
const en = (v, d = 2) => Number(v.toFixed(d)).toLocaleString('en-US');

/** § 17 InsO: 10 % rule of thumb (BGH), 2025 task */
export function insolvency(seed, prm) {
  const r = rng(seed);
  const { due, liq } = prm || (() => { const due = r.int(4, 60) * 5000; return { due, liq: Math.round(due * r.pick([0.2, 0.45, 0.6, 0.8, 0.85, 0.92, 0.95, 0.97]) / 500) * 500 }; })();
  const gap = due - liq, q = (gap / due) * 100, yes = q >= 10;
  return { type: 'insolvency', seed, points: 3,
    prompt: `Ein Unternehmen hat fällige kurzfristige Verbindlichkeiten in Höhe von ${eur(due)}. Die liquiden Mittel betragen ${eur(liq)}; weitere Mittel sind in den nächsten drei Wochen nicht zu erwarten. Berechnen Sie die Liquiditätslücke und beurteilen Sie, ob Zahlungsunfähigkeit vorliegt.`,
    fields: [{ id: 'gap', label: 'Lücke in €', kind: 'num', answer: gap, tol: 0.5 }, { id: 'q', label: 'Lücke in % der fälligen Verbindlichkeiten', kind: 'num', answer: Math.round(q * 100) / 100, tol: 0.06 },
      { id: 'u', label: 'Zahlungsunfähig (Regelfall)?', kind: 'choice', options: ['ja', 'nein'], answer: yes ? 'ja' : 'nein' }],
    steps: [{ do: `Lücke = ${eur(due)} − ${eur(liq)} = ${eur(gap)}`, why: 'Fällige Verbindlichkeiten minus verfügbare Mittel.' },
      { do: `Quote = ${eur(gap)} / ${eur(due)} = ${f(q, 2)} %`, why: 'Bezugsgröße sind die fälligen Verbindlichkeiten.' },
      { do: yes ? 'Mindestens 10 % ⇒ in der Regel zahlungsunfähig (§ 17 InsO)' : 'Unter 10 % ⇒ in der Regel noch keine Zahlungsunfähigkeit, nur eine geringfügige Lücke', why: 'Die 10-%-Grenze stammt aus der Rechtsprechung des BGH, nicht aus dem Gesetzestext. Bei juristischen Personen folgt bei Zahlungsunfähigkeit die Antragspflicht (§ 15a InsO).' }],
    trap: 'Quote auf die liquiden Mittel statt auf die Verbindlichkeiten bezogen.', seenIn: [2025] };
}

/** Fixed cost degression, 2025 topic */
export function unitCost(seed, prm) {
  const r = rng(seed);
  const { F, v, x1, x2 } = prm || (() => { const x1 = r.pick([100, 200, 250, 500, 1000]); return { F: r.int(2, 40) * 5000, v: r.int(5, 120), x1, x2: x1 * r.pick([2, 4, 5]) }; })();
  const k1 = F / x1 + v, k2 = F / x2 + v;
  return { type: 'unitCost', seed, points: 3,
    prompt: `Ein Möbelhersteller hat Fixkosten von ${eur(F)} pro Monat und variable Kosten von ${v} € je Stück. Berechnen Sie die Stückkosten bei ${x1} und bei ${x2} Stück. Wie heißt der Effekt?`,
    fields: [{ id: 'a', label: `Stückkosten bei ${x1} Stück in €`, kind: 'num', answer: k1, tol: 0.011 }, { id: 'b', label: `Stückkosten bei ${x2} Stück in €`, kind: 'num', answer: k2, tol: 0.011 },
      { id: 'n', label: 'Effekt', kind: 'choice', options: ['Fixkostendegression', 'Fixkostenprogression', 'Variable Kostendegression'], answer: 'Fixkostendegression' }],
    steps: [{ do: 'k(x) = Kf / x + kv', why: 'Fixkosten verteilen sich auf alle Stücke, variable Kosten fallen je Stück gleich an.' },
      { do: `k(${x1}) = ${eur(F)} / ${x1} + ${v} € = ${f(k1, 2)} €`, why: 'Fixkostenanteil je Stück plus variable Stückkosten.' },
      { do: `k(${x2}) = ${eur(F)} / ${x2} + ${v} € = ${f(k2, 2)} €`, why: 'Mehr Stück, gleicher Fixkostenblock: der Anteil je Stück sinkt. Das gilt nur bis zur Kapazitätsgrenze.' }],
    trap: 'Die Fixkosten selbst sinken nicht, nur ihr Anteil pro Stück.', seenIn: [2025] };
}

const WORDS = ['HALLO', 'GEHEIM', 'KLAUSUR', 'DATENBANK', 'SICHERHEIT', 'ZEBRA', 'PROZESS', 'WUERFEL', 'SCHLUESSEL', 'XYLOPHON', 'NETZWERK', 'VERTRAG', 'MANNHEIM', 'PASSWORT'];
export const shift = (s, k) => [...s].map((c) => String.fromCharCode(65 + ((c.charCodeAt(0) - 65 + k + 26) % 26))).join('');
export function caesar(seed, prm) {
  const r = rng(seed);
  const { w, k, dec } = prm || { w: r.pick(WORDS), k: r.int(2, 23), dec: r.int(0, 1) === 1 };
  const c = shift(w, k), given = dec ? c : w, want = dec ? w : c;
  return { type: 'caesar', seed, points: 3,
    prompt: `${dec ? 'Entschlüsseln' : 'Verschlüsseln'} Sie „${given}“ mit der Caesar-Verschlüsselung und dem Schlüssel ${k} (Verschiebung um ${k} Stellen nach rechts beim Verschlüsseln, Alphabet A–Z).`,
    fields: [{ id: 'x', label: dec ? 'Klartext' : 'Geheimtext', kind: 'text', answer: want }],
    steps: [{ do: `${dec ? 'Zurück' : 'Vor'} um ${k} Stellen; über ${dec ? 'A hinaus geht es bei Z' : 'Z hinaus geht es bei A'} weiter.`, why: dec ? 'Entschlüsseln ist die Umkehrung.' : 'Jeder Buchstabe wird um den Schlüssel verschoben.' },
      { do: [...given].map((ch, i) => `${ch}→${want[i]}`).join('  '), why: 'Buchstabe für Buchstabe.' }],
    trap: 'Überlauf am Alphabetende vergessen oder in die falsche Richtung verschoben.', seenIn: [2024, 2025] };
}

/** Price elasticity with simple percentage change (base = old value) */
export function elasticityEn(seed, prm) {
  const r = rng(seed);
  const { p1, dp, q1, dq } = prm || { p1: r.pick([10, 20, 25, 40, 50, 80, 100]), dp: r.pick([-20, -10, 10, 20, 25]), q1: r.pick([200, 400, 500, 1000, 2000]), dq: r.pick([4, 5, 8, 15, 18, 30, 40]) };
  const s = -Math.sign(dp) * dq, p2 = p1 * (1 + dp / 100), q2 = Math.round(q1 * (1 + s / 100)), e = s / dp, kind = Math.abs(e) > 1 ? 'elastic' : Math.abs(e) < 1 ? 'inelastic' : 'unit elastic';
  const dir = p2 * q2 > p1 * q1 ? 'rises' : p2 * q2 < p1 * q1 ? 'falls' : 'stays the same';
  return { type: 'elasticityEn', seed, points: 4,
    prompt: `A company changes the price of its product from $${en(p1)} to $${en(p2)}. Quantity demanded changes from ${en(q1)} to ${en(q2)} units. Calculate the price elasticity of demand (percentage changes based on the old values). Is demand elastic or inelastic, and what happens to revenue?`,
    fields: [{ id: 'e', label: 'Price elasticity of demand', kind: 'num', answer: Math.round(e * 1e4) / 1e4, tol: 0.011 }, { id: 'k', label: 'Demand is', kind: 'choice', options: ['elastic', 'inelastic', 'unit elastic'], answer: kind }, { id: 'r', label: 'Revenue', kind: 'choice', options: ['rises', 'falls', 'stays the same'], answer: dir }],
    steps: [{ do: `%ΔQ = (${en(q2)} − ${en(q1)}) / ${en(q1)} = ${en(s)}%`, why: 'Change divided by the old quantity.' }, { do: `%ΔP = (${en(p2)} − ${en(p1)}) / ${en(p1)} = ${en(dp)}%`, why: 'Change divided by the old price.' },
      { do: `E = ${en(s)}% / ${en(dp)}% = ${en(e)}  ⇒  ${kind}`, why: '|E| > 1 means customers react more than proportionally to the price change.' }, { do: `Revenue: $${en(p1 * q1)} → $${en(p2 * q2)}, so it ${dir}`, why: 'Always check revenue with price × quantity.' }],
    trap: 'Dividing price change by quantity change, or forgetting the sign.', seenIn: [2024, 2025] };
}
export function breakEvenEn(seed, prm) {
  const r = rng(seed);
  const { F, p, v } = prm || (() => { const v = r.int(2, 60), m = r.pick([4, 5, 8, 10, 20, 25]); return { v, p: v + m, F: m * r.int(5, 80) * 100 }; })();
  const q = F / (p - v);
  return { type: 'breakEvenEn', seed, points: 3,
    prompt: `Fixed costs are $${en(F)}, the selling price is $${en(p)} per unit and variable costs are $${en(v)} per unit. Calculate the break-even point in units and in sales revenue.`,
    fields: [{ id: 'q', label: 'Break-even quantity (units)', kind: 'num', answer: q, tol: 0.01 }, { id: 's', label: 'Break-even revenue ($)', kind: 'num', answer: q * p, tol: 0.5 }],
    steps: [{ do: `Contribution per unit = ${en(p)} − ${en(v)} = $${en(p - v)}`, why: 'Each unit sold contributes this amount to covering fixed costs.' }, { do: `Break-even quantity = ${en(F)} / ${en(p - v)} = ${en(q)} units`, why: 'Enough units so that contribution equals fixed costs; profit is zero.' }, { do: `Break-even revenue = ${en(q)} × ${en(p)} = $${en(q * p)}`, why: 'Quantity times price.' }],
    trap: 'Dividing by the price instead of the contribution per unit.', seenIn: [2021, 2024, 2025] };
}
export const GENERATORS = { insolvency, unitCost, caesar, elasticityEn, breakEvenEn };

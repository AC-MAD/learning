/**
 * Task generators, part 2: Mathematik (Helmer). Covers the exam types that mathe.js leaves open.
 * Same contract: gen(seed) -> { type, seed, points, prompt, table?, fields, steps:[{do,why}], trap, seenIn }.
 * seenIn = year in which the winter term started (WS 2022/23 -> 2022).
 */
import { rng } from './rechner.js';
import { f } from './mathe.js';

const rd = (x, d = 4) => { const v = Math.round((x + Number.EPSILON * Math.sign(x)) * 10 ** d) / 10 ** d; return Object.is(v, -0) ? 0 : v; };
const num = (id, label, value, tol) => ({ id, label, kind: 'num', answer: rd(value), tol: tol ?? Math.max(0.011, Math.abs(value) * 0.002) });
const int = (id, label, value) => ({ id, label, kind: 'num', answer: value, tol: 0.001 });
const choice = (id, label, options, answer) => ({ id, label, kind: 'choice', options, answer });
/** number inside a product: negative values get brackets */
const br = (x, d) => (x < 0 ? `(${f(x, d)})` : f(x, d));
/** sum of [coefficient, variable part]; no 0x, no 1x, no "+ −" */
const poly = (terms) => {
  let s = '';
  for (const [c, v] of terms) {
    if (Math.abs(c) < 1e-12) continue;
    const body = v && Math.abs(Math.abs(c) - 1) < 1e-12 ? v : f(Math.abs(c), 6) + v;
    s += s ? `${c < 0 ? ' − ' : ' + '}${body}` : `${c < 0 ? '−' : ''}${body}`;
  }
  return s || '0';
};
const lin = (m, n) => poly([[m, 'x'], [n, '']]);
/** x − h as text */
const off = (h) => lin(1, -h);
/** the same as a factor: (x − h), or just x */
const ofb = (h) => (h ? `(${off(h)})` : 'x');
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
/** reduced fraction as text */
const frac = (a, b) => { const g = gcd(a, b) * Math.sign(b), n = a / g, d = b / g; return `${n < 0 ? '−' : ''}${Math.abs(n)}${d === 1 ? '' : '/' + d}`; };
/** fraction as a leading factor: "3/2·", "", "−" */
const fac = (a, b = 1) => { const s = frac(a, b); return s === '1' ? '' : s === '−1' ? '−' : s + '·'; };
const shuffle = (r, list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = r.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** shared text helpers for mathe3.js and drills.js */
export { rd, num, int, choice, br, poly, lin, frac, fac, shuffle, gcd };

/** Shutdown point: minimum of the variable unit costs (2022, 2020, 2021) */
export function betriebsminimum(seed) {
  const r = rng(seed);
  let q;
  while (!q) {
    const a = r.pick([0.1, 0.2, 0.5, 1, 1, 1, 2]), xm = r.int(6, 30) / 2, k = r.int(4, 90) * 2.5, F = r.int(2, 60) * 10;
    if (a * xm * xm < 3 * k && Number.isInteger(rd(a * xm * xm * 100))) q = { a, xm, k, F, P: rd(k + r.pick([-1, 1]) * r.int(1, 4) * 2) };
    if (q && q.P <= 0) q = null;
  }
  const { a, xm, k, F, P } = q, b = rd(2 * a * xm), c = rd(k + a * xm * xm);
  return { type: 'betriebsminimum', seed, points: 8,
    prompt: `Gegeben ist die Kostenfunktion K(x) = ${poly([[a, 'x³'], [-b, 'x²'], [c, 'x'], [F, '']])} mit x > 0.\na) Berechnen Sie das Betriebsminimum.\nb) Geben Sie die kurzfristige Preisuntergrenze an.\nc) Der Marktpreis beträgt ${f(P)} GE. Lohnt sich die Produktion kurzfristig?`,
    fields: [num('x', 'a) Menge im Betriebsminimum', xm), num('k', 'b) Kurzfristige Preisuntergrenze', k), choice('p', 'c) Kurzfristig produzieren?', ['ja', 'nein'], P > k ? 'ja' : 'nein')],
    steps: [
      { do: `K_v(x) = ${poly([[a, 'x³'], [-b, 'x²'], [c, 'x']])}`, why: `Nur die variablen Kosten zählen. Die Fixkosten ${F} fallen weg.` },
      { do: `k_v(x) = K_v(x) / x = ${poly([[a, 'x²'], [-b, 'x'], [c, '']])}`, why: 'Variable Stückkosten: erst durch x teilen, dann ableiten.' },
      { do: `k_v'(x) = ${lin(2 * a, -b)} = 0  ⇒  x = ${f(b)}/${f(2 * a)} = ${f(xm)}`, why: 'Notwendige Bedingung: die erste Ableitung ist null.' },
      { do: `k_v''(x) = ${f(2 * a)} > 0  ⇒  Minimum`, why: 'Hinreichende Bedingung. Ohne sie fehlen Punkte.' },
      { do: `k_v(${f(xm)}) = ${a === 1 ? '' : f(a) + '·'}${f(xm)}² − ${f(b)}·${f(xm)} + ${f(c)} = ${f(k)}`, why: 'Dieser Wert ist die kurzfristige Preisuntergrenze.' },
      { do: `${f(P)} ${P > k ? '>' : '<'} ${f(k)}  ⇒  ${P > k ? 'ja, produzieren' : 'nein, nicht produzieren'}`, why: P > k ? 'Der Preis deckt die variablen Stückkosten und einen Teil der Fixkosten.' : 'Der Preis deckt nicht einmal die variablen Stückkosten.' }],
    trap: 'Mit Fixkosten gerechnet (das wäre das Betriebsoptimum) oder K(x) abgeleitet, ohne vorher durch x zu teilen.', seenIn: [2020, 2021, 2022] };
}

/** 3x3 system via the inverse (2022, 9 P.) */
export function lgs3(seed) {
  const r = rng(seed);
  let A, D;
  const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  do { A = [0, 1, 2].map(() => [0, 1, 2].map(() => r.int(-2, 4))); D = det3(A); } while (![1, 2, 4, 5].includes(Math.abs(D)) || A.flat().filter((v) => v === 0).length > 2);
  let x; do { x = [r.int(-4, 5), r.int(-4, 5), r.int(-4, 5)]; } while (x.filter((v) => v === 0).length > 1);
  const b = A.map((row) => row.reduce((s, v, j) => s + v * x[j], 0));
  const cof = (i, j) => { const m = A.filter((_, k) => k !== i).map((row) => row.filter((_, k) => k !== j)); return (m[0][0] * m[1][1] - m[0][1] * m[1][0]) * ((i + j) % 2 ? -1 : 1); };
  const inv = [0, 1, 2].map((i) => [0, 1, 2].map((j) => cof(j, i) / D));
  const row = (v) => `(${v.map((n) => f(n)).join('  ')})`, sum = (v, w) => v.map((n, j) => `${br(n)}·${br(w[j])}`).join(' + ');
  const sarrus = (m) => `${br(m[0][0])}·${br(m[1][1])}·${br(m[2][2])} + ${br(m[0][1])}·${br(m[1][2])}·${br(m[2][0])} + ${br(m[0][2])}·${br(m[1][0])}·${br(m[2][1])}\n− ${br(m[2][0])}·${br(m[1][1])}·${br(m[0][2])} − ${br(m[2][1])}·${br(m[1][2])}·${br(m[0][0])} − ${br(m[2][2])}·${br(m[1][0])}·${br(m[0][1])}`;
  const names = ['x₁', 'x₂', 'x₃'];
  return { type: 'lgs3', seed, points: 9,
    prompt: `Lösen Sie das lineare Gleichungssystem A·x = b mithilfe der multiplikativ Inversen von A.\nA =\n${A.map(row).join('\n')}\nb = (${b.map((v) => f(v)).join('; ')})\nGeben Sie auch die Determinante von A an.`,
    fields: [int('det', 'det(A)', D), ...names.map((n, i) => int(`x${i + 1}`, n, x[i]))],
    steps: [
      { do: `det(A) = ${sarrus(A)}\n= ${f(D)}`, why: 'Regel von Sarrus. Nur wenn det(A) ≠ 0 ist, gibt es eine Inverse.' },
      { do: `(A | E) → (E | A⁻¹)\nA⁻¹ =\n${inv.map(row).join('\n')}`, why: 'Mit Gauß-Jordan umformen: links entsteht E, rechts steht die Inverse. Jede Zeilenoperation auch rechts ausführen.' },
      { do: `1. Zeile von A⁻¹ mal 1. Spalte von A:\n${sum(inv[0], A.map((z) => z[0]))} = 1`, why: 'Schnelle Probe: A⁻¹·A muss E ergeben.' },
      { do: inv.map((z, i) => `${names[i]} = ${sum(z, b)} = ${f(x[i])}`).join('\n'), why: 'x = A⁻¹·b: Zeile mal Spalte.' },
      { do: `Probe, 1. Gleichung: ${sum(A[0], x)} = ${f(b[0])}`, why: 'Die Lösung in A·x einsetzen, es muss b herauskommen.' }],
    trap: 'Reihenfolge vertauscht: Die Inverse steht links vom Vektor b, also x = A⁻¹·b.', seenIn: [2021, 2022] };
}

/** Cubic with integer extrema */
export function extremaCubic(seed) {
  const r = rng(seed);
  let k, p, q;
  do { k = r.pick([1, 1, 2, -1, -1, -2]); p = r.int(-4, 4); q = p + r.int(1, 5); } while ((3 * k * (p + q)) % 2);
  const d = r.int(-9, 12), B = -1.5 * k * (p + q), C = 3 * k * p * q, g = (x) => k * x ** 3 + B * x * x + C * x + d, h = (x) => 6 * k * x + 2 * B;
  const [mx, mn] = k > 0 ? [p, q] : [q, p];
  const ins = (x) => `f(${f(x)}) = ${k === 1 ? '' : k === -1 ? '−' : f(k) + '·'}${br(x)}³${B ? ` ${B < 0 ? '−' : '+'} ${f(Math.abs(B))}·${br(x)}²` : ''}${C ? ` ${C < 0 ? '−' : '+'} ${f(Math.abs(C))}·${br(x)}` : ''}${d ? ` ${d < 0 ? '−' : '+'} ${Math.abs(d)}` : ''} = ${f(g(x))}`;
  const e = p + q, pr = p * q;
  return { type: 'extremaCubic', seed, points: 10,
    prompt: `Untersuchen Sie die Funktion f(x) = ${poly([[k, 'x³'], [B, 'x²'], [C, 'x'], [d, '']])}, x ∈ ℝ, auf lokale Extrempunkte. Geben Sie Art und Koordinaten an.`,
    fields: [int('xmax', 'Maximum bei x', mx), int('ymax', 'Funktionswert im Maximum', g(mx)), int('xmin', 'Minimum bei x', mn), int('ymin', 'Funktionswert im Minimum', g(mn))],
    steps: [
      { do: `f'(x) = ${poly([[3 * k, 'x²'], [2 * B, 'x'], [C, '']])}`, why: 'Jeden Summanden ableiten. Die Konstante fällt weg.' },
      { do: `f'(x) = 0  ⇒  ${poly([[1, 'x²'], [-e, 'x'], [pr, '']])} = 0`, why: `Durch ${f(3 * k)} teilen, dann passt die pq-Formel.` },
      { do: `x₁ = ${f(p)},  x₂ = ${f(q)}`, why: 'Das sind nur Kandidaten. Die Art muss noch geprüft werden.' },
      { do: `f''(x) = ${lin(6 * k, 2 * B)}\nf''(${f(mx)}) = ${f(h(mx))} < 0  ⇒  Maximum\nf''(${f(mn)}) = ${f(h(mn))} > 0  ⇒  Minimum`, why: 'Hinreichende Bedingung: negativ heißt Maximum, positiv heißt Minimum.' },
      { do: `${ins(mx)}\n${ins(mn)}`, why: 'In f einsetzen, nicht in die Ableitung.' },
      { do: `Maximum (${f(mx)} | ${f(g(mx))}),  Minimum (${f(mn)} | ${f(g(mn))})`, why: 'Ein Punkt braucht beide Koordinaten.' }],
    trap: 'x-Werte gefunden, aber die zweite Ableitung oder den Funktionswert vergessen.', seenIn: [2020, 2021, 2022] };
}

/** Area with a change of sign (2022, 9 P.; 2020, 12 P.) */
export function area(seed) {
  const r = rng(seed);
  const cubic = r.int(0, 1) === 1;
  let co, F, lo, mid, hi, zeros, text, how;
  if (cubic) {
    const k = r.pick([1, 1, -1, 2, 3]); lo = -r.int(1, 4); do { hi = r.int(1, 4); } while (hi === -lo); mid = 0; zeros = [lo, 0, hi];
    co = [k, -k * (lo + hi), k * lo * hi, 0];
    text = 'schließt mit der x-Achse eine Fläche ein. Berechnen Sie die Nullstellen und den gesamten Flächeninhalt.';
    how = `f(x) = ${fac(k)}x·(${poly([[1, 'x²'], [-(lo + hi), 'x'], [lo * hi, '']])}) = 0  ⇒  x = ${zeros.map((v) => f(v)).join(';  x = ')}`;
  } else {
    const k = r.pick([1, 1, -1, 2, 3, -3]), p = -r.int(1, 4); mid = r.int(1, 4); lo = r.int(0, mid - 1); hi = mid + r.int(1, 3); zeros = [p, mid];
    co = [0, k, -k * (p + mid), k * p * mid];
    text = `und die x-Achse schließen zwischen x = ${lo} und x = ${hi} eine Fläche ein. Berechnen Sie die Nullstellen von f und den Flächeninhalt im Intervall [${lo}; ${hi}].`;
    how = `${poly([[1, 'x²'], [-(p + mid), 'x'], [p * mid, '']])} = 0  ⇒  x = ${f(p)};  x = ${f(mid)}`;
  }
  F = (x) => co[0] * x ** 4 / 4 + co[1] * x ** 3 / 3 + co[2] * x * x / 2 + co[3] * x;
  const I1 = F(mid) - F(lo), I2 = F(hi) - F(mid), A = Math.abs(I1) + Math.abs(I2);
  const term = (c, n, v) => (c ? `${c < 0 ? '− ' : '+ '}${fac(Math.abs(c), n)}${v}` : '');
  const Ft = [term(co[0], 4, 'x⁴'), term(co[1], 3, 'x³'), term(co[2], 2, 'x²'), term(co[3], 1, 'x')].filter(Boolean).join(' ').replace(/^\+ /, '').replace(/^− /, '−');
  return { type: 'area', seed, points: 10,
    prompt: `Die Funktion f(x) = ${poly([[co[0], 'x³'], [co[1], 'x²'], [co[2], 'x'], [co[3], '']])} ${text}\nRunden Sie auf 2 Nachkommastellen.`,
    fields: [{ id: 'z', label: 'Nullstellen von f (mit ; trennen)', kind: 'numSet', answer: zeros, tol: 0.001 }, num('A1', `Fläche von ${f(lo)} bis ${f(mid)}`, Math.abs(I1)), num('A2', `Fläche von ${f(mid)} bis ${f(hi)}`, Math.abs(I2)), num('A', 'Gesamter Flächeninhalt', A, 0.021)],
    steps: [
      { do: how, why: cubic ? 'x ausklammern, den Rest mit der pq-Formel lösen.' : 'Durch den Faktor vor x² teilen, dann pq-Formel.' },
      { do: `f wechselt bei x = ${f(mid)} das Vorzeichen.`, why: 'Deshalb muss man das Integral hier in zwei Teile trennen.' },
      { do: `F(x) = ${Ft}`, why: 'Stammfunktion: Exponent plus 1, durch den neuen Exponenten teilen.' },
      { do: `I₁ = F(${f(mid)}) − F(${f(lo)}) = ${f(F(mid))} − ${br(F(lo))} = ${f(I1)}\nI₂ = F(${f(hi)}) − F(${f(mid)}) = ${f(F(hi))} − ${br(F(mid))} = ${f(I2)}`, why: 'Obere Grenze minus untere Grenze, für jeden Teil einzeln.' },
      { do: `A = |${f(I1)}| + |${f(I2)}| = ${f(A, 2)} FE`, why: 'Flächen sind positiv: Beträge addieren.' }],
    trap: `Über die Nullstelle hinweg integriert: das ergibt ${f(I1 + I2, 2)}, weil sich positive und negative Teile aufheben.`, seenIn: [2020, 2022] };
}

/** Rational function: removable gap, pole, zero, asymptote (2025, 2021) */
export function gaps(seed) {
  const r = rng(seed);
  const expo = r.int(0, 2) === 0;
  let h, p, n; do { h = r.int(-5, 5); p = r.int(-5, 5); n = r.int(-5, 5); } while (h === p || h === n || p === n);
  const den = poly([[1, 'x²'], [-(h + p), 'x'], [h * p, '']]), k = r.pick([1, 2, 3, 4, -1, -2]), c = r.int(2, 9);
  const zero = expo ? Math.log(c) : n;
  const top = expo ? `${ofb(h)}·(eˣ − ${c})` : `(${poly([[k, 'x²'], [-k * (h + n), 'x'], [k * h * n, '']])})`;
  const short = expo ? `(eˣ − ${c}) / ${ofb(p)}` : `${fac(k)}${ofb(n)} / ${ofb(p)}`;
  const val = expo ? (Math.exp(h) - c) / (h - p) : k * (h - n) / (h - p), atPole = expo ? Math.exp(p) - c : k * (p - n);
  const fields = [{ id: 'd', label: 'Definitionslücken (mit ; trennen)', kind: 'numSet', answer: [h, p].sort((a, b) => a - b), tol: 0.001 }, int('h', 'Hebbare Lücke bei x', h), int('p', 'Polstelle bei x', p),
    num('n', 'Nullstelle x', zero), int('a', 'Waagerechte Asymptote y', expo ? 0 : k)];
  if (expo) fields.push(choice('s', 'Die Asymptote gilt für', ['x → −∞', 'x → +∞', 'beide Seiten'], 'x → −∞'));
  return { type: 'gaps', seed, points: 10,
    prompt: `Gegeben ist f(x) = ${top} / (${den}).\nBestimmen Sie die Definitionslücken und ihre Art, die Nullstelle und die waagerechte Asymptote.${expo ? ' Prüfen Sie x → −∞ und x → +∞ getrennt. Runden Sie die Nullstelle auf 2 Nachkommastellen.' : ''}`,
    fields,
    steps: [
      { do: `${den} = 0  ⇒  x = ${f(h)} und x = ${f(p)}\n${den} = ${ofb(h)}·${ofb(p)}`, why: 'Wo der Nenner null ist, ist f nicht definiert. Nenner mit pq-Formel faktorisieren.' },
      { do: `${expo ? '' : `Zähler: ${fac(k)}${ofb(h)}·${ofb(n)}\n`}Kürzen: f(x) = ${short} für x ≠ ${f(h)}`, why: `Der Faktor ${ofb(h)} steht oben und unten.` },
      { do: `x = ${f(h)}: hebbare Lücke, Grenzwert ${f(val)}`, why: 'Der Faktor kürzt sich vollständig heraus.' },
      { do: `x = ${f(p)}: Zähler der gekürzten Form = ${f(atPole)} ≠ 0  ⇒  Pol`, why: 'Nenner null, Zähler nicht null: f geht gegen ±∞.' },
      { do: expo ? `eˣ = ${c}  ⇒  x = ln(${c}) ≈ ${f(zero, 2)}` : `${off(n)} = 0  ⇒  x = ${f(n)}`, why: `Nullstelle: Zähler gleich null. x = ${f(h)} zählt nicht, weil es nicht im Definitionsbereich liegt.` },
      expo ? { do: `x → −∞: eˣ → 0, Zähler → −${c}, Nenner → −∞  ⇒  f → 0\nx → +∞: eˣ wächst schneller als x  ⇒  f → +∞`, why: 'Asymptote y = 0 gibt es nur auf der linken Seite.' }
        : { do: `x → ±∞: f(x) → ${f(k)}/1 = ${f(k)}`, why: 'Zählergrad = Nennergrad: Die Zahlen vor x² teilen.' }],
    trap: `x = ${f(h)} als Nullstelle oder als Pol angegeben. Erst kürzen, dann entscheiden.`, seenIn: [2021, 2025] };
}

// [true statement, reason, false statement, reason]
export const BANK = [
  ['Die Grenzkosten sind die erste Ableitung der Kostenfunktion.', 'K\'(x) ist die Steigung der Kostenfunktion.', 'Die Grenzkosten erhält man, indem man die Gesamtkosten durch die Menge teilt.', 'Das sind die Stückkosten. Grenzkosten sind K\'(x).'],
  ['Die Stückkosten geben die durchschnittlichen Kosten pro produzierter Einheit an.', 'k(x) = K(x)/x.', 'Die Stückkosten geben an, wie stark die Gesamtkosten bei einer zusätzlichen Einheit steigen.', 'Das beschreibt die Grenzkosten. Stückkosten sind K(x)/x.'],
  ['Das Betriebsoptimum liegt im Minimum der gesamten Stückkosten.', 'Dort ist k(x) = K(x)/x am kleinsten, Fixkosten eingerechnet.', 'Im Betriebsoptimum wird die größtmögliche Menge produziert.', 'Gemeint ist die Menge mit den kleinsten gesamten Stückkosten, nicht die größte Menge.'],
  ['Das Betriebsminimum liegt im Minimum der variablen Stückkosten.', 'k_v(x) = K_v(x)/x, also ohne Fixkosten.', 'Das Betriebsminimum liegt im Minimum der gesamten Stückkosten.', 'Das ist das Betriebsoptimum. Beim Betriebsminimum zählen nur die variablen Stückkosten.'],
  ['Die langfristige Preisuntergrenze ist gleich den Stückkosten im Betriebsoptimum.', 'Langfristig muss der Preis alle Kosten decken, auch die fixen.', 'Die langfristige Preisuntergrenze ist gleich den minimalen variablen Stückkosten.', 'Das ist die kurzfristige Preisuntergrenze. Langfristig müssen auch die Fixkosten gedeckt sein.'],
  ['Liegt der Preis unter den minimalen variablen Stückkosten, ist es kurzfristig besser, nicht zu produzieren.', 'Dann würde jede Einheit den Verlust vergrößern.', 'Liegt der Preis unter den gesamten Stückkosten, muss man die Produktion immer sofort einstellen.', 'Kurzfristig lohnt sich die Produktion, solange der Preis die variablen Stückkosten deckt.'],
  ['Fixkosten fallen auch dann an, wenn nichts produziert wird.', 'K(0) ist gleich den Fixkosten.', 'Die gesamten Fixkosten steigen mit der Produktionsmenge.', 'Fixkosten hängen nicht von der Menge ab.'],
  ['Die Höhe der Fixkosten hat keinen Einfluss auf die Grenzkosten.', 'Eine Konstante fällt beim Ableiten weg.', 'Steigen die Fixkosten, dann steigen auch die Grenzkosten.', 'Fixkosten sind eine Konstante und fallen beim Ableiten weg.'],
  ['Die Fixkosten pro Stück sinken, wenn die Menge steigt.', 'Derselbe Betrag wird auf mehr Einheiten verteilt.', 'Die Fixkosten pro Stück sind bei jeder Menge gleich hoch.', 'Nur die gesamten Fixkosten sind gleich. Pro Stück sinken sie mit der Menge.'],
  ['Der Erlös ist Preis mal Menge.', 'E(x) = p(x)·x.', 'Der Erlös ist der Gewinn minus die Kosten.', 'G = E − K, also E = G + K.'],
  ['In einem inneren Gewinnmaximum ist der Grenzerlös gleich den Grenzkosten.', 'G\'(x) = E\'(x) − K\'(x) = 0.', 'Das Gewinnmaximum liegt immer bei der Menge mit dem größten Erlös.', 'Auch die Kosten zählen. Nur bei konstanten Kosten fallen beide Stellen zusammen.'],
  ['An der Gewinnschwelle ist der Erlös gleich den Gesamtkosten.', 'Dort ist der Gewinn null.', 'An der Gewinnschwelle ist der Gewinn am größten.', 'Dort ist der Gewinn null, denn E = K.'],
  ['Bei einer Preiselastizität von −2 sinkt die Nachfrage um etwa 2 %, wenn der Preis um 1 % steigt.', 'Die Elastizität vergleicht Änderungen in Prozent.', 'Bei einer Preiselastizität von −2 sinkt die Nachfrage immer um 2 Stück, wenn der Preis um 1 Euro steigt.', 'Die Elastizität vergleicht Prozente, nicht Einheiten.'],
  ['Bei fallender, elastischer Nachfrage senkt eine kleine Preiserhöhung den Erlös.', 'Die Menge sinkt prozentual stärker, als der Preis steigt.', 'Bei fallender, unelastischer Nachfrage senkt eine kleine Preiserhöhung den Erlös.', 'Die Menge sinkt prozentual weniger, als der Preis steigt. Der Erlös steigt also.'],
  ['Die Nachfrage ist unelastisch, wenn der Betrag der Elastizität kleiner als 1 ist.', '|EL| < 1: Die Menge reagiert prozentual schwächer als der Preis.', 'Bei unelastischer Nachfrage reagiert die Menge prozentual stärker als der Preis.', 'Das wäre elastisch. Unelastisch heißt |EL| < 1.'],
  ['Die Produktionsfunktion beschreibt, welche Menge man mit einem bestimmten Faktoreinsatz herstellt.', 'Eingesetzte Faktoren gehen hinein, die Menge kommt heraus.', 'Die Produktionsfunktion ordnet jeder Menge die Gesamtkosten zu.', 'Das macht die Kostenfunktion.'],
  ['Bei x(r) = √r bringt jede weitere Faktoreinheit weniger zusätzlichen Output.', 'x\'(r) = 1/(2√r) wird mit steigendem r kleiner.', 'Bei x(r) = √r verdoppelt sich der Output, wenn man den Faktoreinsatz verdoppelt.', '√(2r) = √2·√r, also nur etwa das 1,41-Fache.'],
  ['Ist f\'(x) > 0 auf einem Intervall, dann ist f dort streng monoton steigend.', 'Die erste Ableitung gibt die Richtung an.', 'Ist f\'\'(x) > 0 auf einem Intervall, dann ist f dort immer streng monoton steigend.', 'f\'\' gibt die Krümmung an. Beispiel: x² ist für x < 0 fallend, obwohl f\'\' = 2 > 0.'],
  ['Ist f\'\'(x) < 0 auf einem Intervall, dann ist f dort konkav.', 'Die zweite Ableitung gibt die Krümmung an. Negativ heißt konkav.', 'Ist f\'\'(x) > 0 auf einem Intervall, dann ist f dort konkav.', 'f\'\' > 0 heißt konvex.'],
  ['Hat eine auf ℝ differenzierbare Funktion bei x₀ ein lokales Extremum, dann ist f\'(x₀) = 0.', 'Das ist die notwendige Bedingung.', 'Ist f\'(x₀) = 0, dann hat f bei x₀ immer ein Extremum.', 'Die Bedingung reicht nicht. Beispiel: f(x) = x³ hat bei 0 einen Sattelpunkt.'],
  ['Im Marktgleichgewicht ist die angebotene Menge gleich der nachgefragten Menge.', 'p_A(x) = p_N(x), der Markt ist geräumt.', 'Liegt der Preis über dem Gleichgewichtspreis, ist bei üblichem Verlauf die Nachfrage größer als das Angebot.', 'Bei hohem Preis wird mehr angeboten und weniger nachgefragt: Es gibt einen Angebotsüberschuss.'],
  ['Im Betriebsoptimum sind die Grenzkosten gleich den Stückkosten.', 'k\'(x) = 0 führt auf K\'(x) = K(x)/x.', 'Im Betriebsoptimum sind die Grenzkosten immer null.', 'Null ist k\'(x), die Ableitung der Stückkosten. Die Grenzkosten sind dort gleich den Stückkosten.'],
  ['Bei p(x) = a − bx mit a, b > 0 ist der Grenzerlös E\'(x) = a − 2bx.', 'E(x) = ax − bx², dann ableiten.', 'Bei p(x) = a − bx mit a, b > 0 steigt der Erlös mit jeder zusätzlichen Einheit.', 'E(x) = ax − bx² steigt nur bis x = a/(2b), danach fällt der Erlös.'],
  ['Der Definitionsbereich der Umkehrfunktion ist der Wertebereich der ursprünglichen Funktion.', 'Beim Umkehren tauschen x und y die Rollen.', 'Jede Funktion auf ℝ hat eine Umkehrfunktion auf ihrem Wertebereich.', 'Jeder y-Wert darf nur einmal vorkommen. Beispiel: x² hat auf ℝ keine Umkehrfunktion.'],
  ['Im Maximum des Erlöses ist die Nachfrage bei fallender, differenzierbarer Nachfragefunktion proportional elastisch.', 'Dort gilt |EL| = 1: Preis und Menge ändern sich prozentual gleich stark.', 'Im Maximum des Erlöses ist die Preiselastizität der Nachfrage null.', 'Im Erlösmaximum ist EL = −1, nicht 0.'],
];

/** Five economic statements, true or false (2025 OLAT part) */
export function termsTrueFalse(seed) {
  const r = rng(seed);
  let set;
  do { set = shuffle(r, BANK).slice(0, 5).map((b) => (r.int(0, 1) ? { s: b[0], why: b[1], a: 'richtig' } : { s: b[2], why: b[3], a: 'falsch' })); } while (new Set(set.map((v) => v.a)).size < 2);
  return { type: 'termsTrueFalse', seed, points: 5,
    prompt: `Sind die folgenden Aussagen richtig oder falsch?\n${set.map((v, i) => `${i + 1}) ${v.s}`).join('\n')}`,
    fields: set.map((v, i) => choice(`s${i + 1}`, `Aussage ${i + 1}`, ['richtig', 'falsch'], v.a)),
    steps: set.map((v, i) => ({ do: `${i + 1}) ${v.a}`, why: v.why })),
    trap: 'Minimum heißt variable Stückkosten, Optimum heißt gesamte Stückkosten. Elastizität heißt Prozent, nicht Einheiten.', seenIn: [2020, 2021, 2025] };
}

/** Definite integral with substitution */
export function integralDefinite(seed) {
  const r = rng(seed);
  let g, u, ua, ub, F, Fu, du, a, b, I;
  do {
    const kind = r.int(0, 4), m = r.pick([2, 3, 4, 5]), n = r.int(1, 6), A = r.int(1, 8);
    a = r.int(0, 2); b = a + r.int(1, 3);
    if (kind === 0) { const M = r.pick([0.5, -0.5, 2, -1, -2, 0.2]), N = r.int(-1, 2); u = lin(M, N); g = `${fac(A)}e^(${u})`; du = `du = ${f(M)} dx`; ua = M * a + N; ub = M * b + N; Fu = `${A / M === 1 ? '' : A / M === -1 ? '−' : f(A / M) + '·'}eᵘ`; F = (v) => A / M * Math.exp(v); }
    else if (kind === 1) { u = lin(m, n); g = `${A} / (${u})`; du = `du = ${m} dx`; ua = m * a + n; ub = m * b + n; Fu = `${fac(A, m)}ln(u)`; F = (v) => A / m * Math.log(v); }
    else if (kind === 2) { const e = r.int(2, 3), N = r.int(-3, 3); u = lin(m, N); g = `${fac(A)}(${u})${' ²³'[e - 1]}`; du = `du = ${m} dx`; ua = m * a + N; ub = m * b + N; Fu = `${fac(A, m * (e + 1))}u${'  ³⁴'[e]}`; F = (v) => A / (m * (e + 1)) * v ** (e + 1); if (!N) { ua = NaN; } }
    else if (kind === 3) { u = `x² + ${n}`; g = `${A === 1 ? '' : A}x / (${u})`; du = 'du = 2x dx'; ua = a * a + n; ub = b * b + n; Fu = `${fac(A, 2)}ln(u)`; F = (v) => A / 2 * Math.log(v); }
    else { u = `x² + ${n}`; g = `${A === 1 ? '' : A}x·√(${u})`; du = 'du = 2x dx'; ua = a * a + n; ub = b * b + n; Fu = `${fac(A, 3)}u·√u`; F = (v) => A / 3 * v ** 1.5; }
    I = F(ub) - F(ua);
  } while (!(Math.abs(I) > 0.05 && Math.abs(I) < 3000));
  return { type: 'integralDefinite', seed, points: 6,
    prompt: `Berechnen Sie das bestimmte Integral von x = ${a} bis x = ${b} über die Funktion f(x) = ${g}.\nVerwenden Sie die Substitution u = ${u} und geben Sie auch die neuen Grenzen an. Runden Sie das Ergebnis auf 2 Nachkommastellen.`,
    fields: [num('ua', 'Neue untere Grenze', ua, 0.001), num('ub', 'Neue obere Grenze', ub, 0.001), num('I', 'Wert des Integrals', I)],
    steps: [
      { do: `u = ${u},  ${du}`, why: 'u ist die innere Funktion. Ableiten liefert den Ersatz für dx.' },
      { do: `x = ${a}  ⇒  u = ${f(ua)}\nx = ${b}  ⇒  u = ${f(ub)}`, why: 'Grenzen mit umrechnen, dann muss man nicht zurück einsetzen.' },
      { do: `Stammfunktion in u: ${Fu}`, why: 'Der Faktor von du wird durch Teilen ausgeglichen.' },
      { do: `${br(F(ub))} − ${br(F(ua))} = ${f(I, 2)}`, why: 'Obere Grenze minus untere Grenze.' }],
    trap: 'Den Faktor aus der inneren Ableitung vergessen oder mit den alten x-Grenzen in u eingesetzt.', seenIn: [2021, 2025] };
}

/** Pick the right antiderivative */
export function integralChoice(seed) {
  const r = rng(seed);
  const kind = r.int(0, 5), m = r.int(2, 6), n = r.int(1, 9), A = r.pick([1, 2, 3, 4, 5, 7]), L = lin(m, n);
  const sup = ['', '', '²', '³', '⁴', '⁵', '⁶', '⁷'];
  let g, dom = '', right, wrong, steps, trap;
  if (kind === 0) {
    g = `${A} / (${L})`; dom = ', x > 0'; right = `${fac(A, m)}ln(${L})`; wrong = [`${fac(A)}ln(${L})`, `${fac(A * m)}ln(${L})`, `−${A} / (${L})²`];
    steps = [{ do: `u = ${L},  du = ${m} dx`, why: 'Innere Funktion und ihre Ableitung.' }, { do: `∫ ${A}/u · du/${m} = ${fac(A, m)}ln(u)`, why: 'Die Stammfunktion von 1/u ist ln(u). Der Faktor wird geteilt.' }];
    trap = 'Der Faktor der inneren Ableitung wird beim Integrieren geteilt, nicht multipliziert.';
  } else if (kind === 1) {
    const s = r.pick([1, -1]), M = s * m, E = lin(M, n);
    g = `${fac(A)}e^(${E})`; right = `${fac(A, M)}e^(${E})`; wrong = [`${fac(A * M)}e^(${E})`, `${fac(A)}e^(${E})`, `${fac(A, n + 1)}e^(${lin(M, n + 1)})`];
    steps = [{ do: `u = ${E},  du = ${f(M)} dx`, why: 'Der Exponent ist die innere Funktion.' }, { do: `∫ ${fac(A)}eᵘ · du/${br(M)} = ${fac(A, M)}eᵘ`, why: 'eᵘ bleibt gleich, der Faktor wird geteilt.' }];
    trap = 'Bei der e-Funktion wird der Exponent nie um 1 erhöht.';
  } else if (kind === 2) {
    const k = r.int(2, 5); g = `${fac(A)}(${L})${sup[k]}`; right = `${fac(A, m * (k + 1))}(${L})${sup[k + 1]}`;
    wrong = [`${fac(A, k + 1)}(${L})${sup[k + 1]}`, `${fac(A * m, k + 1)}(${L})${sup[k + 1]}`, `${fac(A * k * m)}(${L})${sup[k - 1]}`];
    steps = [{ do: `u = ${L},  du = ${m} dx`, why: 'Innere Funktion und ihre Ableitung.' }, { do: `${fac(A)}u${sup[k + 1]} / (${k + 1}·${m}) = ${fac(A, m * (k + 1))}u${sup[k + 1]}`, why: 'Exponent plus 1, durch den neuen Exponenten und durch die innere Ableitung teilen.' }];
    trap = 'Nur durch den neuen Exponenten geteilt und die innere Ableitung vergessen.';
  } else if (kind === 3) {
    const q = r.int(1, 8), G = poly([[m, 'x²'], [q, 'x']]), k = r.int(2, 5); dom = ', x > 0';
    g = `(${lin(2 * m * k, q * k)}) / (${G})`; right = `${k}·ln(${G})`; wrong = [`ln(${G})`, `${frac(1, k)}·ln(${G})`, `${k} / (${G})`];
    steps = [{ do: `Nenner ableiten: ${lin(2 * m, q)}`, why: 'Muster prüfen: Steht oben die Ableitung des Nenners?' }, { do: `Zähler = ${k}·(${lin(2 * m, q)})`, why: `Der Zähler ist das ${k}-Fache der Ableitung. ${k} nach vorne ziehen.` }, { do: `${k}·∫ g'(x)/g(x) dx = ${k}·ln(g(x))`, why: 'g\'/g ergibt immer ln(g).' }];
    trap = 'Den Faktor vor dem Logarithmus vergessen.';
  } else if (kind === 4) {
    const G = `1 + ${m}x³`, c = 3 * m * A; dom = ', x > 0';
    g = `${c}x² / √(${G})`; right = `${2 * A}·√(${G})`; wrong = [`${fac(A)}√(${G})`, `${fac(A, 2)}√(${G})`, `${fac(A)}ln(√(${G}))`];
    steps = [{ do: `u = ${G},  du = ${3 * m}x² dx`, why: 'Die Ableitung von u steht bis auf einen Faktor im Zähler.' }, { do: `${fac(A)}∫ u^(−1/2) du = ${fac(A)}2·√u`, why: 'Exponent −1/2 plus 1 ist 1/2. Durch 1/2 teilen heißt mal 2.' }];
    trap = 'Wurzel im Nenner heißt nicht automatisch Logarithmus.';
  } else {
    const k = r.int(1, 5), v = `x${sup[k + 1]}`, w = `x${sup[k]}`; dom = ', x > 0';
    g = `${w}·ln(x)`; right = `1/${k + 1}·${v}·ln(x) − 1/${(k + 1) ** 2}·${v}`; wrong = [`1/${k + 1}·${v}·ln(x)`, `1/${k + 1}·${v}·ln(x) − 1/${k + 1}·${v}`, `1/${k + 1}·${v}·ln(x) + 1/${(k + 1) ** 2}·${v}`];
    steps = [{ do: `u = ln(x),  v' = ${w}  ⇒  u' = 1/x,  v = 1/${k + 1}·${v}`, why: 'Produkt mit ln: partiell integrieren und u = ln(x) wählen.' }, { do: `∫ u·v' dx = u·v − ∫ u'·v dx = 1/${k + 1}·${v}·ln(x) − ∫ 1/${k + 1}·${w} dx`, why: '1/x kürzt eine Potenz von x.' }];
    trap = 'Beim partiellen Integrieren das zweite Integral vergessen.';
  }
  const all = shuffle(r, [right, ...wrong]).map((s) => `F(x) = ${s} + c`);
  steps.push({ do: `F(x) = ${right} + c`, why: 'Probe: F ableiten, es muss f herauskommen. + c gehört immer dazu.' });
  return { type: 'integralChoice', seed, points: 4,
    prompt: `Bestimmen Sie alle Stammfunktionen von f(x) = ${g}${dom}. Welche Lösung ist richtig?`,
    fields: [choice('F', 'Stammfunktionen', all, `F(x) = ${right} + c`)], steps, trap, seenIn: [2021, 2025] };
}

/** Lagrange with a budget constraint */
export function lagrange(seed) {
  const r = rng(seed);
  let a, b, p, q, x, y, B, v;
  do {
    a = r.pick([1, 1, 1, 2, 3]); b = r.pick([1, 1, 2]); p = r.int(1, 10); q = r.int(1, 10);
    const g = gcd(a * q, b * p), m = r.int(1, 12); x = a * q / g * m; y = b * p / g * m; B = p * x + q * y; v = x ** a * y ** b;
  } while (p === q || B > 600 || B < 20 || x < 2 || y < 2 || v > 200000);
  const pw = (s, e) => (e === 0 ? '' : e === 1 ? s : s + ' ²³'[e - 1]), U = `${pw('x', a)}·${pw('y', b)}`, side = poly([[p, 'x'], [q, 'y']]);
  const Lx = `${a === 1 ? '' : a}${[pw('x', a - 1), pw('y', b)].filter(Boolean).join('·')}`, Ly = `${b === 1 ? '' : b}${[pw('x', a), pw('y', b - 1)].filter(Boolean).join('·')}`;
  const lam = -a * x ** (a - 1) * y ** b / p, ratio = frac(b * p, a * q), kx = ratio === '1' ? 'x' : ratio.includes('/') ? `${ratio}·x` : `${ratio}x`;
  return { type: 'lagrange', seed, points: 10,
    prompt: `Ein Haushalt kauft zwei Güter in den Mengen x und y. Der Nutzen ist U(x, y) = ${U} mit x, y > 0. Gut 1 kostet ${p} GE, Gut 2 kostet ${q} GE pro Einheit. Das Budget von ${B} GE wird vollständig ausgegeben, es gilt also ${side} = ${B}.\nMaximieren Sie den Nutzen mit dem Lagrange-Verfahren.`,
    fields: [num('x', 'Menge x', x), num('y', 'Menge y', y), num('U', 'Maximaler Nutzen U', v)],
    steps: [
      { do: `L(x, y, λ) = ${U} + λ·(${side} − ${B})`, why: 'Zielfunktion plus λ mal Nebenbedingung. Die Nebenbedingung steht als „… = 0“ in der Klammer.' },
      { do: `L_x = ${Lx} + ${p === 1 ? '' : p}λ = 0\nL_y = ${Ly} + ${q === 1 ? '' : q}λ = 0\nL_λ = ${side} − ${B} = 0`, why: 'Nach jeder Variable ableiten. L_λ = 0 ist wieder die Nebenbedingung.' },
      { do: `${Lx.length > 1 ? `(${Lx})` : Lx} / ${p} = ${Ly.length > 1 ? `(${Ly})` : Ly} / ${q}  ⇒  y = ${kx}`, why: 'Beide Gleichungen nach −λ auflösen und gleichsetzen, dann kürzen.' },
      { do: `${p === 1 ? '' : p + '·'}${p === 1 ? 'x' : 'x'} + ${q === 1 ? '' : q + '·'}${q === 1 || !ratio.includes('/') && ratio === '1' ? kx : `(${kx})`} = ${B}  ⇒  x = ${f(x)}`, why: 'In die Nebenbedingung einsetzen.' },
      { do: `y = ${f(y)},  U = ${f(v)},  λ = ${f(lam)}`, why: 'Zurück einsetzen.' },
      { do: `Probe: ${p}·${f(x)} + ${q}·${f(y)} = ${B}`, why: 'Das Budget ist genau verbraucht. Am Rand (x = 0 oder y = 0) wäre U = 0, also ist es ein Maximum.' }],
    trap: 'Die dritte Gleichung vergessen: Ohne Nebenbedingung bekommt man nur das Verhältnis von x und y.', seenIn: [] };
}

/** All corner points of {Ax <= b, x >= 0} */
function corners(rows) {
  const all = [...rows, [-1, 0, 0], [0, -1, 0]], out = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const [a, b, c] = all[i], [d, e, g] = all[j], D = a * e - b * d;
    if (!D) continue;
    const x = (c * e - b * g) / D + 0, y = (a * g - c * d) / D + 0;
    if (all.every(([k, l, m]) => k * x + l * y <= m + 1e-9) && !out.some((p) => Math.abs(p[0] - x) + Math.abs(p[1] - y) < 1e-9)) out.push([x, y]);
  }
  return out.sort((p, q) => p[1] * (q[0] + 1e-9) - q[1] * (p[0] + 1e-9) || p[0] - q[0]);
}
/** Two-variable LP (2020, 12 P.) */
export function lpTwoVars(seed) {
  const r = rng(seed);
  let rows, c, cs, best;
  for (;;) {
    const x = r.int(2, 9) * 10, y = r.int(2, 9) * 10, w = () => [r.int(1, 4), r.int(1, 4)], [A, B, C] = [w(), w(), w()];
    rows = [[...A, A[0] * x + A[1] * y], [...B, B[0] * x + B[1] * y], [...C, C[0] * x + C[1] * y + r.int(1, 6) * 10]];
    if (A[0] * B[1] === A[1] * B[0] || A[0] * C[1] === A[1] * C[0] || B[0] * C[1] === B[1] * C[0]) continue;
    c = [r.int(2, 15) * 10, r.int(2, 15) * 10]; cs = corners(rows);
    if (cs.length !== 5 || !cs.flat().every((v) => Math.abs(v - Math.round(v)) < 1e-9)) continue; // every constraint matters, all corners are integers
    const z = cs.map((p) => c[0] * p[0] + c[1] * p[1]), top = Math.max(...z);
    if (z.filter((v) => top - v < 1e-6).length !== 1) continue;
    best = cs[z.indexOf(top)]; if (best[0] > 0 && best[1] > 0) break;
  }
  rows = shuffle(r, rows); cs = cs.map((p) => p.map((v) => Math.round(v))); best = best.map((v) => Math.round(v));
  const Z = c[0] * best[0] + c[1] * best[1], t2 = (a, b) => poly([[a, 'x₁'], [b, 'x₂']]);
  const act = rows.map((v, i) => [v, i]).filter(([v]) => v[0] * best[0] + v[1] * best[1] === v[2]);
  return { type: 'lpTwoVars', seed, points: 12,
    prompt: `Ein Betrieb stellt zwei Produkte her. Die Tabelle zeigt die Bearbeitungszeit in Stunden pro Stück und die verfügbare Kapazität jeder Maschine. Der Gewinn beträgt ${c[0]} GE pro Stück von Produkt 1 und ${c[1]} GE pro Stück von Produkt 2.\nFormulieren Sie das lineare Optimierungsproblem und bestimmen Sie die gewinnmaximalen Mengen.`,
    table: { head: ['', 'Produkt 1', 'Produkt 2', 'Kapazität in h'], rows: rows.map((v, i) => [`Maschine ${i + 1}`, ...v]) },
    fields: [int('x1', 'Menge x₁', best[0]), int('x2', 'Menge x₂', best[1]), int('Z', 'Maximaler Gewinn Z', Z)],
    steps: [
      { do: `Max Z = ${t2(...c)}`, why: 'Zielfunktion: Gewinn pro Stück mal Menge.' },
      { do: `${rows.map((v) => `${t2(v[0], v[1])} ≤ ${v[2]}`).join('\n')}\nx₁, x₂ ≥ 0`, why: 'Eine Bedingung pro Maschine. Die Nichtnegativität nicht vergessen.' },
      { do: `Ecken: ${cs.map((p) => `(${p[0]} | ${p[1]})`).join(', ')}`, why: 'Geraden zeichnen und Schnittpunkte berechnen. Nur Ecken behalten, die alle Bedingungen erfüllen.' },
      { do: `Optimale Ecke: ${act.map(([v]) => `${t2(v[0], v[1])} = ${v[2]}`).join(' und ')}\n⇒  x₁ = ${best[0]}, x₂ = ${best[1]}`, why: `Maschine ${act[0][1] + 1} und Maschine ${act[1][1] + 1} sind voll ausgelastet.` },
      { do: cs.map((p) => `Z(${p[0]} | ${p[1]}) = ${c[0] * p[0] + c[1] * p[1]}`).join('\n'), why: 'Das Optimum liegt in einer Ecke, deshalb alle Ecken vergleichen.' },
      { do: `x₁ = ${best[0]}, x₂ = ${best[1]}, Z = ${Z} GE`, why: 'Antwortsatz mit Mengen und Gewinn.' }],
    trap: 'Einen Schnittpunkt genommen, der eine andere Bedingung verletzt. Jede Ecke gegen alle Bedingungen prüfen.', seenIn: [2020] };
}

/** Inverse of a·e^(bx+c)+d (2022, 4 P.) */
export function inverseFunction(seed) {
  const r = rng(seed);
  const a = r.pick([1, 1, 2, 3, 5, -1, -2]), b = r.pick([1, 1, 2, 3, 0.5, -1, -2]), c = r.int(-4, 4); let d; do { d = r.int(-6, 8); } while (!d);
  const k = r.int(2, 9), x0 = d + a * k, v = (Math.log(k) - c) / b, E = lin(b, c), X = E === 'x' ? 'eˣ' : `e^(${E})`;
  const arg = (s) => { const top = poly([[a < 0 ? -1 : 1, s], [a < 0 ? d : -d, '']]), m = Math.abs(a); const t = a < 0 ? `${d < 0 ? '−' + -d : d} − ${s}` : top; return m === 1 ? t : `(${t})/${m}`; };
  const inner = (s) => `ln(${arg(s)})${c ? ` ${c < 0 ? '+' : '−'} ${Math.abs(c)}` : ''}`;
  const res = (s) => (b === 1 ? inner(s) : b === -1 ? `−ln(${arg(s)})${c ? ` ${c < 0 ? '−' : '+'} ${Math.abs(c)}` : ''}` : c ? `(${inner(s)}) / ${br(b)}` : `${inner(s)} / ${br(b)}`);
  return { type: 'inverseFunction', seed, points: 6,
    prompt: `Gegeben ist f(x) = ${fac(a)}${X} ${d < 0 ? '−' : '+'} ${Math.abs(d)}, x ∈ ℝ.\na) Ist f streng monoton steigend oder fallend?\nb) Bestimmen Sie die Umkehrfunktion f⁻¹ und ihren Definitionsbereich.\nc) Berechnen Sie f⁻¹(${f(x0)}). Runden Sie auf 2 Nachkommastellen.`,
    fields: [choice('m', 'a) Monotonie', ['streng monoton steigend', 'streng monoton fallend'], a * b > 0 ? 'streng monoton steigend' : 'streng monoton fallend'),
      int('g', 'b) Grenze des Definitionsbereichs von f⁻¹', d), choice('s', 'Definitionsbereich von f⁻¹', ['x > Grenze', 'x < Grenze'], a > 0 ? 'x > Grenze' : 'x < Grenze'), num('v', `c) f⁻¹(${f(x0)})`, v)],
    steps: [
      { do: `f'(x) = ${fac(1)}${a * b === 1 ? '' : a * b === -1 ? '−' : f(a * b) + '·'}${X} ${a * b > 0 ? '> 0' : '< 0'}`, why: `Die e-Funktion ist immer positiv, also entscheidet das Vorzeichen davor: ${a * b > 0 ? 'steigend' : 'fallend'}. Deshalb ist f umkehrbar.` },
      { do: `y = ${fac(a)}${X} ${d < 0 ? '−' : '+'} ${Math.abs(d)}  ⇒  ${X} = ${arg('y')}`, why: 'Schritt für Schritt nach der e-Funktion auflösen.' },
      { do: `${E} = ln(${arg('y')})  ⇒  x = ${res('y')}`, why: 'Logarithmieren, dann nach x auflösen.' },
      { do: `f⁻¹(x) = ${res('x')}`, why: 'Variablen tauschen.' },
      { do: `${arg('x')} > 0  ⇒  x ${a > 0 ? '>' : '<'} ${f(d)}\nD = ${a > 0 ? `(${f(d)}; ∞)` : `(−∞; ${f(d)})`}`, why: 'Das Argument des ln muss positiv sein. Das ist gleichzeitig der Wertebereich von f.' },
      { do: `f⁻¹(${f(x0)}) = ${c ? `(ln(${k}) ${c < 0 ? '+' : '−'} ${Math.abs(c)})` : `ln(${k})`}${b === 1 ? '' : ` / ${br(b)}`} = ${f(v, 2)}`, why: 'Einsetzen. Probe: f an dieser Stelle ergibt wieder den Ausgangswert.' }],
    trap: 'Den Definitionsbereich von f⁻¹ vergessen: Das Argument des ln muss größer als null sein.', seenIn: [2020, 2022] };
}

/** Annuity loan, first two months (2020, 7 P.) */
export function annuity(seed) {
  const r = rng(seed);
  let S, z, t;
  do { S = r.int(6, 45) * 10000; z = r.pick([1.2, 1.5, 1.8, 2, 2.4, 3, 3.6, 4, 4.5, 6]); t = r.pick([1, 2, 2, 3, 4]); } while (Math.abs(S * (z + t) / 12 - Math.round(S * (z + t) / 12)) > 1e-6);
  const c2 = (x) => Math.round(x * 100 + 1e-6) / 100, R = c2(S * (z + t) / 1200), Z1 = c2(S * z / 1200), T1 = c2(R - Z1), S1 = c2(S - T1), Z2 = c2(S1 * z / 1200), T2 = c2(R - Z2), S2 = c2(S1 - T2);
  const g = (x) => { const [a, b] = x.toFixed(2).split('.'); return `${a.replace(/\B(?=(\d{3})+$)/g, '.')},${b}`; }, e = (id, l, v) => num(id, l, v, 0.021), big = g(S).slice(0, -3);
  return { type: 'annuity', seed, points: 7,
    prompt: `Sie nehmen ein Annuitätendarlehen über ${big} € auf. Der Zinssatz beträgt ${f(z)} % p. a., die anfängliche Tilgung ${f(t)} % p. a. Gezahlt wird monatlich eine gleich hohe Rate.\nErstellen Sie den Kontenplan für die ersten beiden Monate. Runden Sie jeden Betrag auf Cent.`,
    fields: [e('R', 'Monatliche Rate', R), e('Z1', 'Monat 1: Zinsen', Z1), e('T1', 'Monat 1: Tilgung', T1), e('S1', 'Monat 1: Restschuld', S1), e('Z2', 'Monat 2: Zinsen', Z2), e('T2', 'Monat 2: Tilgung', T2), e('S2', 'Monat 2: Restschuld', S2)],
    steps: [
      { do: `Rate = ${big} · (${f(z)} % + ${f(t)} %) / 12 = ${g(R)} €`, why: 'Zins und Anfangstilgung addieren, auf 12 Monate verteilen. Die Rate bleibt immer gleich.' },
      { do: `Zinsen 1 = ${big} · ${f(z)} % / 12 = ${g(Z1)} €`, why: 'Zinsen immer auf die aktuelle Restschuld.' },
      { do: `Tilgung 1 = ${g(R)} − ${g(Z1)} = ${g(T1)} €\nRestschuld 1 = ${big} − ${g(T1)} = ${g(S1)} €`, why: 'Was von der Rate übrig bleibt, tilgt das Darlehen.' },
      { do: `Zinsen 2 = ${g(S1)} · ${f(z)} % / 12 = ${g(Z2)} €`, why: 'Jetzt mit der neuen Restschuld rechnen.' },
      { do: `Tilgung 2 = ${g(R)} − ${g(Z2)} = ${g(T2)} €\nRestschuld 2 = ${g(S1)} − ${g(T2)} = ${g(S2)} €`, why: 'Die Zinsen sinken, deshalb steigt die Tilgung.' }],
    trap: 'Im zweiten Monat die Zinsen wieder vom ursprünglichen Darlehen berechnet.', seenIn: [2020] };
}

/** Present value of an annuity in arrears (2020, 6 P.) */
export function annuityValue(seed) {
  const r = rng(seed), b = r.int(2, 40) * 500, n = r.int(4, 25), z = r.pick([2, 2.5, 3, 4, 5, 6]), q = 1 + z / 100, bf = (1 - q ** -n) / (q - 1), PV = b * bf, FV = PV * q ** n;
  const g = (x) => { const [a, c] = x.toFixed(2).split('.'); return `${a.replace(/\B(?=(\d{3})+$)/g, '.')},${c}`; };
  return { type: 'annuityValue', seed, points: 6,
    prompt: `Sie erhalten ${n} Jahre lang jeweils am Jahresende ${g(b).slice(0, -3)} €. Der Zinssatz beträgt ${f(z)} % p. a.\na) Wie hoch ist der Barwert dieser Zahlungen heute?\nb) Wie hoch ist der Endwert nach ${n} Jahren?\nRunden Sie auf volle Euro.`,
    fields: [num('PV', 'a) Barwert in €', PV, Math.max(1, PV * 0.0005)), num('FV', 'b) Endwert in €', FV, Math.max(1, FV * 0.0005))],
    steps: [
      { do: `q = 1 + ${f(z)}/100 = ${f(q)}`, why: 'Zinsfaktor bilden.' },
      { do: `Barwert = b·(1 − q⁻ⁿ)/(q − 1)\n= ${g(b).slice(0, -3)}·(1 − ${f(q)}^(−${n}))/${f(q - 1)}`, why: 'Nachschüssig heißt: Die Zahlung kommt am Jahresende. Dafür gilt diese Formel.' },
      { do: `≈ ${g(b).slice(0, -3)}·${f(bf, 6)} = ${g(PV)} €`, why: 'Den Rentenbarwertfaktor nicht zu früh runden.' },
      { do: `Endwert = Barwert·qⁿ = ${g(PV)}·${f(q)}^${n} = ${g(FV)} €`, why: 'Den Barwert über alle Jahre aufzinsen.' }],
    trap: 'Vorzeichen im Exponenten vergessen: Beim Barwert steht q⁻ⁿ.', seenIn: [2020] };
}

/** Linear demand: elasticity and revenue (2021 resit, 10 P.) */
export function elasticityLinear(seed) {
  const r = rng(seed);
  let a, b, p, el;
  do { b = r.pick([0.5, 1, 2, 3, 4, 5, 8, 10]); a = r.int(4, 60) * 10; p = r.int(1, Math.max(1, Math.floor(a / b * 0.9))); if (r.int(0, 7) === 0) p = a / (2 * b); el = -b * p / (a - b * p); } while (a - b * p < a * 0.08 || !Number.isInteger(p) || el > -0.05 || (Math.abs(el + 1) > 1e-9 && Math.abs(el + 1) < 0.03));
  const x = a - b * p, abs = Math.abs(el), one = Math.abs(abs - 1) < 1e-9;
  const grade = one ? 'proportional elastisch' : abs > 1 ? 'elastisch' : 'unelastisch', eff = one ? 'bleibt etwa gleich' : abs > 1 ? 'sinkt' : 'steigt', k = b === 1 ? '' : f(b);
  return { type: 'elasticityLinear', seed, points: 10,
    prompt: `Die Nachfrage nach einem Gut ist x(p) = ${a} − ${k}p mit 0 ≤ p ≤ ${f(a / b, 2)}.\na) Berechnen Sie die Preiselastizität der Nachfrage bei p = ${p} GE. Runden Sie auf 2 Nachkommastellen. Wie lautet der Grad der Elastizität?\nb) Wie verändert sich der Erlös bei einer kleinen Preiserhöhung?\nc) Bei welchem Preis ist die Nachfrage proportional elastisch?`,
    fields: [num('e', `a) EL(${p})`, el, Math.max(0.0101, abs * 0.002)), choice('g', 'Grad der Elastizität', ['elastisch', 'unelastisch', 'proportional elastisch'], grade), choice('E', 'b) Der Erlös', ['steigt', 'sinkt', 'bleibt etwa gleich'], eff), num('p1', 'c) Preis mit |EL| = 1', a / (2 * b))],
    steps: [
      { do: `x'(p) = −${f(b)}`, why: 'Ableitung einer Geraden: die Steigung.' },
      { do: `EL(p) = x'(p)·p / x(p) = −${k}p / (${a} − ${k}p)`, why: 'Definition der Elastizität: Ableitung mal p durch x.' },
      { do: `x(${p}) = ${f(x)}\nEL(${p}) = −${f(b)}·${p} / ${f(x)} = ${f(el, 2)}`, why: one ? 'Steigt der Preis um 1 %, sinkt die Nachfrage um etwa 1 %.' : `Steigt der Preis um 1 %, sinkt die Nachfrage um etwa ${f(abs, 2)} %.` },
      { do: `|EL| ${one ? '= 1' : abs > 1 ? '> 1' : '< 1'}  ⇒  ${grade}, der Erlös ${eff}`, why: one ? 'Preis und Menge ändern sich prozentual gleich stark. Das ist das Erlösmaximum.' : abs > 1 ? 'Die Menge sinkt prozentual stärker, als der Preis steigt.' : 'Die Menge sinkt prozentual schwächer, als der Preis steigt.' },
      { do: `${k}p / (${a} − ${k}p) = 1  ⇒  ${poly([[2 * b, 'p']])} = ${a}${2 * b === 1 ? '' : `  ⇒  p = ${f(a / (2 * b), 2)}`}`, why: 'Betrag gleich 1 setzen. EL = +1 geht hier nicht, weil die Elastizität negativ ist.' }],
    trap: 'Die Steigung allein ist nicht die Elastizität. Man muss noch mit p/x multiplizieren.', seenIn: [2021] };
}

/** Revenue maximum, exponential or linear (2022, 19 P. incl. equilibrium) */
export function erloesMax(seed) {
  const r = rng(seed);
  const round = 'Runden Sie auf 2 Nachkommastellen.';
  let p, x, pr, E, steps, trap;
  if (r.int(0, 2)) {
    const a = r.int(2, 50) * 10, b = r.pick([0.01, 0.02, 0.04, 0.05, 0.1, 0.2, 0.25, 0.4, 0.5]), e = `e^(−${f(b)}x)`;
    p = `${a}·${e}`; x = 1 / b; pr = a / Math.E; E = x * pr;
    steps = [{ do: `E(x) = p(x)·x = ${a}x·${e}`, why: 'Erlös = Preis mal Menge.' },
      { do: `E'(x) = ${a}·${e} + ${a}x·(−${f(b)})·${e}\n= ${a}·${e}·(1 − ${f(b)}x)`, why: 'Produktregel und Kettenregel, dann die e-Funktion ausklammern.' },
      { do: `1 − ${f(b)}x = 0  ⇒  x = 1/${f(b)} = ${f(x)}`, why: 'Die e-Funktion wird nie null, also muss die Klammer null sein.' },
      { do: `E' > 0 für x < ${f(x)},  E' < 0 für x > ${f(x)}  ⇒  Maximum`, why: 'Vorzeichenwechsel von + nach −.' },
      { do: `p(${f(x)}) = ${a}·e⁻¹ = ${f(pr, 2)}\nE(${f(x)}) = ${f(x)}·${a}/e = ${f(E, 2)}`, why: 'Erst einsetzen, am Ende runden.' }];
    trap = 'Nur p(x) abgeleitet statt E(x) = p(x)·x, oder die Produktregel vergessen.';
  } else {
    const b = r.pick([0.2, 0.5, 1, 2, 3, 4, 5]), a = r.int(3, 60) * 10, k = b === 1 ? '' : f(b);
    p = `${a} − ${k}x`; x = a / (2 * b); pr = a / 2; E = x * pr;
    steps = [{ do: `E(x) = p(x)·x = ${a}x − ${k}x²`, why: 'Erlös = Preis mal Menge. Beide Summanden mit x multiplizieren.' },
      { do: `E'(x) = ${poly([[a, ''], [-2 * b, 'x']])} = 0  ⇒  x = ${f(x, 2)}`, why: 'Notwendige Bedingung.' },
      { do: `E''(x) = −${f(2 * b)} < 0  ⇒  Maximum`, why: 'Hinreichende Bedingung.' },
      { do: `p(${f(x, 2)}) = ${f(pr)}\nE(${f(x, 2)}) = ${f(E, 2)}`, why: 'Mit dem ungerundeten x weiterrechnen.' }];
    trap = 'p(x) statt E(x) maximiert, oder den zugehörigen Preis vergessen.';
  }
  return { type: 'erloesMax', seed, points: 9,
    prompt: `Für ein Produkt gilt die Preis-Absatz-Funktion p(x) = ${p}, x ≥ 0.\nBestimmen Sie die Menge, bei der der Erlös maximal ist, den zugehörigen Preis und den maximalen Erlös. ${round}`,
    fields: [num('x', 'Erlösmaximale Menge x', x), num('p', 'Zugehöriger Preis p', pr), num('E', 'Maximaler Erlös E', E)], steps, trap, seenIn: [2022] };
}

export const GENERATORS = { betriebsminimum, lgs3, extremaCubic, area, gaps, termsTrueFalse, integralDefinite, integralChoice, lagrange, lpTwoVars, inverseFunction, annuity, annuityValue, elasticityLinear, erloesMax };

/** generator -> exam type id (see tools/mathe.mjs) */
export const TYPE_OF = { betriebsminimum: 'betriebsminimum_optimum', lgs3: 'lgs_inverse', extremaCubic: 'extrema_1var', area: 'flaechenberechnung', gaps: 'kurvendiskussion_lücken', termsTrueFalse: 'oek_begriffe_mc',
  integralDefinite: 'integral_unbestimmt', integralChoice: 'integral_unbestimmt', lagrange: 'lagrange', lpTwoVars: 'lineare_optimierung', inverseFunction: 'umkehrfunktion_eigenschaften', annuity: 'finanzmathematik', annuityValue: 'finanzmathematik',
  elasticityLinear: 'elastizitaet', erloesMax: 'marktgleichgewicht_erloes' };

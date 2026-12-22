/**
 * Task generators, part 3: Mathematik (Helmer), the topics of this year's sheets A1-A5 and scripts W1-W5
 * that no generator covered. Same contract as mathe2.js. steps may carry a table: { do, why, tab: { head, rows, mark:[r,c] } }.
 */
import { rng } from './rechner.js';
import { f } from './mathe.js';
import { rd, num, int, choice, br, poly, lin, frac, fac, shuffle, gcd } from './mathe2.js';

const SUP = ['', '', '²', '³', '⁴', '⁵', '⁶', '⁷'];
const pw = (v, n) => (n === 0 ? '' : v + SUP[n]);
const mul = (...a) => a.filter(Boolean).join('·') || '1';
const co = (c, v) => poly([[c, v]]);
const set = (id, label, values, tol = 0.02) => ({ id, label, kind: 'numSet', answer: values.map((v) => rd(v)), tol });
const seq = (id, label, values) => ({ id, label, kind: 'sequence', answer: values.map(String) });
const pct = (id, label, value) => num(id, label, value, 0.06);

/* ---------- Ableiten (A2, 1 to 10) ---------- */
export function derivative(seed) {
  const r = rng(seed), kind = r.int(0, 9), A = r.pick([2, 3, 4, 5, 6]), m = r.int(2, 5), n = r.int(1, 6);
  let g, right, wrong, steps, trap, x0, D, dom = '';
  if (kind === 0) {
    const M = r.pick([1, -1]) * m, E = lin(M, n); x0 = 1; D = (x) => A * M * Math.exp(M * x + n);
    g = `${A}·e^(${E})`; right = `${f(A * M)}·e^(${E})`; wrong = [`${A}·e^(${E})`, `${A}·(${E})·e^(${E})`, `${f(A * M)}·e^(${lin(M, n - 1)})`];
    steps = [{ do: `Exponent ableiten: (${E})' = ${f(M)}`, why: 'Bei e hoch etwas kommt die Ableitung des Exponenten als Faktor nach vorne, nicht der Exponent selbst.' }];
    trap = 'Den Exponenten selbst als Faktor genommen oder den Exponenten verändert. Er bleibt genau so stehen.';
  } else if (kind === 1) {
    const E = co(-m, 'x²'); x0 = 0.5; D = (x) => -2 * m * A * x * Math.exp(-m * x * x);
    g = `${A}·e^(${E})`; right = `${co(-2 * m * A, 'x')}·e^(${E})`; wrong = [`${A}·e^(${E})`, `${co(-m * A, 'x²')}·e^(${E})`, `${co(-2 * m * A, 'x')}·e^(${co(-2 * m, 'x')})`];
    steps = [{ do: `Exponent ableiten: (${E})' = ${co(-2 * m, 'x')}`, why: 'Kettenregel: äußere Funktion stehen lassen, innere Ableitung davor.' }];
    trap = 'Den Exponenten nur abgeschrieben statt abgeleitet.';
  } else if (kind === 2) {
    const B = r.pick([4, 6, 8, 10, 12, 16, 20, 32]); x0 = r.pick([1, 4, 9, 16, 25]); dom = ', x > 0'; D = (x) => B / 2 / Math.sqrt(x);
    g = `${B}·√x`; right = `${B / 2}/√x`; wrong = [`${B / 2}·√x`, `${B}/√x`, `−${B / 2}/(x²·√x)`];
    steps = [{ do: `√x = x^(1/2)`, why: 'Wurzel zuerst als Potenz schreiben.' }, { do: `${B}·(1/2)·x^(−1/2) = ${B / 2}/√x`, why: 'Exponent nach vorne, dann um 1 kleiner: 1/2 − 1 = −1/2. Minus im Exponenten heißt: ab in den Nenner.' }];
    trap = 'Beim Exponenten verrechnet. 1/2 − 1 ist −1/2, nicht −2,5.';
  } else if (kind === 3) {
    const k = r.int(2, 4), v = pw('x', k), w = co(k, pw('x', k - 1)); x0 = 1; D = (x) => (x ** k + k * x ** (k - 1)) * Math.exp(x);
    g = `${v}·eˣ`; right = `(${v} + ${w})·eˣ`; wrong = [`${w}·eˣ`, `(${v} − ${w})·eˣ`, `${co(k, v)}·eˣ`];
    steps = [{ do: `u = ${v}, u' = ${w}\nv = eˣ, v' = eˣ`, why: 'Produkt aus zwei Funktionen mit x: Produktregel.' }, { do: `u'·v + u·v' = ${w}·eˣ + ${v}·eˣ`, why: 'eˣ ausklammern macht es übersichtlich.' }];
    trap = 'Beide Teile einzeln abgeleitet und malgenommen. Dafür gibt es die Produktregel.';
  } else if (kind === 4) {
    const k = r.int(2, 4), v = pw('x', k), w = pw('x', k - 1); x0 = 2; dom = ', x > 0'; D = (x) => k * x ** (k - 1) * Math.log(x) + x ** (k - 1);
    g = `${v}·ln(x)`; right = `${co(k, w)}·ln(x) + ${w}`; wrong = [`${co(k, w)}·ln(x)`, `${co(k, w)}/x`, `${co(k, w)}·ln(x) + ${v}`];
    steps = [{ do: `u = ${v}, u' = ${co(k, w)}\nv = ln(x), v' = 1/x`, why: 'Produktregel. Die Ableitung von ln(x) ist 1/x.' }, { do: `${co(k, w)}·ln(x) + ${v}·1/x`, why: `${v} durch x ist ${w}.` }];
    trap = 'Den zweiten Teil der Produktregel vergessen.';
  } else if (kind === 5) {
    let a, b, c, d; do { a = r.int(1, 6); b = r.int(-6, 6); c = r.int(1, 4); d = r.int(1, 6); } while (!b || Math.abs(a * d - b * c) < 2); const q = a * d - b * c, N = lin(c, d); x0 = r.pick([0, 1, 2]); D = (x) => q / (c * x + d) ** 2;
    g = `(${lin(a, b)})/(${N})`; right = `${f(q)}/(${N})²`; wrong = [frac(a, c), `${f(-q)}/(${N})²`, `${f(q)}/(${N})`];
    steps = [{ do: `u = ${lin(a, b)}, u' = ${a}\nv = ${N}, v' = ${c}`, why: 'Bruch mit x oben und unten: Quotientenregel.' }, { do: `(u'·v − u·v')/v² = (${a}·(${N}) − (${lin(a, b)})·${c})/(${N})²`, why: 'Reihenfolge merken: erst oben abgeleitet mal unten, dann minus.' }, { do: `Zähler: ${f(a * d)} − ${br(b * c)} = ${f(q)}`, why: 'Die Teile mit x heben sich auf. Achtung beim Minus vor der Klammer.' }];
    trap = 'Zähler und Nenner einzeln abgeleitet oder die Reihenfolge im Zähler vertauscht.';
  } else if (kind === 6) {
    const a = r.int(1, 3), b = r.int(1, 4), k = r.int(3, 5), I = `${co(a, 'x²')} + ${b}`; x0 = 1; D = (x) => k * (a * x * x + b) ** (k - 1) * 2 * a * x;
    g = `(${I})${SUP[k]}`; right = `${2 * a * k}x·(${I})${SUP[k - 1]}`; wrong = [`${k}·(${I})${SUP[k - 1]}`, `${2 * a * k}x·(${I})${SUP[k]}`, `${k}·(${2 * a}x)${SUP[k - 1]}`];
    steps = [{ do: `Außen: ${k}·(…)${SUP[k - 1]}\nInnen: (${I})' = ${2 * a}x`, why: 'Kettenregel: außen ableiten, innen stehen lassen, mal innere Ableitung.' }];
    trap = 'Die innere Ableitung vergessen.';
  } else if (kind === 7) {
    const a = r.int(2, 5), b = r.int(1, 9), I = `${a}x² + ${b}`; x0 = r.int(1, 2); D = (x) => 2 * a * x / (a * x * x + b);
    g = `ln(${I})`; right = `${2 * a}x/(${I})`; wrong = [`1/(${I})`, `${2 * a}x·ln(${I})`, `1/(${2 * a}x)`];
    steps = [{ do: `(${I})' = ${2 * a}x`, why: 'Bei ln steht das Innere im Nenner und seine Ableitung im Zähler.' }];
    trap = 'Die innere Ableitung im Zähler vergessen.';
  } else if (kind === 8) {
    const k = r.int(2, 4); x0 = r.pick([1, 2]); dom = ', x > 0'; D = (x) => -k * A / x ** (k + 1);
    g = `${A}/${pw('x', k)}`; right = `−${k * A}/${pw('x', k + 1)}`; wrong = [`−${k * A}/${pw('x', k - 1)}`, `${k * A}/${pw('x', k + 1)}`, `${A}/(${co(k, pw('x', k - 1))})`];
    steps = [{ do: `${A}/${pw('x', k)} = ${A}·x^(−${k})`, why: 'Erst als Potenz mit negativem Exponenten schreiben.' }, { do: `${A}·(−${k})·x^(−${k + 1})`, why: `Exponent um 1 kleiner: −${k} − 1 = −${k + 1}.` }];
    trap = 'Der negative Exponent wird beim Ableiten noch kleiner, nicht größer.';
  } else {
    const a = r.pick([1, 3, 5, 8]), b = r.int(1, 9), I = `${co(a, 'x²')} + ${b}`; x0 = r.int(1, 2); D = (x) => a * x / Math.sqrt(a * x * x + b);
    g = `√(${I})`; right = `${co(a, 'x')}/√(${I})`; wrong = [`1/(2·√(${I}))`, `${2 * a}x/√(${I})`, `${co(a, 'x')}·√(${I})`];
    steps = [{ do: `Außen: 1/(2·√(…))\nInnen: (${I})' = ${2 * a}x`, why: 'Wurzel ist hoch 1/2, dazu die innere Ableitung.' }, { do: `${2 * a}x/(2·√(${I})) = ${right}`, why: 'Durch 2 kürzen.' }];
    trap = 'Die innere Ableitung vergessen oder die 2 im Nenner nicht gekürzt.';
  }
  const opts = shuffle(r, [right, ...wrong]).map((s) => `f'(x) = ${s}`), v = D(x0);
  steps.push({ do: `f'(x) = ${right}`, why: 'Das ist die Ableitungsfunktion.' }, { do: `f'(${f(x0)}) = ${f(v)}`, why: 'So steil ist f an dieser Stelle.' });
  return { type: 'derivative', seed, points: 4, prompt: `Bestimmen Sie die erste Ableitung von f(x) = ${g}${dom}. Welche Ableitung ist richtig? Berechnen Sie danach f'(${f(x0)}) auf 2 Nachkommastellen.`,
    fields: [choice('d', 'Ableitung', opts, `f'(x) = ${right}`), num('v', `f'(${f(x0)})`, v)], steps, trap, seenIn: [2020, 2021, 2022] };
}

/* ---------- Grenzwerte (A1 11, 13; W2 16) ---------- */
export function limits(seed) {
  const r = rng(seed), kind = r.int(0, 7), a = r.int(2, 9), b = r.int(2, 9), c = r.int(1, 9);
  let expr, to, form, L, steps, trap;
  if (kind === 0) { const e = r.int(1, 6); expr = `(${a}x² + ${co(c, 'x')})/(${b}x² + ${e})`; to = 'x → ∞'; form = '∞/∞'; L = a / b; steps = [{ do: `Höchste Potenz oben: ${a}x², unten: ${b}x²`, why: 'Für sehr große x zählt nur die höchste Potenz.' }, { do: `${a}x²/(${b}x²) = ${frac(a, b)}`, why: 'Gleicher Grad: die Zahlen davor teilen.' }]; trap = 'Zahlen ohne x miteinander geteilt. Entscheidend ist die höchste Potenz.'; }
  else if (kind === 1) { expr = `(${a}x + ${c})/(${b}x³ + x)`; to = 'x → ∞'; form = '∞/∞'; L = 0; steps = [{ do: 'Grad oben 1, Grad unten 3', why: 'Der Nenner wächst viel schneller.' }, { do: 'Grenzwert 0', why: 'Nenner gewinnt, der Bruch geht gegen 0.' }]; trap = '∞/∞ ist nicht automatisch 1.'; }
  else if (kind === 2) { expr = `(e^(${a}x) − 1)/(${b}x)`; to = 'x → 0'; form = '0/0'; L = a / b; steps = [{ do: 'Einsetzen: (1 − 1)/0 = 0/0', why: 'Unbestimmter Ausdruck, also Regel von de l’Hospital.' }, { do: `Oben ableiten: ${a}·e^(${a}x), unten ableiten: ${b}`, why: 'Zähler und Nenner getrennt ableiten, keine Quotientenregel.' }, { do: `x = 0 einsetzen: ${a}·1/${b} = ${frac(a, b)}`, why: 'e⁰ ist 1.' }]; trap = 'Quotientenregel statt getrennt abzuleiten.'; }
  else if (kind === 3) { expr = `ln(${a}x + 1)/(${b}x)`; to = 'x → 0'; form = '0/0'; L = a / b; steps = [{ do: 'Einsetzen: ln(1)/0 = 0/0', why: 'ln(1) ist 0, also unbestimmt.' }, { do: `Oben: ${a}/(${a}x + 1), unten: ${b}`, why: 'Getrennt ableiten, bei ln die innere Ableitung nicht vergessen.' }, { do: `x = 0: ${a}/${b}${gcd(a, b) > 1 ? ` = ${frac(a, b)}` : ''}`, why: 'Einsetzen.' }]; trap = `Die innere Ableitung ${a} vergessen.`; }
  else if (kind === 4) { expr = `(${co(b, 'x²')} − ${b * a * a})/(x − ${a})`; to = `x → ${a}`; form = '0/0'; L = 2 * a * b; steps = [{ do: `Einsetzen: 0/0`, why: 'Oben und unten wird es null.' }, { do: `${b}·(x − ${a})·(x + ${a})/(x − ${a}) = ${b}·(x + ${a})`, why: 'Dritte binomische Formel, dann kürzen. Oder l’Hospital.' }, { do: `x = ${a}: ${b}·${2 * a} = ${L}`, why: 'Jetzt darf man einsetzen.' }]; trap = '0/0 als „nicht definiert“ stehen gelassen. Der Grenzwert existiert trotzdem.'; }
  else if (kind === 5) { expr = `${a}x·e^(−${b}x)`; to = 'x → ∞'; form = '∞·0'; L = 0; steps = [{ do: `Umschreiben: ${a}x/e^(${b}x), das ist ∞/∞`, why: 'Als Bruch schreiben, dann gilt l’Hospital.' }, { do: `${a}/(${b}·e^(${b}x)) → 0`, why: 'Der Nenner wächst ins Unendliche.' }]; trap = 'Bei Unendlich mal null geraten. e wächst schneller als jede Potenz.'; }
  else if (kind === 6) { expr = `ln(${a}x + 1)/e^(${b}x)`; to = 'x → ∞'; form = '∞/∞'; L = 0; steps = [{ do: `Oben: ${a}/(${a}x + 1), unten: ${b}·e^(${b}x)`, why: 'Regel von de l’Hospital: getrennt ableiten.' }, { do: `${a}/((${a}x + 1)·${b}·e^(${b}x)) → 0`, why: 'Fester Zähler, riesiger Nenner.' }]; trap = 'Beim Doppelbruch durcheinandergekommen. Der Nenner aus dem Zähler wandert nach unten.'; }
  else { const A = r.int(2, 9) * 10, B = r.int(2, 20) * 100, zero = r.int(0, 1); expr = `${A}·e^(−${B}/x)`; to = zero ? 'x → 0, x > 0' : 'x → ∞'; form = 'kein unbestimmter Ausdruck'; L = zero ? 0 : A; steps = [{ do: zero ? `−${B}/x → −∞` : `−${B}/x → 0`, why: 'Erst den Exponenten ansehen.' }, { do: zero ? 'e^(−∞) → 0, also Grenzwert 0' : `e⁰ = 1, also Grenzwert ${A}`, why: 'Dann die e-Funktion.' }]; trap = 'l’Hospital darf man nur bei 0/0 oder ∞/∞ benutzen.'; }
  return { type: 'limits', seed, points: 4, prompt: `Bestimmen Sie den Grenzwert von f(x) = ${expr} für ${to}.\nWelche Form entsteht beim Einsetzen? Wie lautet der Grenzwert?`,
    fields: [choice('f', 'Form beim Einsetzen', ['0/0', '∞/∞', '∞·0', 'kein unbestimmter Ausdruck'], form), num('L', 'Grenzwert', L, 0.011)], steps, trap, seenIn: [2021, 2022] };
}

/* ---------- Wendepunkt und Ertragsgesetz (A2 18; W2 33 to 39) ---------- */
export function turning(seed) {
  const r = rng(seed);
  if (r.int(0, 1)) {
    const a = r.pick([0.1, 0.25, 0.5, 1, 2]), w = r.int(2, 10), g = r.int(1, 20), b = rd(3 * a * w), c = rd(3 * a * w * w + g), F = r.int(2, 40) * 10, K = (x) => a * x ** 3 - b * x * x + c * x + F;
    return { type: 'turning', seed, points: 8, prompt: `Gegeben ist die ertragsgesetzliche Kostenfunktion K(x) = ${poly([[a, 'x³'], [-b, 'x²'], [c, 'x'], [F, '']])}, x ≥ 0.\na) Bestimmen Sie den Wendepunkt.\nb) Wie hoch sind dort die Grenzkosten?\nc) Wie ist K links vom Wendepunkt gekrümmt?`,
      fields: [int('w', 'a) Wendestelle x', w), num('y', 'K an der Wendestelle', K(w)), num('g', 'b) Grenzkosten an der Wendestelle', g), choice('k', 'c) Links vom Wendepunkt', ['konkav (Rechtskurve)', 'konvex (Linkskurve)'], 'konkav (Rechtskurve)')],
      steps: [{ do: `K'(x) = ${poly([[3 * a, 'x²'], [-2 * b, 'x'], [c, '']])}\nK''(x) = ${poly([[6 * a, 'x'], [-2 * b, '']])}`, why: 'Für den Wendepunkt braucht man die zweite Ableitung.' }, { do: `K''(x) = 0  ⇒  x = ${f(2 * b)}/${f(6 * a)} = ${w}`, why: 'Notwendige Bedingung.' }, { do: `K'''(x) = ${f(6 * a)} ≠ 0  ⇒  Wendepunkt`, why: 'Hinreichende Bedingung: die dritte Ableitung ist nicht null.' }, { do: `K(${w}) = ${f(K(w))}`, why: 'In K einsetzen. Ein Punkt braucht beide Koordinaten.' }, { do: `K'(${w}) = ${f(g)}`, why: 'Am Wendepunkt sind die Grenzkosten am kleinsten.' }, { do: `K''(0) = ${f(-2 * b)} < 0  ⇒  konkav`, why: 'Links steigen die Kosten immer langsamer, rechts immer schneller.' }],
      trap: 'K\' = 0 gesetzt statt K\'\' = 0. K\' = 0 wäre ein Extrempunkt.', seenIn: [] };
  }
  const a = r.pick([0.1, 0.2, 0.5, 1]), q = r.int(3, 14) * 2, p = -2 * r.int(0, 2), b = rd(1.5 * a * (p + q)), c = rd(-3 * a * p * q), X = (x) => -a * x ** 3 + b * x * x + c * x, w = (p + q) / 2;
  return { type: 'turning', seed, points: 10, prompt: `Gegeben ist die ertragsgesetzliche Produktionsfunktion x(r) = ${poly([[-a, 'r³'], [b, 'r²'], [c, 'r']])}, r ≥ 0.\na) Bestimmen Sie die Sättigungsgrenze und den maximalen Output.\nb) Bestimmen Sie die Schwelle des Ertragsgesetzes.`,
    fields: [int('s', 'a) Sättigungsgrenze r', q), num('x', 'Maximaler Output', X(q)), int('w', 'b) Schwelle des Ertragsgesetzes r', w)],
    steps: [{ do: `x'(r) = ${poly([[-3 * a, 'r²'], [2 * b, 'r'], [c, '']])}`, why: 'Die Sättigungsgrenze ist die Stelle mit dem größten Output, also ein Maximum.' }, { do: `x'(r) = 0  ⇒  ${poly([[1, 'r²'], [-(p + q), 'r'], [p * q, '']])} = 0  ⇒  r = ${f(q)} oder r = ${f(p)}`, why: `Durch ${f(-3 * a)} teilen. ${p < 0 ? 'Ein negativer Einsatz ist ökonomisch nicht sinnvoll.' : 'Bei r = 0 wird nichts produziert.'}` }, { do: `x''(r) = ${poly([[-6 * a, 'r'], [2 * b, '']])}\nx''(${q}) = ${f(-6 * a * q + 2 * b)} < 0  ⇒  Maximum`, why: 'Das Vorzeichen entscheidet, nicht nur „ungleich null“.' }, { do: `x(${q}) = ${f(X(q))}`, why: 'In die Produktionsfunktion einsetzen.' }, { do: `x''(r) = 0  ⇒  r = ${f(2 * b)}/${f(6 * a)} = ${f(w)}`, why: 'Die Schwelle des Ertragsgesetzes ist der Wendepunkt: ab hier wächst der Output langsamer.' }],
    trap: 'Schwelle und Sättigungsgrenze vertauscht. Schwelle = Wendepunkt, Sättigung = Maximum.', seenIn: [] };
}

/* ---------- ganze Kurvendiskussion mit Skizze (A2 23 to 29) ---------- */
/** Points for the sketch, cut where the curve leaves the picture. */
const plot = (F, x0, x1, y0, y1, marks, extra = {}) => { const pts = []; for (let i = 0; i <= 160; i++) { const x = x0 + (x1 - x0) * i / 160, y = F(x); pts.push(Number.isFinite(y) && y >= y0 && y <= y1 ? [rd(x, 3), rd(y, 3)] : null); } return { box: [x0, x1, y0, y1].map((v) => rd(v, 3)), pts, marks: marks.map(([n, x, y]) => [n, rd(x, 3), rd(y, 3)]), ...extra }; };
export function curve(seed) {
  const r = rng(seed), kind = r.int(0, 3), none = 'keine', D = ['ℝ', 'ℝ ohne die Nullstellen des Nenners', 'x > 0'];
  if (kind === 0) {
    const a = r.pick([-3, -2, -1, 1, 2, 3]), k = r.pick([1, 2, 3, 5]), F = (x) => k * (x + a) * Math.exp(-x), L = lin(1, a), K = k === 1 ? '' : k + '·', xm = 1 - a, xw = 2 - a, g = (n) => lin(-1, n).replace(/^−x \+ (.+)$/, '$1 − x');
    return { type: 'curve', seed, points: 14, prompt: `Führen Sie für f(x) = ${K}(${L})·e^(−x) eine Kurvendiskussion durch: Definitionsbereich, Nullstelle, waagerechte Asymptote, Extrempunkt und Wendepunkt. Fertigen Sie eine Skizze an. Runden Sie auf 2 Nachkommastellen.`,
      fields: [choice('D', 'Definitionsbereich', D, D[0]), int('n', 'Nullstelle x', -a), choice('as', 'Waagerechte Asymptote y = 0 gilt für', ['x → ∞', 'x → −∞', 'beide Seiten', none], 'x → ∞'), int('x', 'Extremstelle x', xm), num('y', 'Funktionswert dort', F(xm), Math.max(0.011, F(xm) * 0.004)), choice('art', 'Art', ['Maximum', 'Minimum'], 'Maximum'), int('w', 'Wendestelle x', xw)],
      steps: [{ do: `D = ℝ\n${L} = 0  ⇒  x = ${f(-a)}`, why: 'e hoch etwas ist nie null, also entscheidet nur die Klammer.' }, { do: 'x → ∞: f(x) → 0\nx → −∞: f(x) → −∞', why: 'Rechts fällt e^(−x) schneller, als x wächst. Links wird e^(−x) riesig und die Klammer negativ.' }, { do: `f'(x) = ${K}e^(−x) − ${K}(${L})·e^(−x) = ${K}(${g(xm)})·e^(−x)`, why: 'Produktregel, dann e^(−x) ausklammern.' }, { do: `f'(x) = 0  ⇒  x = ${f(xm)}`, why: 'Nur die Klammer kann null werden.' }, { do: `f''(x) = ${K}(${lin(1, -xw)})·e^(−x)\nf''(${f(xm)}) = ${f(-F(xm) || 0)} < 0  ⇒  Maximum (${f(xm)} | ${f(F(xm), 2)})`, why: 'Das Vorzeichen entscheidet: negativ heißt Maximum.' }, { do: `f''(x) = 0  ⇒  x = ${f(xw)}, Wendepunkt (${f(xw)} | ${f(F(xw), 2)})`, why: 'Hier wechselt f\'\' das Vorzeichen: links rechtsgekrümmt, rechts linksgekrümmt.' }, { do: 'Skizze', why: 'Erst die Punkte eintragen, dann verbinden. Rechts schmiegt sich die Kurve an die x-Achse.', plot: plot(F, -a - 1, -a + 6, -1.2 * F(xm), 1.4 * F(xm), [['N', -a, 0], ['Max', xm, F(xm)], ['W', xw, F(xw)]], { asym: 0 }) }],
      trap: 'Für die Asymptote nur eine Seite angesehen. Links und rechts kann sich die Funktion völlig verschieden verhalten.', seenIn: [2021] };
  }
  if (kind === 1) {
    const a = r.int(1, 6), b = r.int(1, 9), F = (x) => a * x * x / (x * x + b), w = Math.sqrt(b / 3), A = co(a, 'x²');
    return { type: 'curve', seed, points: 14, prompt: `Führen Sie für f(x) = ${A}/(x² + ${b}) eine Kurvendiskussion durch: Definitionsbereich, Nullstelle, waagerechte Asymptote, Extrempunkt und Wendepunkte. Fertigen Sie eine Skizze an. Runden Sie auf 2 Nachkommastellen.`,
      fields: [choice('D', 'Definitionsbereich', D, D[0]), int('n', 'Nullstelle x', 0), int('as', 'Waagerechte Asymptote y', a), int('x', 'Extremstelle x', 0), choice('art', 'Art', ['Maximum', 'Minimum'], 'Minimum'), num('w', 'Positive Wendestelle x', w)],
      steps: [{ do: `x² + ${b} > 0 für alle x  ⇒  D = ℝ\nZähler null: x = 0`, why: 'Der Nenner wird nie null, also gibt es keine Lücke.' }, { do: `x → ±∞: f(x) → ${a}`, why: 'Gleicher Grad oben und unten: die Zahlen vor x² teilen.' }, { do: `f'(x) = (${2 * a}x·(x² + ${b}) − ${A}·2x)/(x² + ${b})² = ${2 * a * b}x/(x² + ${b})²`, why: 'Quotientenregel. Die Teile mit x³ heben sich auf.' }, { do: `f'(x) = 0  ⇒  x = 0\nf' wechselt dort von − nach +  ⇒  Minimum (0 | 0)`, why: 'Der Nenner ist immer positiv, deshalb entscheidet nur das Vorzeichen von x.' }, { do: `f''(x) = ${2 * a * b}·(${b} − 3x²)/(x² + ${b})³\n3x² = ${b}  ⇒  x = ±${f(w, 2)}`, why: 'Wieder Quotientenregel, dann durch (x² + ' + b + ') kürzen.' }, { do: `Wendepunkte (±${f(w, 2)} | ${f(a / 4)})`, why: 'Einsetzen. Die Funktion ist symmetrisch zur y-Achse.' }, { do: 'Skizze', why: 'Unten eine Mulde, außen nähert sich die Kurve der Asymptote von unten.', plot: plot(F, -5 * w, 5 * w, -0.2 * a, 1.25 * a, [['Min', 0, 0], ['W', w, a / 4], ['W', -w, a / 4]], { asym: a }) }],
      trap: 'Bei x → −∞ einen negativen Grenzwert angegeben. x² ist auch links positiv.', seenIn: [] };
  }
  if (kind === 2) {
    const a = r.int(1, 5), c = r.int(1, 5), F = (x) => a * x / (x * x - c * c), A = co(a, 'x');
    return { type: 'curve', seed, points: 14, prompt: `Führen Sie für f(x) = ${A}/(x² − ${c * c}) eine Kurvendiskussion durch: Definitionslücken, Nullstelle, waagerechte Asymptote, Extrempunkte, Wendepunkt und Monotonie. Fertigen Sie eine Skizze an.`,
      fields: [set('p', 'Polstellen (mit ; trennen)', [-c, c], 0.001), int('n', 'Nullstelle x', 0), int('as', 'Waagerechte Asymptote y', 0), choice('x', 'Extrempunkte', ['keine', 'einer', 'zwei'], 'keine'), choice('m', 'f ist in jedem Abschnitt', ['streng monoton fallend', 'streng monoton steigend'], 'streng monoton fallend'), int('w', 'Wendestelle x', 0)],
      steps: [{ do: `x² − ${c * c} = 0  ⇒  x = ${c} und x = −${c}`, why: `Der Zähler ist dort nicht null, also sind beides Polstellen. D = ℝ ohne −${c} und ${c}.` }, { do: `${A} = 0  ⇒  x = 0\nx → ±∞: f(x) → 0`, why: 'Zählergrad kleiner als Nennergrad: Asymptote ist die x-Achse.' }, { do: `f'(x) = (${a}·(x² − ${c * c}) − ${A}·2x)/(x² − ${c * c})² = −${a}·(x² + ${c * c})/(x² − ${c * c})²`, why: 'Quotientenregel und zusammenfassen.' }, { do: `x² + ${c * c} ist nie null  ⇒  keine Extrempunkte\nf'(x) < 0  ⇒  überall fallend`, why: 'Zähler immer negativ, Nenner immer positiv.' }, { do: `f''(x) = ${2 * a}x·(x² + ${3 * c * c})/(x² − ${c * c})³ = 0  ⇒  x = 0`, why: 'Bei x = 0 wechselt f\'\' das Vorzeichen: Wendepunkt (0 | 0).' }, { do: 'Skizze', why: 'Drei getrennte Äste. An den Polstellen geht die Kurve auf einer Seite nach oben, auf der anderen nach unten.', plot: plot(F, -3 * c, 3 * c, -3 * a / c, 3 * a / c, [['N = W', 0, 0]], { asym: 0, poles: [-c, c] }) }],
      trap: 'f\' = 0 erzwungen, obwohl es keine Lösung gibt. „Es gibt keine Extrempunkte“ ist eine vollständige Antwort.', seenIn: [] };
  }
  const k = r.int(1, 3), a = r.int(1, 5), v = pw('x', k), F = (x) => a * x ** k * Math.log(x), xm = Math.exp(-1 / k), A = co(a, v), w = k > 1 ? Math.exp(-(2 * k - 1) / (k * (k - 1))) : null, u = pw('x', k - 1), V = u ? u + '·' : '', AV = a === 1 ? V : V ? `${a}${V}` : `${a}·`;
  return { type: 'curve', seed, points: 12, prompt: `Führen Sie für f(x) = ${A}·ln(x) eine Kurvendiskussion durch: Definitionsbereich, Nullstelle, Extrempunkt und Wendepunkt. Fertigen Sie eine Skizze an. Runden Sie auf 2 Nachkommastellen.`,
    fields: [choice('D', 'Definitionsbereich', D, D[2]), int('n', 'Nullstelle x', 1), num('x', 'Extremstelle x', xm), num('y', 'Funktionswert dort', F(xm)), choice('art', 'Art', ['Maximum', 'Minimum'], 'Minimum'), choice('w', 'Wendepunkte', ['keine', 'einer', 'zwei'], k > 1 ? 'einer' : 'keine')],
    steps: [{ do: 'D: x > 0\nln(x) = 0  ⇒  x = 1', why: 'ln gibt es nur für positive Zahlen. x = 0 gehört nicht zu D und ist deshalb keine Nullstelle.' }, { do: `f'(x) = ${k === 1 ? `${a === 1 ? '' : a + '·'}ln(x) + ${a}` : `${co(a * k, u)}·ln(x) + ${co(a, u)}`} = ${AV}(${k === 1 ? '' : k + '·'}ln(x) + 1)`, why: 'Produktregel. Danach ausklammern.' }, { do: `${k === 1 ? '' : k + '·'}ln(x) = −1  ⇒  x = e^(${k === 1 ? '−1' : '−1/' + k}) = ${f(xm, 2)}`, why: 'Nach ln auflösen, dann e hoch.' }, { do: `f' wechselt von − nach +  ⇒  Minimum (${f(xm, 2)} | ${f(F(xm), 2)})`, why: 'Links davon fällt f, rechts steigt f.' }, { do: k === 1 ? `f''(x) = ${a}/x > 0  ⇒  kein Wendepunkt` : `f''(x) = 0  ⇒  ln(x) = −${frac(2 * k - 1, k * (k - 1))}  ⇒  x = ${f(w, 2)}`, why: k === 1 ? 'f ist überall linksgekrümmt.' : 'Noch einmal Produktregel und nach ln auflösen. Links davon ist f rechtsgekrümmt, rechts linksgekrümmt.' }, { do: 'Skizze', why: 'Start bei x = 0 (offen), kurze Mulde unter der x-Achse, bei x = 1 hindurch, dann steil nach oben.', plot: plot(F, 0, 2, 1.6 * F(xm), -3 * F(xm), [['N', 1, 0], ['Min', xm, F(xm)], ...(w ? [['W', w, F(w)]] : [])]) }],
    trap: 'x = 0 als Nullstelle angegeben. ln(0) gibt es nicht.', seenIn: [] };
}

/* ---------- Grenzfunktion und Differential (A2 11 to 15) ---------- */
export function marginal(seed) {
  const r = rng(seed); let a, b, c, d, F, x0, dx, s;
  do { a = r.int(15, 90); b = r.pick([0.1, 0.2, 0.5, 1, 2]); c = r.pick([0.05, 0.1, 0.2, 0.5, 1]); d = r.int(1, 9); F = r.int(1, 30) * 10; x0 = r.int(3, 60); dx = r.pick([1, 1, 2, 3, -1, -2]); s = rd(a - d - 2 * (b + c) * x0); } while (Math.abs(s) < 0.5 || a - b * (x0 + 3) < 1);
  const m = rd(b + c), G = (x) => -m * x * x + (a - d) * x - F;
  return { type: 'marginal', seed, points: 8, prompt: `Ein Betrieb hat die Kostenfunktion K(x) = ${poly([[c, 'x²'], [d, 'x'], [F, '']])} und die Preis-Absatz-Funktion p(x) = ${poly([[a, ''], [-b, 'x']])}.\na) Wie hoch ist der Grenzgewinn bei x = ${x0} ME?\nb) Um wie viel ändert sich der Gewinn näherungsweise, wenn die Menge von ${x0} ME aus um ${Math.abs(dx)} ME ${dx > 0 ? 'erhöht' : 'gesenkt'} wird? Eine Abnahme bekommt ein Minus.`,
    fields: [num('g', `a) Grenzgewinn G'(${x0})`, s), num('d', 'b) Änderung des Gewinns', s * dx), choice('k', 'Der Gewinn', ['steigt', 'sinkt'], s * dx > 0 ? 'steigt' : 'sinkt')],
    steps: [{ do: `G(x) = ${poly([[a, 'x'], [-b, 'x²']])} − (${poly([[c, 'x²'], [d, 'x'], [F, '']])})`, why: 'Erlös minus Kosten. Die Kosten immer in Klammern.' }, { do: `G(x) = ${poly([[-m, 'x²'], [a - d, 'x'], [-F, '']])}`, why: 'Das Minus dreht jedes Vorzeichen in der Klammer um.' }, { do: `G'(x) = ${poly([[-2 * m, 'x'], [a - d, '']])}\nG'(${x0}) = ${f(s)}`, why: 'Der Grenzgewinn ist die erste Ableitung.' }, { do: `dG = G'(${x0})·dx = ${f(s)}·${br(dx)} = ${f(s * dx)}`, why: 'Differential: Steigung mal Änderung der Menge. Das ist eine Näherung.' }, { do: `Antwortsatz: Der Gewinn ${s * dx > 0 ? 'steigt' : 'sinkt'} näherungsweise um ${f(Math.abs(s * dx))} GE.`, why: `Genau gerechnet wären es ${f(G(x0 + dx) - G(x0))} GE.` }],
    trap: 'Vorzeichen in der Kostenklammer nicht umgedreht. Dann stimmt schon die Gewinnfunktion nicht.', seenIn: [] };
}

/* ---------- partielle und totale Ableitung (A3 1 to 7) ---------- */
export function partials(seed) {
  const r = rng(seed), A = r.int(2, 6), B = r.int(1, 5), m = r.int(1, 3), x0 = r.int(1, 3);
  if (r.int(0, 1)) {
    const n = r.int(1, 3), y0 = r.int(1, 3), T = (c, p, q) => mul(c === 1 && p + q ? '' : f(c), pw('x', p), pw('y', q));
    const fx = A * m * x0 ** (m - 1) * y0 ** n, fy = A * n * x0 ** m * y0 ** (n - 1) + 2 * B * y0, fxy = A * m * n * x0 ** (m - 1) * y0 ** (n - 1);
    return { type: 'partials', seed, points: 6, prompt: `Gegeben ist f(x, y) = ${T(A, m, n)} + ${co(B, 'y²')}.\nBerechnen Sie f_x, f_y und f_xy an der Stelle (${x0}; ${y0}).`,
      fields: [int('fx', `f_x(${x0}; ${y0})`, fx), int('fy', `f_y(${x0}; ${y0})`, fy), int('fxy', `f_xy(${x0}; ${y0})`, fxy)],
      steps: [{ do: `f_x = ${T(A * m, m - 1, n)}`, why: `y ist jetzt eine feste Zahl. ${co(B, 'y²')} enthält kein x und fällt weg.` }, { do: `f_y = ${T(A * n, m, n - 1)} + ${2 * B}y`, why: 'Jetzt ist x die feste Zahl.' }, { do: `f_xy = ${T(A * m * n, m - 1, n - 1)}`, why: 'f_x noch einmal nach y ableiten. Andersherum kommt dasselbe heraus.' }, { do: `Einsetzen: f_x = ${fx}, f_y = ${fy}, f_xy = ${fxy}`, why: 'Erst ableiten, dann einsetzen.' }],
      trap: 'Beim Ableiten nach x auch y abgeleitet, oder den Summanden ohne x stehen gelassen.', seenIn: [2020, 2021, 2022, 2025] };
  }
  const k = r.pick([2, 3, -1, -2]), E = co(k, 'y'), X = mul(f(A), pw('x', m)), fx = A * m * x0 ** (m - 1), fy = k * A * x0 ** m, Xm = mul(A * m === 1 && m > 1 ? '' : f(A * m), pw('x', m - 1));
  return { type: 'partials', seed, points: 6, prompt: `Gegeben ist f(x, y) = ${X}·e^(${E}) + ${co(B, 'y²')}.\nBerechnen Sie f_x, f_y und f_xy an der Stelle (${x0}; 0).`,
    fields: [int('fx', `f_x(${x0}; 0)`, fx), int('fy', `f_y(${x0}; 0)`, fy), int('fxy', `f_xy(${x0}; 0)`, k * fx)],
    steps: [{ do: `f_x = ${Xm}·e^(${E})`, why: 'e hoch y-Teil ist hier nur eine feste Zahl und bleibt stehen.' }, { do: `f_y = ${mul(f(k * A), pw('x', m))}·e^(${E}) + ${2 * B}y`, why: `Kettenregel: Der Exponent ${E} abgeleitet nach y ist ${f(k)}.` }, { do: `f_xy = ${mul(f(k * A * m), pw('x', m - 1))}·e^(${E})`, why: 'f_x nach y ableiten.' }, { do: `Mit e⁰ = 1: f_x = ${f(fx)}, f_y = ${f(fy)}, f_xy = ${f(k * fx)}`, why: 'Stelle einsetzen.' }],
    trap: 'Bei f_y die innere Ableitung des Exponenten vergessen.', seenIn: [2020, 2021, 2022, 2025] };
}
export function totalDerivative(seed) {
  const r = rng(seed), A = r.int(1, 4), B = r.int(1, 5), p = r.int(1, 4), q = r.int(-3, 3), s = r.int(1, 3), t = r.int(1, 3), x = p * t + q, y = s * t * t, fx = 2 * A * x + B * y, fy = B * x, dt = fx * p + fy * 2 * s * t;
  return { type: 'totalDerivative', seed, points: 7, prompt: `Gegeben ist f(x, y) = ${co(A, 'x²')} + ${co(B, 'xy')} mit x(t) = ${poly([[p, 't'], [q, '']])} und y(t) = ${co(s, 't²')}.\nBerechnen Sie die totale Ableitung von f nach t an der Stelle t = ${t}. Geben Sie auch f_x und f_y an dieser Stelle an.`,
    fields: [int('fx', 'f_x an dieser Stelle', fx), int('fy', 'f_y an dieser Stelle', fy), int('d', `Totale Ableitung bei t = ${t}`, dt)],
    steps: [{ do: `t = ${t}  ⇒  x = ${f(x)}, y = ${y}`, why: 'Zuerst x und y an dieser Stelle ausrechnen.' }, { do: `f_x = ${2 * A}x + ${co(B, 'y')} = ${f(fx)}\nf_y = ${co(B, 'x')} = ${f(fy)}`, why: 'Partielle Ableitungen bilden und einsetzen.' }, { do: `x'(t) = ${p},  y'(t) = ${2 * s}t = ${2 * s * t}`, why: 'Die inneren Ableitungen nach t.' }, { do: `df/dt = f_x·x' + f_y·y' = ${br(fx)}·${p} + ${br(fy)}·${2 * s * t} = ${f(dt)}`, why: 'Beide Wege, auf denen t wirkt, zusammenzählen.' }],
    trap: 'Nur einen der beiden Wege gerechnet oder x\'(t) und y\'(t) vergessen.', seenIn: [] };
}

/* ---------- Gewinnzone und Cournot (A1 5 to 7; A2 14, 17) ---------- */
export function breakEven(seed) {
  const r = rng(seed), b = r.pick([0.2, 0.25, 0.5, 1, 1, 2]), c = r.pick([0, 0.25, 0.5, 1]), d = r.int(1, 9), x1 = r.int(1, 12), x2 = x1 + r.int(2, 18), m = rd(b + c), M = rd(m * (x1 + x2)), a = rd(M + d), F = rd(m * x1 * x2), inv = r.int(0, 2) > 0, xc = (x1 + x2) / 2, pc = a - b * xc, G = m * ((x2 - x1) / 2) ** 2;
  const K = poly([[c, 'x²'], [d, 'x'], [F, '']]), P = poly([[a, ''], [-b, 'x']]), dem = `x(p) = ${poly([[a / b, ''], [-1 / b, 'p']])}`, steps = [];
  if (inv) steps.push({ do: `${dem}  ⇒  p(x) = ${P}`, why: 'Gegeben ist die Nachfrage x(p). Für den Erlös braucht man p(x), also erst nach p umstellen.' });
  steps.push({ do: `E(x) = p(x)·x = ${poly([[a, 'x'], [-b, 'x²']])}`, why: 'Erlös ist Preis mal Menge.' }, { do: `G(x) = ${poly([[a, 'x'], [-b, 'x²']])} − (${K})\nG(x) = ${poly([[-m, 'x²'], [M, 'x'], [-F, '']])}`, why: 'Kosten in Klammern abziehen. Jedes Vorzeichen in der Klammer dreht sich um.' },
    { do: `G(x) = 0  ⇒  ${poly([[1, 'x²'], [-(x1 + x2), 'x'], [x1 * x2, '']])} = 0  ⇒  x = ${x1} oder x = ${x2}`, why: `Durch ${f(-m)} teilen, dann p-q-Formel. Zwischen ${x1} und ${x2} liegt die Gewinnzone.` }, { do: `G'(x) = ${poly([[-2 * m, 'x'], [M, '']])} = 0  ⇒  x = ${f(xc)}\nG''(x) = ${f(-2 * m)} < 0  ⇒  Maximum`, why: 'Notwendige und hinreichende Bedingung.' },
    { do: `p(${f(xc)}) = ${f(pc)}\nCournot-Punkt (${f(xc)} | ${f(pc)})`, why: 'Der Cournot-Punkt liegt auf der Preis-Absatz-Funktion: Menge und Preis im Gewinnmaximum.' }, { do: `G(${f(xc)}) = ${f(G)}`, why: 'In die Gewinnfunktion einsetzen.' });
  return { type: 'breakEven', seed, points: 12, prompt: `Für ein Produkt gelten die ${inv ? `Nachfragefunktion ${dem}` : `Preis-Absatz-Funktion p(x) = ${P}`} und die Kostenfunktion K(x) = ${K}.\na) Bestimmen Sie die Gewinnschwellen.\nb) Bestimmen Sie den Cournot’schen Punkt.\nc) Wie hoch ist der maximale Gewinn?`,
    fields: [set('z', 'a) Gewinnschwellen (mit ; trennen)', [x1, x2]), num('x', 'b) Menge im Cournot-Punkt', xc), num('p', 'Preis im Cournot-Punkt', pc), num('G', 'c) Maximaler Gewinn', G)], steps,
    trap: inv ? 'x(p) direkt mit x malgenommen. Erst nach p umstellen.' : 'Nur das erste Vorzeichen in der Kostenklammer umgedreht. Das Minus gilt für jeden Summanden.', seenIn: [] };
}
/** cost level and unit cost equations (A1 3) */
export function costLevel(seed) {
  const r = rng(seed), c = r.pick([0.1, 0.2, 0.5, 1, 2]), d = r.int(2, 12), u = r.int(2, 15), v = u + r.int(2, 20), F = rd(c * u * v), xa = r.int(5, 40), K0 = rd(c * xa * xa + d * xa + F), k0 = rd(d + c * (u + v)), p = d / c, q = (F - K0) / c;
  return { type: 'costLevel', seed, points: 8, prompt: `Gegeben ist die Kostenfunktion K(x) = ${poly([[c, 'x²'], [d, 'x'], [F, '']])}, x > 0.\na) Bei welcher Menge betragen die Gesamtkosten ${f(K0)} GE?\nb) Bei welchen Mengen betragen die Stückkosten ${f(k0)} GE?`,
    fields: [int('x', 'a) Menge x', xa), set('s', 'b) Mengen (mit ; trennen)', [u, v])],
    steps: [{ do: `${poly([[c, 'x²'], [d, 'x'], [F - K0, '']])} = 0`, why: 'Alles auf eine Seite bringen. Nicht durch x teilen, denn die Zahl hinten hat kein x.' }, { do: `${poly([[1, 'x²'], [p, 'x'], [q, '']])} = 0  ⇒  x = ${xa}`, why: `Durch ${f(c)} teilen, p-q-Formel. Die zweite Lösung ${f(-p - xa)} ist negativ und fällt weg.` }, { do: `k(x) = K(x)/x = ${poly([[c, 'x'], [d, '']])} + ${f(F)}/x = ${f(k0)}`, why: 'Stückkosten: jeden Summanden durch x teilen.' }, { do: `Mal x: ${poly([[c, 'x²'], [d - k0, 'x'], [F, '']])} = 0  ⇒  x = ${u} oder x = ${v}`, why: 'Mit x malnehmen, alles auf eine Seite, p-q-Formel. Beide Lösungen sind sinnvoll.' }],
    trap: 'Durch x geteilt, obwohl nicht jeder Summand ein x hat.', seenIn: [] };
}
/** linear cost function from two observations (A1 6) */
export function linearCost(seed) {
  const r = rng(seed), k = r.pick([2, 3, 4, 5, 6, 8, 10, 12, 15, 20]), x1 = r.int(2, 9) * 100, x2 = x1 + r.int(1, 6) * 100, p = k + r.int(2, 20), xb = r.int(1, 12) * 50, F = xb * (p - k), K1 = F + k * x1, K2 = F + k * x2;
  return { type: 'linearCost', seed, points: 8, prompt: `Bei ${x1} ME entstehen Kosten von ${K1} GE, bei ${x2} ME Kosten von ${K2} GE. Der Verkaufspreis beträgt ${p} GE pro ME.\na) Bestimmen Sie die lineare Kostenfunktion K(x).\nb) Ab welcher Menge macht der Betrieb Gewinn (Break-even-Point)?`,
    fields: [num('k', 'a) Variable Kosten pro ME', k), num('F', 'Fixkosten', F), num('x', 'b) Break-even-Menge', xb)],
    steps: [{ do: `k = (${K2} − ${K1})/(${x2} − ${x1}) = ${k}`, why: 'Steigung aus zwei Punkten: Kostenunterschied durch Mengenunterschied.' }, { do: `Fixkosten = ${K1} − ${k}·${x1} = ${F}`, why: 'Einen Punkt einsetzen und nach den Fixkosten auflösen.' }, { do: `K(x) = ${k}x + ${F}`, why: 'Das ist die Kostenfunktion.' }, { do: `${p}x = ${k}x + ${F}  ⇒  ${p - k === 1 ? '' : p - k}x = ${F}  ⇒  x = ${xb}`, why: 'Break-even: Erlös gleich Kosten. Danach ist jedes Stück Gewinn.' }],
    trap: 'Kosten durch Menge geteilt. Das sind Stückkosten mit Fixkostenanteil, nicht die variablen Kosten.', seenIn: [] };
}

/* ---------- Betriebsoptimum (A2 18, 19) ---------- */
export function betriebsoptimum(seed) {
  const r = rng(seed);
  if (r.int(0, 1)) {
    const a = r.pick([0.1, 0.2, 0.5, 1, 2, 4]), x = r.int(3, 25), c = r.int(1, 30), F = rd(a * x * x), k = rd(2 * a * x + c);
    return { type: 'betriebsoptimum', seed, points: 8, prompt: `Gegeben ist die Kostenfunktion K(x) = ${poly([[a, 'x²'], [c, 'x'], [F, '']])}, x > 0.\nBerechnen Sie das Betriebsoptimum und die langfristige Preisuntergrenze. Wie hoch sind dort die Grenzkosten?`,
      fields: [int('x', 'Menge im Betriebsoptimum', x), num('k', 'Langfristige Preisuntergrenze', k), num('g', 'Grenzkosten dort', k)],
      steps: [{ do: `k(x) = K(x)/x = ${poly([[a, 'x'], [c, '']])} + ${f(F)}/x`, why: 'Gesamte Stückkosten, also mit Fixkosten.' }, { do: `k'(x) = ${f(a)} − ${f(F)}/x² = 0  ⇒  x² = ${f(F / a)}  ⇒  x = ${x}`, why: `${f(F)}/x abgeleitet ist −${f(F)}/x². Die negative Lösung fällt weg.` }, { do: `k''(x) = ${f(2 * F)}/x³ > 0  ⇒  Minimum`, why: 'Hinreichende Bedingung.' }, { do: `k(${x}) = ${f(k)}`, why: 'Das ist die langfristige Preisuntergrenze: Alle Kosten sind gedeckt.' }, { do: `K'(${x}) = ${f(2 * a)}·${x} + ${c} = ${f(k)}`, why: 'Im Betriebsoptimum sind Grenzkosten und Stückkosten gleich. Gute Probe.' }],
      trap: 'Fixkosten weggelassen. Das wäre das Betriebsminimum.', seenIn: [2021] };
  }
  let a, x, b, F, c; do { a = r.pick([0.1, 0.25, 0.5, 1]); x = r.int(3, 16); b = rd(a * r.int(1, 2 * x - 1)); F = rd(x * x * (2 * a * x - b)); c = Math.ceil(b * b / (3 * a)) + r.int(1, 15); } while (F > 3000 || F < 10);
  const k = rd(a * x * x - b * x + c + F / x), k2 = rd(2 * a + 2 * F / x ** 3);
  return { type: 'betriebsoptimum', seed, points: 10, prompt: `Gegeben ist die Kostenfunktion K(x) = ${poly([[a, 'x³'], [-b, 'x²'], [c, 'x'], [F, '']])}, x > 0.\nZeigen Sie, dass das Betriebsoptimum bei x = ${x} ME liegt. Geben Sie k'(${x}), k''(${x}) und die langfristige Preisuntergrenze an.`,
    fields: [num('a', `k'(${x})`, 0, 0.001), num('b', `k''(${x})`, k2, Math.max(0.006, k2 * 0.01)), num('k', 'Langfristige Preisuntergrenze', k)],
    steps: [{ do: `k(x) = ${poly([[a, 'x²'], [-b, 'x'], [c, '']])} + ${f(F)}/x`, why: 'Stückkosten: jeden Summanden durch x teilen.' }, { do: `k'(x) = ${poly([[2 * a, 'x'], [-b, '']])} − ${f(F)}/x²`, why: 'Ableiten.' }, { do: `k'(${x}) = ${f(2 * a * x)} − ${f(b)} − ${f(F / x ** 2)} = 0`, why: '„Zeigen Sie“ heißt: einsetzen und null nachweisen. Die Gleichung muss man nicht lösen.' }, { do: `k''(x) = ${f(2 * a)} + ${f(2 * F)}/x³\nk''(${x}) = ${f(k2)} > 0  ⇒  Minimum`, why: 'Ohne diesen Nachweis fehlen Punkte.' }, { do: `k(${x}) = ${f(k)}`, why: 'Wert im Minimum: die langfristige Preisuntergrenze.' }],
    trap: 'Nur k\' = 0 gezeigt und die zweite Ableitung vergessen.', seenIn: [2021] };
}

/* ---------- von der Grenzfunktion zurück (A4 6, 7) ---------- */
export function fromMarginal(seed) {
  const r = rng(seed); let al, be, ga; do { al = r.pick([0.1, 0.2, 0.5, 1, 2]); be = r.int(1, 12); ga = r.int(5, 80); } while (be * be >= 2.8 * al * ga);
  const F = r.int(2, 60) * 10, x0 = r.int(3, 12), x1 = x0 + r.int(1, 8), a = r.int(60, 200), b = r.int(1, 4), V = (x) => al * x ** 3 - be * x * x + ga * x;
  return { type: 'fromMarginal', seed, points: 10, prompt: `Bekannt sind die Grenzkosten K'(x) = ${poly([[3 * al, 'x²'], [-2 * be, 'x'], [ga, '']])} und der Grenzerlös E'(x) = ${poly([[a, ''], [-2 * b, 'x']])}. Bei einer Menge von ${x0} ME betragen die Gesamtkosten ${f(V(x0) + F)} GE.\na) Bestimmen Sie die Fixkosten.\nb) Wie hoch sind die Gesamtkosten bei ${x1} ME?\nc) Welcher Preis gehört zur Menge ${x1} ME?`,
    fields: [num('F', 'a) Fixkosten', F), num('K', `b) K(${x1})`, V(x1) + F), num('p', `c) Preis p(${x1})`, a - b * x1)],
    steps: [{ do: `K(x) = ∫ K'(x) dx = ${poly([[al, 'x³'], [-be, 'x²'], [ga, 'x']])} + c`, why: 'Integrieren macht aus Grenzkosten wieder Kosten. Das c sind die Fixkosten.' }, { do: `K(${x0}) = ${f(V(x0))} + c = ${f(V(x0) + F)}  ⇒  c = ${F}`, why: 'Mit dem bekannten Wert bestimmt man c.' }, { do: `K(${x1}) = ${f(V(x1))} + ${F} = ${f(V(x1) + F)}`, why: 'Einsetzen.' }, { do: `E(x) = ${poly([[a, 'x'], [-b, 'x²']])} + c mit E(0) = 0  ⇒  c = 0`, why: 'Ohne Verkauf kein Erlös, also ist die Konstante hier null.' }, { do: `p(x) = E(x)/x = ${poly([[a, ''], [-b, 'x']])}\np(${x1}) = ${f(a - b * x1)}`, why: 'Erlös durch Menge ist der Preis.' }],
    trap: 'Die Konstante c vergessen. Bei Kosten ist sie die Fixkosten, beim Erlös ist sie null.', seenIn: [2021] };
}

/* ---------- Matrizen (A5 4 to 9) ---------- */
export function materials(seed) {
  const r = rng(seed), R = [0, 1].map(() => [0, 1, 2].map(() => r.int(0, 5))), Z = [0, 1, 2].map(() => [0, 1].map(() => r.int(0, 4))), m = [r.int(1, 9) * 10, r.int(1, 9) * 10];
  for (const row of [...R, ...Z]) if (row.every((v) => !v)) row[0] = r.int(1, 4);
  const B = R.map((a) => [0, 1].map((j) => a.reduce((s, v, k) => s + v * Z[k][j], 0))), T = B.map((a) => a[0] * m[0] + a[1] * m[1]), n = ['₁', '₂', '₃'], row = (v) => `(${v.join('  ')})`;
  return { type: 'materials', seed, points: 10, prompt: `Aus zwei Rohstoffen entstehen drei Zwischenprodukte, daraus zwei Endprodukte.\nRohstoffe je Zwischenprodukt (Zeilen R₁, R₂, Spalten Z₁, Z₂, Z₃):\n${R.map(row).join('\n')}\nZwischenprodukte je Endprodukt (Zeilen Z₁, Z₂, Z₃, Spalten E₁, E₂):\n${Z.map(row).join('\n')}\na) Bestimmen Sie die Matrix der Rohstoffe je Endprodukt.\nb) Wie viel wird für ${m[0]} Stück E₁ und ${m[1]} Stück E₂ gebraucht?`,
    fields: [...B.flatMap((a, i) => a.map((v, j) => int(`b${i}${j}`, `a) R${n[i]} je E${n[j]}`, v))), ...T.map((v, i) => int(`t${i}`, `b) Bedarf an R${n[i]}`, v))],
    steps: [...B.flatMap((a, i) => a.map((v, j) => ({ do: `Zeile ${i + 1} mal Spalte ${j + 1}: ${R[i].map((q, k) => `${q}·${Z[k][j]}`).join(' + ')} = ${v}`, why: i + j ? 'Genauso weiter.' : 'Matrizen multiplizieren: Zeile der ersten mal Spalte der zweiten Matrix.' }))), ...T.map((v, i) => ({ do: `R${n[i]}: ${B[i][0]}·${m[0]} + ${B[i][1]}·${m[1]} = ${v}`, why: 'Matrix mal Mengenvektor ergibt den Gesamtbedarf.' }))],
    trap: 'Reihenfolge vertauscht. Es muss heißen: Rohstoffe je Zwischenprodukt mal Zwischenprodukte je Endprodukt.', seenIn: [] };
}
export function transition(seed) {
  const r = rng(seed), split = (step) => { const a = r.int(1, 100 / step - 2), b = r.int(1, 100 / step - 1 - a); return [a * step, b * step, 100 - (a + b) * step]; }, s = split(5), stay = (i) => { const k = r.int(10, 17) * 5, rest = 100 - k, a = r.int(0, rest / 5) * 5, o = [a, rest - a]; return [0, 1, 2].map((j) => (j === i ? k : o.shift())); };
  const T = [0, 1, 2].map(stay), y = [0, 1, 2].map((j) => s.reduce((q, v, i) => q + v * T[i][j] / 100, 0)), N = ['A', 'B', 'C'], g = (v) => f(v / 100);
  return { type: 'transition', seed, points: 6, prompt: 'Drei Anbieter teilen sich einen Markt. Die Tabelle zeigt, welcher Anteil der Kunden in einem Jahr wohin wechselt (Zeile: von, Spalte: nach).\n' + `Aktuelle Marktanteile: A ${s[0]} %, B ${s[1]} %, C ${s[2]} %.\nWie sind die Marktanteile nach einem Jahr? Angaben in Prozent.`,
    table: { head: ['', 'nach A', 'nach B', 'nach C'], rows: T.map((v, i) => [`von ${N[i]}`, ...v.map(g)]) },
    fields: y.map((v, j) => pct(`y${j}`, `Anteil ${N[j]} in %`, v)),
    steps: [...y.map((v, j) => ({ do: `${N[j]}: ${s.map((q, i) => `${g(q)}·${g(T[i][j])}`).join(' + ')} = ${f(v / 100, 4)}`, why: j ? 'Nächste Spalte.' : 'Zeilenvektor mal Matrix: die Anteile mit der Spalte „nach A“ malnehmen und addieren.' })), { do: `Probe: ${y.map((v) => f(v, 2)).join(' + ')} = 100`, why: 'Zusammen müssen es 100 % sein.' }],
    trap: 'Zeilen statt Spalten gerechnet. Gefragt ist, was bei A ankommt, also die Spalte „nach A“.', seenIn: [] };
}

/* ---------- Elastizität: Preisbereiche (A2 34 to 36) ---------- */
export function elasticityRange(seed) {
  const r = rng(seed), lg = r.int(0, 1), up = r.pick([2, 3, 4, 5]);
  if (lg) {
    const c = r.pick([2, 3, 4, 5, 10]), d = r.pick([0.1, 0.2, 0.25, 0.5]), A = 1 / d, p = c * r.pick([0.5, 1.5, 2, 2.5, 3]), el = -p / c, e = `e^(−p/${c})`;
    return { type: 'elasticityRange', seed, points: 10, prompt: `Gegeben ist die Preis-Absatz-Funktion p(x) = −${c}·ln(${f(d)}x).\na) Wie hoch ist die Preiselastizität der Nachfrage bei p = ${f(p)} GE?\nb) Bei welchem Preis ist die Nachfrage proportional elastisch, und wo ist sie elastisch?\nc) Der Preis steigt bei p = ${f(p)} GE um ${up} %. Um wie viel Prozent ändert sich die Nachfrage etwa?`,
      fields: [num('e', `a) EL(${f(p)})`, el), num('g', 'b) Preis mit |EL| = 1', c), choice('b', 'Elastisch ist sie für', ['Preise unter dieser Grenze', 'Preise über dieser Grenze'], 'Preise über dieser Grenze'), num('q', 'c) Änderung der Nachfrage in %', el * up)],
      steps: [{ do: `p = −${c}·ln(${f(d)}x)  ⇒  −p/${c} = ln(${f(d)}x)  ⇒  x(p) = ${f(A)}·${e}`, why: 'Gegeben ist p(x). Die Elastizität braucht x(p), deshalb hier umstellen.' }, { do: `x'(p) = ${f(A)}·(−1/${c})·${e}`, why: `Kettenregel: Der Exponent abgeleitet ist −1/${c}.` }, { do: `EL(p) = x'(p)·p/x(p) = −p/${c}`, why: 'Der ganze e-Teil und die Zahl davor kürzen sich.' }, { do: `EL(${f(p)}) = ${f(el)}`, why: `Preis + 1 % heißt Nachfrage etwa ${f(el)} %.` }, { do: `p/${c} = 1  ⇒  p = ${c}. Darüber elastisch, darunter unelastisch.`, why: 'Betrag gleich 1 setzen. Je höher der Preis, desto stärker reagieren die Kunden.' }, { do: `${f(el)}·${up} % = ${f(el * up)} %`, why: 'Elastizität mal prozentuale Preisänderung.' }],
      trap: 'Mit p(x) gerechnet statt umzustellen, oder ein zusätzliches Minus in die Formel geschrieben.', seenIn: [2025] };
  }
  const b = r.pick([0.5, 1, 2, 4, 5]), P = r.int(4, 30) * 2, a = rd(b * P); let p; do { p = r.int(1, P - 1); } while (P - p < P * 0.15 || p === P / 2); const el = -p / (P - p), k = co(b, 'p');
  return { type: 'elasticityRange', seed, points: 10, prompt: `Gegeben ist die Nachfragefunktion x(p) = ${f(a)} − ${k}.\na) Bis zu welchem Preis ist die Funktion ökonomisch sinnvoll?\nb) Bei welchem Preis ist die Nachfrage proportional elastisch, und wo ist sie elastisch?\nc) Der Preis steigt bei p = ${p} GE um ${up} %. Um wie viel Prozent ändert sich die Nachfrage etwa? Runden Sie auf 2 Nachkommastellen.`,
    fields: [num('m', 'a) Höchster Preis', P), num('g', 'b) Preis mit |EL| = 1', P / 2), choice('b', 'Elastisch ist sie für', ['Preise unter dieser Grenze', 'Preise über dieser Grenze'], 'Preise über dieser Grenze'), num('q', 'c) Änderung der Nachfrage in %', el * up, Math.max(0.03, Math.abs(el * up) * 0.01))],
    steps: [{ do: `${f(a)} − ${k} = 0  ⇒  p = ${P}`, why: 'Die Nachfrage darf nicht negativ werden. D = [0; ' + P + '].' }, { do: `EL(p) = −${f(b)}·p/(${f(a)} − ${k})`, why: 'Ableitung mal p durch x.' }, { do: `|EL| = 1  ⇒  ${k} = ${f(a)} − ${k}  ⇒  p = ${f(P / 2)}`, why: 'Bei einer Geraden liegt die Grenze immer in der Mitte.' }, { do: `Unelastisch: 0 < p < ${f(P / 2)}. Elastisch: ${f(P / 2)} < p < ${P}.`, why: 'Oben ist es teuer, da reagieren die Kunden stark.' }, { do: `EL(${p}) = ${f(el, 2)}, mal ${up} % = ${f(el * up, 2)} %`, why: 'Elastizität mal prozentuale Preisänderung.' }],
    trap: 'Die Steigung mit der Elastizität verwechselt. Die Steigung ist überall gleich, die Elastizität nicht.', seenIn: [2025] };
}

/* ---------- Simplex (A5 16, 17; W5 55 to 92) ---------- */
const Q = (n, d = 1) => { const g = gcd(n, d) || 1, s = d < 0 ? -1 : 1; return [s * n / g, s * d / g]; };
const qm = (a, b) => Q(a[0] * b[0], a[1] * b[1]), qs = (a, b) => Q(a[0] * b[1] - b[0] * a[1], a[1] * b[1]), qd = (a, b) => Q(a[0] * b[1], a[1] * b[0]), qv = (a) => a[0] / a[1];
const qt = (a) => (a[0] === 0 ? '0' : frac(a[0], a[1]));
/** Runs the tableau method; returns every tableau with pivot, ratios and basis. */
export function simplexRun(rows, c) {
  let T = [...rows.map((v, i) => [Q(v[0]), Q(v[1]), Q(+(i === 0)), Q(+(i === 1)), Q(+(i === 2)), Q(v[2])]), [Q(-c[0]), Q(-c[1]), Q(0), Q(0), Q(0), Q(0)]]; const basis = [2, 3, 4], out = [];
  for (let it = 0; it < 6; it++) {
    const z = T[3].slice(0, 5).map(qv), min = Math.min(...z); if (min >= -1e-12) { out.push({ T, basis: [...basis] }); return out; }
    const col = z.indexOf(min), tie = z.filter((v) => v === min).length > 1, ratio = T.slice(0, 3).map((q) => (qv(q[col]) > 0 ? qv(qd(q[5], q[col])) : null)), ok = ratio.filter((v) => v !== null), lo = Math.min(...ok), row = ratio.indexOf(lo);
    out.push({ T, col, row, ratio, basis: [...basis], tie: tie || ok.filter((v) => Math.abs(v - lo) < 1e-9).length > 1, raw: T.slice(0, 3).map((q) => (q[col][0] ? qd(q[5], q[col]) : null)) });
    const pr = T[row].map((v) => qd(v, T[row][col])); T = T.map((q, i) => (i === row ? pr : q.map((v, j) => qs(v, qm(q[col], pr[j]))))); basis[row] = col;
  }
  return null;
}
const VAR = ['x₁', 'x₂', 'y₁', 'y₂', 'y₃'], tab = (s) => ({ head: [...VAR, 'b'], rows: s.T.map((q) => q.map(qt)), mark: s.row === undefined ? null : [s.row, s.col] });
export function simplex(seed) {
  const r = rng(seed), want = r.int(0, 2) > 0; let rows, c, S;
  for (let n = 0; ; n++) { // start from an integer optimum where two rows are tight, then keep only clean two-round problems
    const x = r.int(1, 12) * 5, y = r.int(1, 12) * 5, w = () => [r.int(0, 4), r.int(1, 4)], A = w(), B = w().reverse(), C = [r.int(1, 3), r.int(1, 3)];
    if (A[0] * B[1] === A[1] * B[0]) continue;
    rows = shuffle(r, [[...A, A[0] * x + A[1] * y], [...B, B[0] * x + B[1] * y], [...C, C[0] * x + C[1] * y + r.int(1, 8) * 5]]); c = [r.int(1, 9) * 10, r.int(1, 9) * 10]; if (c[0] === c[1]) continue;
    S = simplexRun(rows, c); if (!S || S.length !== 3 || S.some((s) => s.tie) || S.some((s) => s.T.flat().some((v) => v[1] > 6))) continue;
    const e = S[2]; if (!e.basis.includes(0) || !e.basis.includes(1) || e.T.some((q) => q[5][1] > 2) || e.T[3].slice(0, 5).filter((v) => !v[0]).length !== 3) continue; // three basic variables, no further zero: exactly one optimum
    if (want && n < 400 && !S[1].raw.some((v) => v && qv(v) < 0)) continue; break;
  }
  const [s1, s2, e] = S, val = (i) => (e.basis.includes(i) ? qv(e.T[e.basis.indexOf(i)][5]) : 0), Z = qv(e.T[3][5]), t2 = (a, b) => poly([[a, 'x₁'], [b, 'x₂']]), rn = (i) => `${i + 1}. Zeile`;
  const rat = (s) => s.raw.map((v, i) => `${rn(i)}: ${v ? `${qt(s.T[i][5])} : ${s.T[i][s.col][0] < 0 ? `(${qt(s.T[i][s.col])})` : qt(s.T[i][s.col])} = ${f(qv(v), 2)}${qv(v) < 0 ? '  zählt nicht' : ''}` : 'Koeffizient 0, zählt nicht'}`).join('\n');
  const opts = ['1. Zeile', '2. Zeile', '3. Zeile'];
  return { type: 'simplex', seed, points: 14, prompt: `Maximieren Sie Z = ${t2(...c)} mit dem Simplex-Verfahren unter den Bedingungen\n${rows.map((v) => `${t2(v[0], v[1])} ≤ ${v[2]}`).join('\n')}\nx₁, x₂ ≥ 0.\nRechnen Sie die Tableaus auf Papier und tragen Sie hier die Entscheidungen und das Ergebnis ein.`,
    fields: [choice('c1', '1. Tableau: Pivotspalte', ['x₁', 'x₂'], VAR[s1.col]), choice('r1', '1. Tableau: Pivotzeile', opts, rn(s1.row)), choice('r2', '2. Tableau: Pivotzeile', opts, rn(s2.row)), num('x1', 'Optimales x₁', val(0)), num('x2', 'Optimales x₂', val(1)), num('Z', 'Maximales Z', Z)],
    steps: [{ do: 'Starttableau mit Schlupfvariablen y₁, y₂, y₃', why: 'Aus jeder Ungleichung wird mit einer Schlupfvariable eine Gleichung. In der letzten Zeile steht die Zielfunktion mit umgedrehtem Vorzeichen.', tab: tab(s1) },
      { do: `Pivotspalte: ${VAR[s1.col]}`, why: 'Die kleinste (am stärksten negative) Zahl in der letzten Zeile. Diese Variable bringt am meisten pro Stück.' }, { do: rat(s1), why: `Quotient b durch Zahl in der Pivotspalte. Der kleinste nicht negative gewinnt: ${rn(s1.row)}. Dort ist der Engpass.` },
      { do: 'Pivotspalte zum Einheitsvektor machen', why: 'Pivotzeile durch das Pivotelement teilen, dann Vielfache davon von allen anderen Zeilen abziehen. Auch von der letzten Zeile.', tab: tab(s2) },
      { do: `In der letzten Zeile steht noch etwas Negatives bei ${VAR[s2.col]}\n${rat(s2)}`, why: `Also noch eine Runde. Quotienten mit negativem Koeffizienten oder 0 zählen nicht. Pivotzeile ist die ${rn(s2.row)}.` },
      { do: 'Optimales Tableau', why: 'In der letzten Zeile ist nichts mehr negativ, also ist das Optimum erreicht.', tab: tab(e) },
      { do: `x₁ = ${f(val(0))}, x₂ = ${f(val(1))}, Z = ${f(Z)}\n${[2, 3, 4].map((i) => `${VAR[i]} = ${f(val(i))}`).join(', ')}`, why: 'Werte in der Spalte b ablesen. Eine Variable ohne Einheitsvektor ist 0. y sagt, wie viel Kapazität übrig bleibt.' }],
    trap: 'Eine Zeile mit negativem Quotienten gewählt. Nur positive Zahlen in der Pivotspalte sind ein Engpass.', seenIn: [2020] };
}
export function dual(seed) {
  const r = rng(seed), u = ['u₁', 'u₂', 'u₃']; let rows, c, Z;
  for (;;) { rows = [0, 1, 2].map(() => [r.int(1, 6), r.int(1, 6), r.int(2, 30) * 10]); c = [r.int(2, 20) * 5, r.int(2, 20) * 5]; const S = simplexRun(rows, c), z = S?.at(-1).T[3][5]; if (z && z[1] === 1) { Z = z[0]; break; } }
  const line = (j) => poly(rows.map((v, i) => [v[j], u[i]]));
  return { type: 'dual', seed, points: 7, prompt: `Gegeben ist das lineare Optimierungsproblem\nMaximiere Z = ${poly([[c[0], 'x₁'], [c[1], 'x₂']])}\n${rows.map((v) => `${poly([[v[0], 'x₁'], [v[1], 'x₂']])} ≤ ${v[2]}`).join('\n')}\nx₁, x₂ ≥ 0.\nStellen Sie das duale Problem mit den Variablen u₁, u₂, u₃ auf. Das Maximum des Ausgangsproblems ist Z = ${Z}. Wie groß ist das Optimum des dualen Problems?`,
    fields: [choice('m', 'Duale Zielfunktion', ['maximieren', 'minimieren'], 'minimieren'), seq('z', 'Koeffizienten von u₁ u₂ u₃ in der Zielfunktion', rows.map((v) => v[2])), seq('a', '1. Bedingung: Koeffizienten von u₁ u₂ u₃', rows.map((v) => v[0])), int('ra', '1. Bedingung: rechte Seite', c[0]), seq('b', '2. Bedingung: Koeffizienten von u₁ u₂ u₃', rows.map((v) => v[1])), int('rb', '2. Bedingung: rechte Seite', c[1]), choice('s', 'Zeichen in den Bedingungen', ['≤', '≥'], '≥'), int('Z', 'Optimaler Wert des dualen Problems', Z)],
    steps: [{ do: `Minimiere Z* = ${poly(rows.map((v, i) => [v[2], u[i]]))}`, why: 'Aus Maximieren wird Minimieren. Die rechten Seiten wandern in die Zielfunktion. Pro Bedingung gibt es eine Variable u.' }, { do: `${line(0)} ≥ ${c[0]}\n${line(1)} ≥ ${c[1]}`, why: 'Die Spalten werden zu Zeilen, und aus ≤ wird ≥. Rechts stehen die alten Zielkoeffizienten.' }, { do: 'u₁, u₂, u₃ ≥ 0', why: 'Nichtnegativität nicht vergessen.' }, { do: `Z* = Z = ${Z}`, why: 'Im Optimum haben beide Probleme denselben Wert. Die u heißen Schattenpreise: So viel ist eine zusätzliche Einheit Kapazität wert.' }],
    trap: 'Zeilen einfach abgeschrieben. Beim dualen Problem werden die Spalten zu Zeilen.', seenIn: [] };
}

export const GENERATORS = { derivative, limits, turning, curve, marginal, partials, totalDerivative, breakEven, costLevel, linearCost, betriebsoptimum, fromMarginal, materials, transition, elasticityRange, simplex, dual };
/** generator -> exam type id */
export const TYPE_OF = { derivative: 'ableitungen', limits: 'grenzwerte', turning: 'wendepunkt', curve: 'kurvendiskussion', marginal: 'grenzfunktion', partials: 'partielle_ableitungen', totalDerivative: 'partielle_ableitungen', breakEven: 'gewinnzone', costLevel: 'kosten_gleichungen', linearCost: 'kosten_gleichungen', betriebsoptimum: 'betriebsminimum_optimum', fromMarginal: 'grenzkosten_integral', materials: 'matrizen', transition: 'matrizen', elasticityRange: 'elastizitaet', simplex: 'simplex', dual: 'simplex' };

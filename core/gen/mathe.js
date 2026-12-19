/**
 * Task generators: Mathematik (Helmer). Same contract as rechner.js.
 * gen(seed, params?) : `params` fixes the numbers, so the real exam tasks run through the same solver.
 * Field kind "num" is compared with tolerance `tol` (students round intermediate results).
 */
import { rng } from './rechner.js';

const rd = (x, d = 2) => { const v = Math.round((x + Number.EPSILON * Math.sign(x)) * 10 ** d) / 10 ** d; return Object.is(v, -0) ? 0 : v; };
export const f = (x, d = 4) => String(rd(x, d)).replace('.', ',').replace('-', '−');
/** signed term for the middle of a sum: " + 3x" / " − 3x" */
const t = (c, v = '') => `${c < 0 ? ' − ' : ' + '}${Math.abs(c) === 1 && v ? '' : f(Math.abs(c))}${v}`;
const num = (id, label, value, tol) => ({ id, label, kind: 'num', answer: rd(value, 4), tol: tol ?? Math.max(0.02, Math.abs(value) * 0.005) });

/** Input-output table, technology matrix (2022: 13 P., 2025: 20 P.) */
export function leontief(seed, prm) {
  const r = rng(seed);
  let q = prm;
  while (!q) {
    const A = [[r.pick([0.1, 0.2, 0.25, 0.4, 0.5]), r.pick([0.1, 0.2, 0.25, 0.3])], [r.pick([0.1, 0.2, 0.25, 0.4]), r.pick([0.1, 0.2, 0.4, 0.5])]];
    const X = [r.int(2, 8) * 20, r.int(2, 8) * 20];
    const Z = A.map((row) => row.map((a, j) => rd(a * X[j])));
    const y = Z.map((row, i) => rd(X[i] - row[0] - row[1]));
    const xc = [r.int(5, 20) * 20, r.int(5, 20) * 20];
    const yc = [rd((1 - A[0][0]) * xc[0] - A[0][1] * xc[1]), rd(-A[1][0] * xc[0] + (1 - A[1][1]) * xc[1])];
    const xb = [r.int(4, 12) * 20, r.int(4, 12) * 20];
    const yb = [(1 - A[0][0]) * xb[0] - A[0][1] * xb[1], -A[1][0] * xb[0] + (1 - A[1][1]) * xb[1]];
    if ([...y, ...yc, ...yb].every((v) => v > 0) && Z.flat().every(Number.isInteger) && yc.every(Number.isInteger)) q = { Z, y, xb, yc };
  }
  const { Z, y, xb, yc } = q;
  const X = Z.map((row, i) => row[0] + row[1] + y[i]);
  const A = Z.map((row) => row.map((z, j) => z / X[j]));
  const M = [[1 - A[0][0], -A[0][1]], [-A[1][0], 1 - A[1][1]]];
  const yb = M.map((m) => m[0] * xb[0] + m[1] * xb[1]);
  const det = M[0][0] * M[1][1] - M[0][1] * M[1][0];
  const xc = [(M[1][1] * yc[0] - M[0][1] * yc[1]) / det, (-M[1][0] * yc[0] + M[0][0] * yc[1]) / det];
  const mat = (m) => m.map((row) => `( ${row.map((v) => f(v)).join('   ')} )`).join('\n');
  return { type: 'leontief', seed, points: 20,
    prompt: 'Eine Produktionsstätte besteht aus zwei Abteilungen. Jede stellt ein Produkt her, das für den Markt, die andere Abteilung und den eigenen Bedarf produziert wird (Mengeneinheiten siehe Tabelle).\n'
      + `a) Berechnen Sie die Technologiematrix.\nb) Welche Mengen y könnten am Markt angeboten werden, wenn der Produktionsvektor x = (${f(xb[0])}; ${f(xb[1])}) beträgt?\nc) Welche Gesamtproduktion x muss eingeplant werden, wenn am Markt y = (${f(yc[0])}; ${f(yc[1])}) angeboten werden soll?`,
    table: { head: ['', 'Abteilung 1', 'Abteilung 2', 'Markt y'], rows: Z.map((row, i) => [`Abteilung ${i + 1}`, ...row, y[i]]) },
    fields: [num('a11', 'a) a₁₁', A[0][0], 0.005), num('a12', 'a₁₂', A[0][1], 0.005), num('a21', 'a₂₁', A[1][0], 0.005), num('a22', 'a₂₂', A[1][1], 0.005),
      num('y1', 'b) y₁', yb[0]), num('y2', 'y₂', yb[1]), num('x1', 'c) x₁', xc[0]), num('x2', 'x₂', xc[1])],
    steps: [
      { do: `x₁ = ${Z[0][0]} + ${Z[0][1]} + ${y[0]} = ${X[0]}\nx₂ = ${Z[1][0]} + ${Z[1][1]} + ${y[1]} = ${X[1]}`, why: 'Gesamtproduktion = Zeilensumme: alles, was die Abteilung liefert (intern und an den Markt).' },
      { do: `a₁₁ = ${Z[0][0]}/${X[0]} = ${f(A[0][0])}   a₁₂ = ${Z[0][1]}/${X[1]} = ${f(A[0][1])}\na₂₁ = ${Z[1][0]}/${X[0]} = ${f(A[1][0])}   a₂₂ = ${Z[1][1]}/${X[1]} = ${f(A[1][1])}`, why: 'Jede SPALTE durch die Gesamtproduktion der empfangenden Abteilung teilen: Bedarf je produzierter Einheit.' },
      { do: `E − A =\n${mat(M)}`, why: 'Markt = Produktion − Eigenverbrauch: y = x − A·x = (E − A)·x.' },
      { do: `y₁ = ${f(M[0][0])}·${f(xb[0])}${t(M[0][1])}·${f(xb[1])} = ${f(yb[0])}\ny₂ = ${f(M[1][0])}·${f(xb[0])}${t(M[1][1])}·${f(xb[1])} = ${f(yb[1])}`, why: 'Teil b: einfach einsetzen, Zeile mal Spalte.' },
      { do: `det(E − A) = ${f(M[0][0])}·${f(M[1][1])} − (${f(M[0][1])})·(${f(M[1][0])}) = ${f(det)}`, why: 'Teil c ist die Umkehrung: x = (E − A)⁻¹ · y. Die Determinante darf nicht 0 sein.' },
      { do: `(E − A)⁻¹ = 1/${f(det)} ·\n${mat([[M[1][1], -M[0][1]], [-M[1][0], M[0][0]]])}`, why: '2×2-Inverse: Hauptdiagonale tauschen, Nebendiagonale Vorzeichen umdrehen, durch die Determinante teilen.' },
      { do: `x₁ = (${f(M[1][1])}·${f(yc[0])}${t(-M[0][1])}·${f(yc[1])}) / ${f(det)} = ${f(xc[0])}\nx₂ = (${f(-M[1][0])}·${f(yc[0])}${t(M[0][0])}·${f(yc[1])}) / ${f(det)} = ${f(xc[1])}`, why: 'Probe: x in (E − A)·x einsetzen, es muss y herauskommen.' }],
    trap: 'Durch die Zeilensumme der falschen Abteilung geteilt: Spalte 1 durch x₁, Spalte 2 durch x₂.', seenIn: [2022, 2025] };
}

/** Profit in price and advertising (2025, 20 P.) */
export function profitPriceAds(seed, prm) {
  const r = rng(seed);
  let q = prm;
  while (!q) {
    const A = r.pick([0.5, 0.75, 1, 1.25, 1.5, 2]), B = r.pick([0.4, 0.5, 0.6, 0.75, 1]);
    const p = r.int(3, 12) * 5, a = r.int(4, 20) * 5;
    const c = rd(a - 2 * A * p), d = rd(2 * B * a - p); // G = -A p² + p a - c p - B a² + d a - F, chosen so that (p, a) is stationary
    if (4 * A * B - 1 > 0.05 && c > 0 && d > 0) q = { A, B, c, d, F: r.int(2, 12) * 100 };
  }
  const { A, B, c, d, F } = q;
  const det = 4 * A * B - 1;
  const p = (d - 2 * B * c) / det, a = c + 2 * A * p;
  const G = -A * p * p + p * a - c * p - B * a * a + d * a - F;
  return { type: 'profitPriceAds', seed, points: 20,
    prompt: `Ein Unternehmen erzielt den Gewinn in Abhängigkeit vom Preis p und dem Werbeaufwand a:\nG(p; a) = −${f(A)}p² + p·a − ${f(c)}p − ${f(B)}·(√a)⁴ + ${f(d)}a − ${F}   mit a ≥ 0, p > 0.\nBerechnen Sie ein mögliches Gewinnmaximum.`,
    fields: [num('p', 'p', p), num('a', 'a', a), num('G', 'Maximaler Gewinn G', G), num('det', 'Determinante der Hesse-Matrix', det)],
    steps: [
      { do: '(√a)⁴ = (a^(1/2))⁴ = a²', why: 'Zuerst vereinfachen. Das ist der eingebaute Stolperstein.' },
      { do: `G_p = −${f(2 * A)}p + a − ${f(c)} = 0\nG_a = p − ${f(2 * B)}a + ${f(d)} = 0`, why: 'Notwendige Bedingung: beide ersten partiellen Ableitungen gleich 0.' },
      { do: `a = ${f(2 * A)}p + ${f(c)}`, why: 'Erste Gleichung nach a auflösen.' },
      { do: `p − ${f(2 * B)}·(${f(2 * A)}p + ${f(c)}) + ${f(d)} = 0  ⇒  p = ${f(p)},  a = ${f(a)}`, why: 'In die zweite Gleichung einsetzen, dann zurückrechnen.' },
      { do: `G_pp = −${f(2 * A)}   G_aa = −${f(2 * B)}   G_pa = 1\nD = (−${f(2 * A)})·(−${f(2 * B)}) − 1² = ${f(det)} > 0 und G_pp < 0  ⇒  Maximum`, why: 'Hinreichende Bedingung. D > 0: Extremum, G_pp < 0: Maximum. Ohne diesen Nachweis fehlen Punkte.' },
      { do: `G(${f(p)}; ${f(a)}) = ${f(G)}`, why: 'In die ursprüngliche Gewinnfunktion einsetzen; Definitionsbereich prüfen: a ≥ 0, p > 0.' }],
    trap: 'Hinreichende Bedingung oder den Gewinnwert am Ende vergessen.', seenIn: [2025] };
}

/** Production function, price-demand function, factor price (2025, 20 P.) */
export function profitProduction(seed, prm) {
  const r = rng(seed);
  const q = prm || { k: r.pick([2, 4, 5, 10]), P: r.int(6, 20) * 10, m: r.int(1, 6), w: r.int(1, 8), F: r.int(1, 10) * 10 };
  const { k, P, m, w, F } = q;
  const cx = w / k ** 2, q2 = m + cx;
  const x = P / (2 * q2), G = P * x - q2 * x * x - F;
  return { type: 'profitProduction', seed, points: 20,
    prompt: `Gegeben sei eine Produktionsfunktion x(r) = ${k}·√r, wobei r die eingesetzte Menge an Arbeitseinheiten darstellt und x der produzierte Output ist. Die Preis-Absatz-Funktion laute p(x) = ${P} − ${m === 1 ? '' : m}x. Der Preis pro Arbeitseinheit betrage ${w} Geldeinheiten. Es bestehen fixe Kosten in Höhe von ${F} Geldeinheiten. Liegt ein Gewinnmaximum vor? Berechnen Sie dieses gegebenenfalls.`,
    fields: [num('x', 'Gewinnmaximale Menge x', x), num('G', 'Maximaler Gewinn G', G), num('p', 'Preis p', P - m * x), num('r', 'Arbeitseinheiten r', x * x / k ** 2)],
    steps: [
      { do: `x = ${k}·√r  ⇒  √r = x/${k}  ⇒  r(x) = x²/${k ** 2}`, why: 'Die Kosten hängen von r ab, der Erlös von x. Deshalb zuerst die Umkehrfunktion bilden.' },
      { do: `K(x) = ${w}·x²/${k ** 2} + ${F} = ${f(cx)}x² + ${F}`, why: 'Kosten = Faktorpreis · Faktormenge + Fixkosten.' },
      { do: `E(x) = p(x)·x = ${P}x − ${m === 1 ? '' : m}x²`, why: 'Erlös = Preis · Menge.' },
      { do: `G(x) = E(x) − K(x) = ${P}x − ${f(q2)}x² − ${F}`, why: 'Minusklammer beachten: auch die Fixkosten werden abgezogen.' },
      { do: `G'(x) = ${P} − ${f(2 * q2)}x = 0  ⇒  x = ${f(x, 2)}`, why: 'Notwendige Bedingung.' },
      { do: `G''(x) = −${f(2 * q2)} < 0  ⇒  Maximum`, why: 'Hinreichende Bedingung: die Frage „Liegt ein Maximum vor?“ wird genau hier beantwortet.' },
      { do: `G(${f(x, 2)}) = ${f(G, 2)},  p = ${f(P - m * x, 2)},  r = ${f(x * x / k ** 2, 2)}`, why: 'Mit dem ungerundeten x weiterrechnen.' }],
    trap: 'p ist hier doppelt belegt: Absatzpreis p(x) und Preis pro Arbeitseinheit. Nicht verwechseln.', seenIn: [2025] };
}

/** Two products, joint cost function (2022, 22 P.) */
export function profitTwoGoods(seed, prm) {
  const r = rng(seed);
  let q = prm;
  while (!q) {
    const c = { a1: r.int(4, 12) * 10, b1: r.int(1, 4), a2: r.int(4, 12) * 10, b2: r.int(1, 5), c11: r.int(1, 4), c12: r.int(1, 5), c22: r.int(1, 4) };
    const u = 2 * (c.b1 + c.c11), v = 2 * (c.b2 + c.c22), D = u * v - c.c12 ** 2;
    if (D > 0 && v * c.a1 - c.c12 * c.a2 > 0 && u * c.a2 - c.c12 * c.a1 > 0) q = c;
  }
  const { a1, b1, a2, b2, c11, c12, c22 } = q;
  const u = 2 * (b1 + c11), v = 2 * (b2 + c22), D = u * v - c12 ** 2;
  const x1 = (v * a1 - c12 * a2) / D, x2 = (u * a2 - c12 * a1) / D;
  const G = a1 * x1 + a2 * x2 - (u / 2) * x1 ** 2 - (v / 2) * x2 ** 2 - c12 * x1 * x2;
  const k = (n) => (n === 1 ? '' : n);
  return { type: 'profitTwoGoods', seed, points: 22,
    prompt: `In einem Unternehmen werden zwei unterschiedliche Flüssigkeiten hergestellt. Die Preis-Absatz-Funktionen lauten:\np(x₁) = ${a1} − ${k(b1)}x₁  und  p(x₂) = ${a2} − ${k(b2)}x₂\nKostenfunktion: K(x₁, x₂) = ${k(c11)}x₁² + ${k(c12)}x₁x₂ + ${k(c22)}x₂²\nGeben Sie die Erlösfunktion E(x₁, x₂) an. Ermitteln Sie ein mögliches Gewinnmaximum.`,
    fields: [num('x1', 'x₁', x1), num('x2', 'x₂', x2), num('G', 'Maximaler Gewinn G', G), num('D', 'Determinante der Hesse-Matrix', D)],
    steps: [
      { do: `E(x₁, x₂) = ${a1}x₁ − ${k(b1)}x₁² + ${a2}x₂ − ${k(b2)}x₂²`, why: 'Erlös = p₁·x₁ + p₂·x₂.' },
      { do: `G = E − K = ${a1}x₁ − ${u / 2}x₁² + ${a2}x₂ − ${v / 2}x₂² − ${k(c12)}x₁x₂`, why: 'Gleichartige Terme zusammenfassen.' },
      { do: `G₁ = ${a1} − ${u}x₁ − ${k(c12)}x₂ = 0\nG₂ = ${a2} − ${v}x₂ − ${k(c12)}x₁ = 0`, why: 'Notwendige Bedingung: lineares Gleichungssystem mit zwei Unbekannten.' },
      { do: `x₁ = (${v}·${a1} − ${c12}·${a2}) / ${D} = ${f(x1)}\nx₂ = (${u}·${a2} − ${c12}·${a1}) / ${D} = ${f(x2)}`, why: 'Einsetzen, Additionsverfahren oder Cramer-Regel: alle liefern dasselbe.' },
      { do: `G₁₁ = −${u}   G₂₂ = −${v}   G₁₂ = −${c12}\nD = ${u}·${v} − ${c12}² = ${D} > 0 und G₁₁ < 0  ⇒  Maximum`, why: 'Hinreichende Bedingung mit der Hesse-Matrix.' },
      { do: `G_max = ${f(G)}`, why: 'Optimale Mengen in G einsetzen.' }],
    trap: 'Beim Ableiten nach x₁ bleibt vom Mischterm der Faktor x₂ stehen.', seenIn: [2022] };
}

/** Linear supply and demand from a table, equilibrium (2022, 14 P.) */
export function market(seed, prm) {
  const r = rng(seed);
  let q = prm;
  while (!q) {
    const p1 = r.int(1, 8) * 0.5, p2 = p1 + r.int(2, 10) * 0.5, A1 = r.int(5, 30) * 10, A2 = A1 + r.int(5, 40) * 10, N2 = r.int(2, 20) * 10, N1 = N2 + r.int(10, 60) * 10;
    if (N1 > A1 && N2 < A2) q = { p1, p2, A1, A2, N1, N2 };
  }
  const { p1, p2, A1, A2, N1, N2 } = q;
  const ms = (p2 - p1) / (A2 - A1), bs = p1 - ms * A1, md = (p2 - p1) / (N2 - N1), bd = p1 - md * N1;
  const x = (bd - bs) / (ms - md), p = ms * x + bs;
  const xmax = -bd / md;
  return { type: 'market', seed, points: 14,
    prompt: 'Ein Unternehmen kennt aufgrund von Marktbeobachtungen den Zusammenhang zwischen Preis, Angebotsmenge und Nachfragemenge (siehe Tabelle).\na) Ermitteln Sie die Angebotsfunktion und die Nachfragefunktion in Abhängigkeit vom Output mit linearem Ansatz. Bestimmen Sie die ökonomischen Definitionsbereiche.\nb) Berechnen Sie das Marktgleichgewicht. Was bedeutet es?',
    table: { head: ['Preis in € pro Stück', 'Angebotsmenge', 'Nachfragemenge'], rows: [[f(p1, 2), A1, N1], [f(p2, 2), A2, N2]] },
    fields: [num('ms', 'Angebot: Steigung', ms, Math.abs(ms) * 0.02), num('bs', 'Angebot: Achsenabschnitt', bs), num('md', 'Nachfrage: Steigung', md, Math.abs(md) * 0.02), num('bd', 'Nachfrage: Achsenabschnitt', bd),
      num('x', 'Gleichgewichtsmenge', x, Math.abs(x) * 0.01), num('p', 'Gleichgewichtspreis', p)].map((o) => (o.id[0] === 'm' ? { ...o, answer: rd({ ms, md }[o.id], 6) } : o)),
    steps: [
      { do: `p_A(x) = m·x + b:  m = (${f(p2)} − ${f(p1)}) / (${A2} − ${A1}) = ${f(ms, 6)}\nb = ${f(p1)} − ${f(ms, 6)}·${A1} = ${f(bs)}`, why: '„In Abhängigkeit vom Output“ heißt: x ist die Menge, p die abhängige Größe.' },
      { do: `p_N(x):  m = (${f(p2)} − ${f(p1)}) / (${N2} − ${N1}) = ${f(md, 6)}\nb = ${f(p1)} − (${f(md, 6)})·${N1} = ${f(bd)}`, why: 'Nachfrage hat negative Steigung, Angebot positive. Das ist deine schnelle Kontrolle.' },
      { do: `Nachfrage: 0 ≤ x ≤ ${f(xmax, 2)}\nAngebot: ${bs < 0 ? `x ≥ ${f(-bs / ms, 2)}` : 'x ≥ 0'}`, why: 'Ökonomisch sinnvoll: Menge und Preis dürfen nicht negativ sein. Grenze = Nullstelle.' },
      { do: `p_A(x) = p_N(x)  ⇒  x = (${f(bd)}${t(-bs)}) / (${f(ms, 6)}${t(-md)}) = ${f(x, 2)}\np = ${f(p, 2)}`, why: 'Gleichsetzen, nach x auflösen, in eine der beiden Funktionen einsetzen.' },
      { do: 'Bei diesem Preis ist die angebotene Menge gleich der nachgefragten Menge, der Markt ist geräumt.', why: 'Der Antwortsatz bringt eigene Punkte.' }],
    trap: 'x und p vertauscht: Steigung = Preisdifferenz durch Mengendifferenz.', seenIn: [2022] };
}

/** Price elasticity of x(p) = c·e^((-a p + b) p) (2022, 13 P.) */
export function elasticityExp(seed, prm) {
  const r = rng(seed);
  const q = prm || { c: r.int(1, 10) * 10, a: r.int(1, 4), b: r.int(2, 8), p0: r.int(1, 5) };
  const { c, a, b, p0 } = q;
  const eps = -2 * a * p0 * p0 + b * p0, abs = Math.abs(eps);
  const disc = b * b - 8 * a;
  const roots = [(b + Math.sqrt(b * b + 8 * a)) / (4 * a)];
  if (disc >= 0) roots.push((b - Math.sqrt(disc)) / (4 * a), (b + Math.sqrt(disc)) / (4 * a));
  const prices = [...new Set(roots.map((v) => rd(v, 4)))].sort((m, n) => m - n);
  const grade = abs > 1 ? 'elastisch' : abs < 1 ? 'unelastisch' : 'proportional elastisch';
  const ka = a === 1 ? '' : a;
  const meaning = eps === 0 ? 'Eine kleine Preisänderung verändert die Nachfrage hier praktisch nicht.'
    : `Steigt der Preis um 1 %, ${eps < 0 ? 'sinkt' : 'steigt'} die Nachfrage um etwa ${f(abs, 2)} %.`;
  return { type: 'elasticityExp', seed, points: 13,
    prompt: `Gegeben sei die Nachfragefunktion x(p) = ${c}·e^((−${ka}p + ${b})·p), p ≥ 0.\na) Berechnen Sie die Preiselastizität der Nachfrage bei einem Preis von ${p0} Geldeinheiten. Interpretieren Sie Ihr Ergebnis. Wie lautet der Grad der Elastizität?\nb) Berechnen Sie den Preis bzw. die Preise, bei denen die Nachfrage proportional elastisch ist.`,
    fields: [num('e', `a) ε(${p0})`, eps), { id: 'g', label: 'Grad', kind: 'choice', options: ['elastisch', 'unelastisch', 'proportional elastisch'], answer: grade },
      { id: 'p', label: 'b) Preise mit |ε| = 1', kind: 'numSet', answer: prices, tol: 0.02 }],
    steps: [
      { do: `x(p) = ${c}·e^(−${ka}p² + ${b}p)`, why: 'Exponent ausmultiplizieren, dann ist die Kettenregel einfach.' },
      { do: `x'(p) = (−${2 * a}p + ${b})·x(p)`, why: 'Kettenregel: Ableitung des Exponenten mal die Funktion selbst.' },
      { do: `ε(p) = x'(p)·p / x(p) = (−${2 * a}p + ${b})·p = −${2 * a}p² + ${b}p`, why: 'x(p) kürzt sich vollständig heraus. Der Faktor vor der e-Funktion ist egal.' },
      { do: `ε(${p0}) = −${2 * a}·${p0}² + ${b}·${p0} = ${f(eps)}\n|ε| = ${f(abs)}  ⇒  ${grade}`, why: meaning },
      { do: `|ε| = 1:  −${2 * a}p² + ${b}p = −1  und  −${2 * a}p² + ${b}p = 1`, why: 'Betrag auflösen ergibt ZWEI Gleichungen.' },
      { do: `p = ${prices.map((v) => f(v)).join('  oder  ')}`, why: `abc-/pq-Formel; nur p ≥ 0 gilt.${disc < 0 ? ' Die Gleichung mit +1 hat hier keine reelle Lösung.' : ''}` }],
    trap: 'Nur ε = −1 gelöst und ε = +1 vergessen.', seenIn: [2022] };
}

export const GENERATORS = { leontief, profitPriceAds, profitProduction, profitTwoGoods, market, elasticityExp };

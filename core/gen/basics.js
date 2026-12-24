/**
 * Grundlagen: the small calculation steps behind the big maths tasks, one skill at a time (contract: tasks/grundlagen.md).
 * task(id, level, seed) -> { skill, level, seed, ask, tex, say, boxes | options + answer, why }
 *
 * Every formula is written once, as LaTeX; say() turns it into typed maths (x², √x, 1/x), so both always mean the same.
 * [[8]] or [[1/2]] in a formula is an answer box with that value, ? is the place an option belongs to.
 * tools/basicstest.mjs recalculates every item without knowing anything of this file.
 */
import { rng } from './rechner.js';
import { f } from './mathe.js';
import { rd, frac, gcd, shuffle } from './mathe2.js';

/* ---------- LaTeX -> typed maths ---------- */
const SUP = { '−': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', x: 'ˣ', n: 'ⁿ' };
const up = (s) => [...s].map((c) => SUP[c]).join('');
const WORD = { cdot: '·', lambda: 'λ', pm: ' ± ', ne: ' ≠ ', le: ' ≤ ', ge: ' ≥ ', quad: ' ', ',': ' ', '%': '%', det: 'det', left: '', right: '' };
/** something that needs no brackets as a denominator */
const ATOM = /^(?:\d+(?:,\d+)?|[a-zλ▢](?:⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+|\^▢)?|[³⁴⁵]?√(?:[a-z\d]+|\([^()]*\))|e\^\([^()]*\)|\([^()]*\)[²³⁴⁵]?)$/;
function T(s) {
  let i = 0, o = '', fr = false;
  const braces = () => { let d = 0, j = i; do { d += s[j] === '{' ? 1 : s[j] === '}' ? -1 : 0; j++; } while (d); const x = s.slice(i + 1, j - 1); i = j; return T(x); };
  const bounds = () => { i++; const a = braces(); i++; return `von ${a} bis ${braces()}`; };
  const add = (x) => { if (fr && /^[\dA-Za-zλ√(▢]/.test(x)) o += '·'; fr = false; o += x; }; // 1/2·x, never 1/2x
  while (i < s.length) {
    const c = s[i];
    if (c === ' ') { i++; continue; }
    if (s.startsWith('{,}', i)) { i += 3; o += ','; continue; }
    if (c === '\\') {
      const n = /\\([A-Za-z]+|.)/y; n.lastIndex = i; const w = n.exec(s)[1]; i += w.length + 1;
      if (w === 'frac') { const a = braces(), b = braces(); add((/ [+−] |\//.test(a) ? `(${a})` : a) + '/' + (ATOM.test(b) ? b : `(${b})`)); fr = true; } else if (w === 'sqrt') { let k = ''; if (s[i] === '[') { k = up(s[i + 1]); i += 3; } const a = braces(); if (k && /[\d\w]$/.test(o)) o += '·'; add(`${k}√${/^(\d+|[a-z▢])$/.test(a) ? a : `(${a})`}`); } else if (w === 'box') { braces(); add('▢'); } else if (w === 'ln') { if (/[\d\w▢]$/.test(o)) o += '·'; add('ln' + (/^ *(\(|\||\\left)/.test(s.slice(i)) ? '' : ' ')); } else if (w === 'int') add(s[i] === '_' ? `∫ ${bounds()} über ` : '∫ ');
      else if (w === 'begin') { const e = s.indexOf('\\end{pmatrix}', i); add(`(${s.slice(i + 9, e).split('\\\\').map((r) => r.split('&').map(T).join(' ')).join('; ')})`); i = e + 13; } else if (w === 'right' && s[i] === ']' && s[i + 1] === '_') { i++; o += `] ${bounds()}`; } else if (w === 'lambda') add('λ'); else { fr = false; o += WORD[w]; }
      continue;
    }
    if (c === '{') { add(braces()); continue; }
    if (c === '^') { i++; const x = s[i] === '{' ? braces() : s[i++]; o += /^−?\d+$|^[xn]$/.test(x) ? up(x) : x === '▢' ? '^▢' : `^(${x})`; continue; }
    if (c === '_') { i++; const x = s[i] === '{' ? braces() : s[i++]; o += /^\d$/.test(x) ? '₀₁₂₃₄₅₆₇₈₉'[x] : '_' + x; continue; }
    i++;
    if (c === '+' || c === '-') { const sign = c === '+' ? '+' : '−'; o += !o.trim() || /[(\[=≠<>≤≥;·:,±]$|(von|bis|über)$/.test(o.trimEnd()) || (o.endsWith('|') && o.split('|').length % 2 === 0) ? sign : ` ${sign} `; fr = false; } else if ('=<>:'.includes(c)) { o += ` ${c} `; fr = false; } else if (c === ',' || c === ';') { o += c + ' '; fr = false; } else add(c);
  }
  return o.replace(/ +/g, ' ').trim();
}

/* ---------- small helpers for LaTeX ---------- */
const N = (v) => f(v).replace('−', '-').replace(',', '{,}');
const Nb = (v) => (v < 0 ? `(${N(v)})` : N(v));
const nb = (v) => (v < 0 ? `(${f(v)})` : f(v));
/** coefficient in front of a letter: 1x and −1x are never written */
const c1 = (v) => (v === 1 ? '' : v === -1 ? '-' : N(v));
/** sum of [number, letters]; no 0x, no 1x, no "+ −" */
const P = (...terms) => { let s = ''; for (const [c, v = ''] of terms) { if (!rd(c)) continue; const a = Math.abs(rd(c)), b = v && a === 1 ? v : N(a) + v; s += (c < 0 ? '-' : s ? '+' : '') + b; } return s || '0'; };
/** xⁿ */
const X = (n, v = 'x') => (n === 0 ? '' : n === 1 ? v : `${v}^{${n}}`);
/** reduced fraction in LaTeX, and as the value of a box */
const R = (a, b) => { const g = gcd(a, b) * Math.sign(b), n = a / g, d = b / g; return d === 1 ? String(n) : `${n < 0 ? '-' : ''}\\frac{${Math.abs(n)}}{${d}}`; };
const Q = (a, b) => frac(a, b).replace('−', '-');
/** two boxes for a reduced fraction */
const RB = (a, b) => { const g = gcd(a, b); return `\\frac{[[${a / g}]]}{[[${b / g}]]}`; };
const M = (...rows) => `\\begin{pmatrix}${rows.map((r) => r.map((x) => (typeof x === 'number' ? N(x) : x)).join('&')).join('\\\\')}\\end{pmatrix}`;
const till = (make, ok) => { for (;;) { const x = make(); if (ok(...x)) return x; } };
const co = (a, b) => gcd(a, b) === 1;
const DOT = '\\cdot ';

/** F: fill in, C: choose. tex is one line or a list of lines. */
const F = (ask, tex, why, more) => ({ ask, tex, why, ...more });
const C = (ask, tex, right, wrong, why) => ({ ask, tex, right, wrong, why });
const ANY = { anyOrder: true };

export const GROUPS = [
  { id: 'zahlen', title: 'Zahlen und Vorzeichen' },
  { id: 'terme', title: 'Klammern und Terme' },
  { id: 'potenzen', title: 'Potenzen, Wurzeln, e und ln' },
  { id: 'gleichungen', title: 'Gleichungen' },
  { id: 'ableiten', title: 'Ableiten' },
  { id: 'aufleiten', title: 'Aufleiten' },
  { id: 'einsetzen', title: 'Einsetzen und Matrizen' },
];

const FULL = 'Rechne aus, vollständig gekürzt', CUT = 'Schreib es vollständig gekürzt', GAP = 'Was fehlt?', SUM = 'Fasse zusammen', CALC = 'Rechne aus';
const DEC = [[0.5, 2], [0.2, 5], [0.25, 4], [0.1, 10]];
const LET = ['x', 'p', 'y', 't', 'r'];

const LIST = [
  /* ==================== Zahlen und Vorzeichen ==================== */
  { id: 'vz-plus', group: 'zahlen', title: 'Plus und minus mit negativen Zahlen', rule: '−a − b = −(a + b) und a − (−b) = a + b', tip: 'Zwei Minuszeichen werden nur zu Plus, wenn sie direkt nebeneinander stehen.', ex: '−3 − 5 = −8', sec: 6, types: ['gewinnzone', 'simplex', 'lgs_inverse', 'input_output'], levels: [
    [
      ({ int }) => { const [a, b] = till(() => [int(1, 9), int(3, 15)], (x, y) => x < y); return F(CALC, `${a}-${b}=[[${a - b}]]`, `${b} ist um ${b - a} größer als ${a} und hat das Minus, also −${b - a}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 12), int(2, 12)], (x, y) => x !== y); return F(CALC, `-${a}+${b}=[[${b - a}]]`, b > a ? `${b} ist um ${b - a} größer als ${a} und hat das Plus, also ${b - a}.` : `${a} ist um ${a - b} größer als ${b} und hat das Minus, also −${a - b}.`); },
      ({ int }) => { const a = int(2, 12), b = int(2, 12); return F(CALC, `-${a}-${b}=[[${-a - b}]]`, `Beides geht ins Minus: ${a} + ${b} = ${a + b}, also −${a + b}.`); },
    ], [
      ({ int }) => { const a = int(2, 12), b = int(2, 12); return F(CALC, `${a}-(-${b})=[[${a + b}]]`, `Minus und Minus nebeneinander wird Plus: ${a} + ${b} = ${a + b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 15), int(2, 15)], (x, y) => x !== y); return F(CALC, `-${a}-(-${b})=[[${b - a}]]`, `Aus −(−${b}) wird Plus: −${a} + ${b} = ${f(b - a)}.`); },
      ({ int }) => { const a = int(2, 12), b = int(2, 12); return F(CALC, `-${a}+(-${b})=[[${-a - b}]]`, `Plus und Minus wird Minus: −${a} − ${b} = −${a + b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(5, 20)], (x, y) => x < y); return F(GAP, `${a}-[[${b}]]=${a - b}`, `Von ${a} bis −${b - a} sind es ${a} + ${b - a} = ${b} Schritte nach unten.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 12), int(2, 12)], (x, y) => x !== y); return C(CALC, `-${a}-${b}=?`, `${-a - b}`, [`${a + b}`, `${b - a}`, `${a - b}`], `Hier stehen keine zwei Minus nebeneinander: ${a} + ${b} = ${a + b}, also −${a + b}.`); },
    ], [
      ({ int }) => { const [a, b, c] = till(() => [int(5, 40) * 10, int(5, 50) * 10, int(1, 15) * 10], (x, y, z) => y !== x + z && y !== x); return F(CALC, `-${a}+${b}-${c}=[[${b - a - c}]]`, `Erst alles mit Minus: ${a} + ${c} = ${a + c}. Dann ${b} − ${a + c} = ${f(b - a - c)}.`); },
      ({ int }) => { const [a, b, c] = till(() => [int(2, 20) * 10, int(5, 30) * 10, int(1, 9) * 10], (x, y, z) => x + z !== y); return F(CALC, `${a}-${b}-(-${c})=[[${a - b + c}]]`, `−(−${c}) wird Plus: ${a} + ${c} = ${a + c}, dann ${a + c} − ${b} = ${f(a + c - b)}.`); },
      ({ int }) => { const [a, b] = till(() => [int(5, 30) * 10, int(1, 25) * 10], (x, y) => y < x); return F(GAP, `-${a}+[[${a - b}]]=-${b}`, `Von −${a} hoch bis −${b} fehlen ${a} − ${b} = ${a - b}.`); },
      ({ int }) => { const [e, k, k2] = till(() => [int(5, 30) * 10, int(3, 20) * 10, int(3, 20) * 10], (x, y, z) => x < y + z); return F('Erlös minus Kosten', `${e}-(${k}+${k2})=[[${e - k - k2}]]`, `Kosten zusammen ${k} + ${k2} = ${k + k2}. Dann ${e} − ${k + k2} = −${k + k2 - e}: Verlust.`); },
    ]] },

  { id: 'vz-mal', group: 'zahlen', title: 'Vorzeichen bei mal, geteilt und hoch', rule: '(−a)·(−b) = a·b und (−a)·b = −a·b', tip: 'Ohne Klammer gehört das Minus nicht zum Quadrat: −3² = −9, aber (−3)² = 9.', ex: '(−3)² = 9 und −3² = −9', sec: 7, types: ['gewinnmax_multivar', 'extrema_1var', 'lgs_inverse', 'simplex'], levels: [
    [
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F(CALC, `(-${a})${DOT}(-${b})=[[${a * b}]]`, `Minus mal minus ist plus: ${a}·${b} = ${a * b}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F(CALC, `${a}${DOT}(-${b})=[[${-a * b}]]`, `Ein Minus bleibt: ${a}·${b} = ${a * b}, also −${a * b}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), s = int(0, 1); return F(CALC, `\\frac{-${a * b}}{${s ? '-' : ''}${b}}=[[${s ? a : -a}]]`, s ? `Minus durch minus ist plus: ${a * b} : ${b} = ${a}.` : `Ein Minus bleibt: ${a * b} : ${b} = ${a}, also −${a}.`); },
      ({ int }) => { const a = int(2, 10); return F(CALC, `(-${a})^{2}=[[${a * a}]]`, `Die Klammer gehört dazu: (−${a})·(−${a}) = ${a * a}.`); },
    ], [
      ({ int }) => { const a = int(2, 12); return F(CALC, `-${a}^{2}=[[${-a * a}]]`, `Ohne Klammer erst ${a}² = ${a * a}, dann das Minus davor: −${a * a}.`); },
      ({ pick }) => { const [a, n] = pick([[2, 3], [3, 3], [4, 3], [5, 3], [10, 3], [2, 4], [3, 4], [2, 5]]), v = (-a) ** n; return F(CALC, `(-${a})^{${n}}=[[${v}]]`, `${n} mal Minus, ${n % 2 ? 'ungerade: Minus bleibt' : 'gerade: Minus fällt weg'}. ${a}${up(String(n))} = ${a ** n}, also ${f(v)}.`); },
      ({ int }) => { const a = int(2, 6), b = int(2, 5); return F(CALC, `-${a}${DOT}${b}^{2}=[[${-a * b * b}]]`, `Erst hoch, dann mal: ${b}² = ${b * b}, dann −${a}·${b * b} = −${a * b * b}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), s = int(0, 1); return F(GAP, `-${a}${DOT}[[${s ? -b : b}]]=${s ? '' : '-'}${a * b}`, s ? `Das Ergebnis ist plus, also fehlt auch ein Minus: −${b}.` : `Das Minus steht schon links: ${a}·${b} = ${a * b}, also ${b}.`); },
      ({ int }) => { const a = int(3, 12); return C(CALC, `-${a}^{2}=?`, `${-a * a}`, [`${a * a}`, `${-2 * a}`, `${2 * a}`], `Das Quadrat gehört nur zur ${a}: ${a}² = ${a * a}, davor das Minus.`); },
    ], [
      ({ int }) => { const a = int(2, 6), b = int(2, 6); return F(CALC, `-${a}${DOT}(-${b})^{2}=[[${-a * b * b}]]`, `(−${b})² = ${b * b}, dann −${a}·${b * b} = −${a * b * b}.`); },
      ({ int }) => { const a = int(1, 5), k = int(2, 12); return F('Scheitel: −b geteilt durch 2a', `\\frac{-${2 * a * k}}{2${DOT}(-${a})}=[[${k}]]`, `Unten 2·(−${a}) = −${2 * a}. Minus durch minus ist plus: ${2 * a * k} : ${2 * a} = ${k}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), c = int(1, 5); return F(CALC, `(-${a})${DOT}(-${b})-${c}^{2}=[[${a * b - c * c}]]`, `Minus mal minus gibt ${a * b}, davon ${c}² = ${c * c} weg: ${f(a * b - c * c)}.`); },
      ({ int }) => { const a = int(2, 5), b = int(2, 6), c = int(2, 9); return F(CALC, `-${a}${DOT}(-${b})-${c}${DOT}${a}=[[${a * b - c * a}]]`, `−${a}·(−${b}) = ${a * b} und ${c}·${a} = ${c * a}. Dann ${a * b} − ${c * a} = ${f(a * b - c * a)}.`); },
    ]] },

  { id: 'br-kuerzen', group: 'zahlen', title: 'Brüche kürzen und erweitern', rule: 'Oben und unten durch dieselbe Zahl teilen: 6/8 = 3/4', tip: 'Aus einer Summe darf man nur kürzen, wenn jeder Summand die Zahl enthält.', ex: '12/16 = 3/4', sec: 8, types: ['ableitungen', 'elastizitaet', 'integral_unbestimmt'], levels: [
    [
      ({ int }) => { const [a, b] = till(() => [int(1, 7), int(2, 9)], (x, y) => x < y && co(x, y)), k = int(2, 6); return F(CUT, `\\frac{${a * k}}{${b * k}}=${RB(a, b)}`, `Oben und unten durch ${k}: ${a * k} : ${k} = ${a} und ${b * k} : ${k} = ${b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 7), int(2, 9)], (x, y) => x < y && co(x, y)), k = int(2, 6); return F('Erweitere den Bruch', `\\frac{${a}}{${b}}=\\frac{[[${a * k}]]}{${b * k}}`, `Unten mal ${k}, also oben auch: ${a}·${k} = ${a * k}.`); },
    ], [
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(2, 9)], (x, y) => x !== y && co(x, y)), k = int(2, 7); return F(GAP, `\\frac{${a * k}}{[[${b * k}]]}=\\frac{${a}}{${b}}`, `Von ${a} auf ${a * k} ist mal ${k}, also ${b}·${k} = ${b * k}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 9), int(2, 9)], (x, y) => x < y && co(x, y)), k = int(2, 6) * 10; return F(CUT, `\\frac{${a * k}}{${b * k}}=${RB(a, b)}`, `Erst durch 10, dann durch ${k / 10}: ${a}/${b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(2, 9)], (x, y) => x !== y && co(x, y)), k = int(2, 5); return F(CUT, `\\frac{${a * k}x}{${b * k}x}=${RB(a, b)}`, `x kürzt sich weg, dann durch ${k}: ${a}/${b}.`); },
    ], [
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(2, 9)], (x, y) => x !== y && co(x, y)), k = int(2, 5); return F(CUT, `\\frac{${a * k}x^{2}}{${b * k}x}=\\frac{[[${a}]]x}{[[${b}]]}`, `Ein x kürzt sich, die Zahlen durch ${k}: ${a}x/${b}.`); },
      ({ int, pick }) => { const k = pick([2, 5, 10, 20]), a = int(2, 9), b = int(2, 9); return F('Teile jeden Summanden', `\\frac{${a * k}x-${b * k}}{${k}}=[[${a}]]x-[[${b}]]`, `Beide Teile durch ${k}: ${a * k} : ${k} = ${a} und ${b * k} : ${k} = ${b}.`); },
      ({ int }) => { const k = int(2, 9), b = int(2, 9); return C('Kürze richtig', `\\frac{${k}x+${k * b}}{${k}}=?`, `x+${b}`, [`x+${k * b}`, `${k}x+${b}`, `${b + 1}x`], `Jeder Summand wird durch ${k} geteilt: x und ${k * b} : ${k} = ${b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(2, 9)], (x, y) => x !== y && co(x, y)), k = int(2, 5), m = int(2, 4); return F(CUT, `\\frac{${a * k}x^{${m}}}{${b * k}x^{${m}}}=${RB(a, b)}`, `Gleiche Potenz von x kürzt sich ganz, dann durch ${k}: ${a}/${b}.`); },
    ]] },

  { id: 'br-plus', group: 'zahlen', title: 'Brüche plus und minus', rule: 'Erst gleicher Nenner, dann nur oben rechnen', tip: 'Die Nenner werden nie addiert.', ex: '1/2 + 1/3 = 3/6 + 2/6 = 5/6', sec: 12, types: ['ableitungen', 'integral_unbestimmt', 'lagrange'], levels: [
    [
      ({ int }) => { const [a, b, c] = till(() => [int(1, 6), int(3, 9), int(1, 6)], (x, y, z) => x + z < y); return F(FULL, `\\frac{${a}}{${b}}+\\frac{${c}}{${b}}=${RB(a + c, b)}`, `Gleicher Nenner, oben ${a} + ${c} = ${a + c}: ${a + c}/${b}${co(a + c, b) ? '' : ' = ' + frac(a + c, b)}.`); },
      ({ int }) => { const [a, b, k, c] = till(() => [int(1, 4), int(2, 5), int(2, 3), int(1, 5)], (x, y, m, z) => x < y && co(x, y) && x * m + z < y * m && co(z, y * m)); return F(FULL, `\\frac{${a}}{${b}}+\\frac{${c}}{${b * k}}=${RB(a * k + c, b * k)}`, `Nenner ${b * k}: ${a * k}/${b * k} + ${c}/${b * k} = ${frac(a * k + c, b * k)}.`); },
      ({ int }) => { const [a, b, k, c] = till(() => [int(1, 4), int(2, 5), int(2, 3), int(1, 5)], (x, y, m, z) => x < y && co(x, y) && x * m > z && co(z, y * m)); return F(FULL, `\\frac{${a}}{${b}}-\\frac{${c}}{${b * k}}=${RB(a * k - c, b * k)}`, `Nenner ${b * k}: ${a * k}/${b * k} − ${c}/${b * k} = ${frac(a * k - c, b * k)}.`); },
    ], [
      ({ int, pick }) => { const [[b, d], a, c] = till(() => [pick([[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [4, 6]]), int(1, 4), int(1, 4)], ([y, z], x, w) => x < y && w < z && co(x, y) && co(w, z)), h = b * d / gcd(b, d), n = a * h / b + c * h / d; return F(FULL, `\\frac{${a}}{${b}}+\\frac{${c}}{${d}}=${RB(n, h)}`, `Nenner ${h}: ${a * h / b}/${h} + ${c * h / d}/${h} = ${frac(n, h)}.`); },
      ({ int, pick }) => { const [[b, d], a, c] = till(() => [pick([[3, 2], [4, 3], [5, 2], [5, 3], [5, 4], [6, 4]]), int(1, 5), int(1, 3)], ([y, z], x, w) => x < y && w < z && co(x, y) && co(w, z) && x / y > w / z), h = b * d / gcd(b, d), n = a * h / b - c * h / d; return F(FULL, `\\frac{${a}}{${b}}-\\frac{${c}}{${d}}=${RB(n, h)}`, `Nenner ${h}: ${a * h / b}/${h} − ${c * h / d}/${h} = ${frac(n, h)}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 8), int(2, 9)], (x, y) => x < y && co(x, y)); return F(CALC, `\\frac{${a}}{${b}}-1=[[${Q(a - b, b)}]]`, `1 = ${b}/${b}, also oben ${a} − ${b} = −${b - a}: ${frac(a - b, b)}.`); },
      ({ int }) => { const [a, b, c, d] = till(() => [int(1, 3), int(2, 5), int(1, 3), int(2, 5)], (x, y, z, w) => y !== w && x < y && z < w && co(x, y) && co(z, w)); return C(CALC, `\\frac{${a}}{${b}}+\\frac{${c}}{${d}}=?`, R(a * d + c * b, b * d), [R(a + c, b + d), R(a + c, b * d), R(a * c, b * d)], `Nenner ${b * d}: ${a * d}/${b * d} + ${c * b}/${b * d} = ${frac(a * d + c * b, b * d)}.`); },
    ], [
      ({ int }) => { const [a, b] = till(() => [int(1, 7), int(2, 7)], (x, y) => co(x, y)); return F('Exponent beim Ableiten: minus 1', `\\frac{${a}}{${b}}-1=[[${Q(a - b, b)}]]`, `1 = ${b}/${b}: ${a}/${b} − ${b}/${b} = ${frac(a - b, b)}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 7), int(2, 7)], (x, y) => co(x, y)), s = int(0, 1); return F(s ? 'Exponent beim Aufleiten: plus 1' : 'Exponent beim Ableiten: minus 1', `-\\frac{${a}}{${b}}${s ? '+' : '-'}1=[[${Q(s ? b - a : -a - b, b)}]]`, `1 = ${b}/${b}: oben −${a} ${s ? '+' : '−'} ${b} = ${f(s ? b - a : -a - b)}, also ${frac(s ? b - a : -a - b, b)}.`); },
      ({ pick }) => { const [b, d] = pick([[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [4, 6], [2, 7], [3, 7], [2, 9], [6, 9]]), h = b * d / gcd(b, d), n = h / b + h / d; return F(FULL, `\\frac{x}{${b}}+\\frac{x}{${d}}=\\frac{[[${n}]]x}{[[${h}]]}`, `Nenner ${h}: ${h / b}x/${h} + ${h / d}x/${h} = ${n}x/${h}.`); },
      ({ int }) => { const a = int(2, 20), b = int(2, 9); return F('Auf einen Bruch bringen', `\\frac{${a}}{x}+${b}=\\frac{${a}+[[${b}]]x}{x}`, `${b} = ${b}x/x, damit der Nenner gleich ist.`); },
      ({ int }) => { const a = int(2, 20), b = int(2, 20); return F(CALC, `\\frac{${a}}{x}+\\frac{${b}}{x}=\\frac{[[${a + b}]]}{x}`, `Der Nenner x bleibt, oben ${a} + ${b} = ${a + b}.`); },
    ]] },

  { id: 'br-mal', group: 'zahlen', title: 'Brüche mal und geteilt', rule: 'Mal: oben mal oben, unten mal unten. Geteilt: mal Kehrwert', tip: 'Beim Teilen dreht man den zweiten Bruch um, nicht den ersten.', ex: '2/3 : 4/5 = 2/3·5/4 = 5/6', sec: 12, types: ['elastizitaet', 'integral_unbestimmt', 'lagrange', 'lgs_inverse'], levels: [
    [
      ({ int }) => { const [a, b, c, d] = till(() => [int(1, 5), int(2, 6), int(1, 5), int(2, 6)], (x, y, z, w) => x < y && z < w && co(x, y) && co(z, w)); return F(FULL, `\\frac{${a}}{${b}}${DOT}\\frac{${c}}{${d}}=${RB(a * c, b * d)}`, `Oben ${a}·${c} = ${a * c}, unten ${b}·${d} = ${b * d}: ${a * c}/${b * d}${co(a * c, b * d) ? '' : ' = ' + frac(a * c, b * d)}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 5), int(2, 6)], (x, y) => x < y && co(x, y)), k = int(2, 8); return F(CALC, `${b * k}${DOT}\\frac{${a}}{${b}}=[[${a * k}]]`, `${b * k} : ${b} = ${k}, dann ${k}·${a} = ${a * k}.`); },
    ], [
      ({ int }) => { const [a, b, c, d] = till(() => [int(1, 5), int(2, 6), int(1, 5), int(2, 6)], (x, y, z, w) => x < y && z < w && co(x, y) && co(z, w) && (x * w) % (y * z)); return F(FULL, `\\frac{${a}}{${b}}:\\frac{${c}}{${d}}=${RB(a * d, b * c)}`, `Mal Kehrwert: ${a}/${b}·${d}/${c} = ${a * d}/${b * c}${co(a * d, b * c) ? '' : ' = ' + frac(a * d, b * c)}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 5), int(2, 6)], (x, y) => x !== y && co(x, y)), k = int(2, 7); return F(CALC, `\\frac{${a * k}}{\\frac{${a}}{${b}}}=[[${b * k}]]`, `Geteilt durch ${a}/${b} ist mal ${b}/${a}: ${a * k}·${b}/${a} = ${b * k}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 5), int(2, 6)], (x, y) => x < y && co(x, y)), k = int(2, 8); return F(GAP, `[[${b * k}]]${DOT}\\frac{${a}}{${b}}=${a * k}`, `Rückwärts: ${a * k} : ${a} = ${k}, dann ${k}·${b} = ${b * k}.`); },
      ({ int }) => { const [a, b, n] = till(() => [int(1, 7), int(2, 7), int(2, 6)], (x, y) => x < y && co(x, y)); return F(FULL, `\\frac{${a}}{${b}}:${n}=${RB(a, b * n)}`, `Teilen durch ${n} heißt: unten mal ${n}. ${a}/${b * n}${co(a, b * n) ? '' : ' = ' + frac(a, b * n)}.`); },
      ({ int }) => { const [a, b, c, d] = till(() => [int(1, 5), int(2, 7), int(1, 5), int(2, 7)], (x, y, z, w) => x < y && z < w && co(x, y) && co(z, w) && x * w !== y * z); return C(CALC, `\\frac{${a}}{${b}}:\\frac{${c}}{${d}}=?`, R(a * d, b * c), [R(a * c, b * d), R(b * c, a * d)], `Der zweite Bruch wird umgedreht: ${a}/${b}·${d}/${c} = ${frac(a * d, b * c)}.`); },
    ], [
      ({ int }) => { const [a, b, c] = till(() => [int(2, 9), int(2, 9), int(2, 9)], (x, y, z) => co(x, y) && (x * z) % y); return F(FULL, `\\frac{${a}x}{${b}}${DOT}\\frac{${c}}{x}=${RB(a * c, b)}`, `x kürzt sich: ${a}·${c}/${b} = ${frac(a * c, b)}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 5), int(2, 6)], (x, y) => x < y && co(x, y)), k = int(2, 9); return F('Löse nach x auf', [`\\frac{${a}}{${b}}x=${a * k}`, `x=[[${b * k}]]`], `Mal Kehrwert ${b}/${a}: ${a * k}·${b}/${a} = ${b * k}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 5), int(2, 6)], (x, y) => x < y && co(x, y)), k = int(2, 7); return F(CALC, `${a * k}x:\\frac{${a}}{${b}}=[[${b * k}]]x`, `Mal ${b}/${a}: ${a * k}·${b}/${a} = ${b * k}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(2, 9)], (x, y) => co(x, y) && x !== y), k = int(2, 5); return F(CUT, `\\frac{${a * k}}{${b}x}${DOT}x=${RB(a * k, b)}`, `x oben und unten kürzt sich: ${frac(a * k, b)}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(2, 9)], (x, y) => x !== y); return C('Vereinfache', `\\frac{${a * b}}{\\frac{${b}}{x}}=?`, `${a}x`, [`\\frac{${a}}{x}`, `\\frac{x}{${a}}`, `${a * b * b}x`], `Geteilt durch ${b}/x ist mal x/${b}: ${a * b}x/${b} = ${a}x.`); },
    ]] },

  { id: 'dezimal', group: 'zahlen', title: 'Bruch, Dezimalzahl, Prozent', rule: '0,2 = 1/5 = 20 %, darum ist durch 0,2 dasselbe wie mal 5', tip: 'Durch eine Zahl kleiner als 1 geteilt wird das Ergebnis größer.', ex: '12/0,2 = 12·5 = 60', sec: 8, types: ['marktgleichgewicht_erloes', 'elastizitaet', 'input_output', 'oek_begriffe_mc'], levels: [
    [
      ({ int, pick }) => { const [b, a] = till(() => [pick([2, 4, 5, 10, 20, 25, 50]), int(1, 24)], (y, x) => x < y && co(x, y)); return F('Wie viel Prozent?', `\\frac{${a}}{${b}}=[[${100 * a / b}]]\\,\\%`, `1/${b} sind ${100 / b} %, mal ${a} gibt ${100 * a / b} %.`); },
      ({ int }) => { const a = int(1, 99); return F('Wie viel Prozent?', `${N(a / 100)}=[[${a}]]\\,\\%`, `Mal 100, also das Komma zwei Stellen nach rechts: ${a} %.`); },
      ({ int, pick }) => { const [b, a] = till(() => [pick([4, 5, 10, 20]), int(1, 19)], (y, x) => x < y && co(x, y)); return F('Schreib als Bruch', `${N(a / b)}=\\frac{[[${a}]]}{${b}}`, `1/${b} = ${f(1 / b)}, und ${a}·${f(1 / b)} = ${f(a / b)}.`); },
    ], [
      ({ int, pick }) => { const [d, k] = pick(DEC), n = int(2, 30); return F(CALC, `\\frac{${n}}{${N(d)}}=[[${n * k}]]`, `${f(d)} = 1/${k}, also mal ${k}: ${n}·${k} = ${n * k}.`); },
      ({ int }) => { const a = int(2, 9), n = int(2, 9) * 10; return F(CALC, `${N(a / 10)}${DOT}${n}=[[${a * n / 10}]]`, `${a}·${n} = ${a * n}, dann eine Stelle zurück: ${a * n / 10}.`); },
      ({ int, pick }) => { const p = pick([5, 10, 15, 20, 25, 30, 40, 75]), n = int(1, 9) * 100; return F(CALC, `${p}\\,\\%${DOT}${n}=[[${p * n / 100}]]`, `1 % von ${n} sind ${n / 100}, mal ${p} gibt ${p * n / 100}.`); },
      ({ int, pick }) => { const [d, k] = pick(DEC), n = int(2, 12); return C(CALC, `${n}:${N(d)}=?`, `${n * k}`, [N(n * d), N(n * k * 10), N(n / 10)], `${f(d)} passt ${k} mal in die 1, also ${n}·${k} = ${n * k}.`); },
    ], [
      ({ int, pick }) => { const [d, k] = pick(DEC), a = int(2, 20) * 10; return F('Teile jeden Summanden', `p=\\frac{${a}-x}{${N(d)}}=[[${a * k}]]-[[${k}]]x`, `Durch ${f(d)} ist mal ${k}: ${a}·${k} = ${a * k} und ${k}·x.`); },
      ({ int, pick }) => { const d = pick([0.1, 0.2, 0.5, 0.05, 0.25]), x = int(2, 20) * 10; return F('Löse nach x auf', [`${N(d)}x=${N(d * x)}`, `x=[[${x}]]`], `Durch ${f(d)} ist mal ${1 / d}: ${f(d * x)}·${1 / d} = ${x}.`); },
      ({ int, pick }) => { const d = pick([0.1, 0.2, 0.5, 0.05]), x = int(2, 20) * 20; return F('Bei welchem x ist Schluss?', [`${N(d * x)}-${N(d)}x=0`, `x=[[${x}]]`], `${f(d)}x = ${f(d * x)}, durch ${f(d)} ist mal ${1 / d}: ${x}.`); },
      ({ int, pick }) => { const d = pick([0.05, 0.1, 0.25, 0.5]), k = 1 / (2 * d), b = int(2, 12); return F(CALC, `\\frac{${b}}{2${DOT}${N(d)}}=[[${b * k}]]`, d === 0.5 ? `2·0,5 = 1, also bleibt ${b}.` : `2·${f(d)} = ${f(2 * d)}, und durch ${f(2 * d)} ist mal ${k}: ${b * k}.`); },
    ]] },

  /* ==================== Klammern und Terme ==================== */
  { id: 'zusammen', group: 'terme', title: 'Terme zusammenfassen', rule: 'Nur gleiche Sorten: x zu x, x² zu x²', tip: 'x + x ist 2x, nicht x². Und x² + x bleibt stehen.', ex: '3x² + 5x − x² = 2x² + 5x', sec: 8, types: ['gewinnzone', 'produktions_gewinnmax', 'marktgleichgewicht_erloes'], levels: [
    [
      ({ int, pick }) => { const a = int(2, 12), b = int(2, 12), v = pick(['x', 'p', 'y']); return F(SUM, `${a}${v}+${b}${v}=[[${a + b}]]${v}`, `${a} + ${b} = ${a + b}, das ${v} bleibt.`); },
      ({ int, pick }) => { const [a, b] = till(() => [int(2, 12), int(2, 15)], (x, y) => Math.abs(x - y) > 1), v = pick(['x', 'p', 'y']); return F(SUM, `${a}${v}-${b}${v}=[[${a - b}]]${v}`, `${a} − ${b} = ${f(a - b)}, das ${v} bleibt.`); },
      ({ int }) => { const [a, b] = till(() => [int(5, 14), int(2, 9)], (x, y) => x - y > 1), c = int(2, 15); return F(SUM, `${a}x+${c}-${b}x=[[${a - b}]]x+${c}`, `Nur die x: ${a} − ${b} = ${a - b}. Die ${c} hat kein x.`); },
      ({ int }) => { const a = int(2, 15); return F(SUM, `x+${a}x=[[${a + 1}]]x`, `x ist einmal x: 1 + ${a} = ${a + 1}.`); },
    ], [
      ({ int }) => { const [a, c] = till(() => [int(4, 9), int(1, 7)], (x, y) => x - y > 1), b = int(2, 9), d = int(2, 9); return F(SUM, `${a}x^{2}+${b}x-${c1(c)}x^{2}+${d}x=[[${a - c}]]x^{2}+[[${b + d}]]x`, `x²: ${a} − ${c} = ${a - c}. x: ${b} + ${d} = ${b + d}.`); },
      ({ int }) => { const [b, d] = till(() => [int(4, 15), int(2, 9)], (x, y) => x > y), a = int(2, 9), c = int(2, 9); return F(SUM, `${a}x-${b}+${c}x+${d}=[[${d - b}]]+${a + c}x`, `Zahlen ohne x: −${b} + ${d} = −${b - d}.`); },
      ({ int }) => { const [a, c] = till(() => [int(4, 12), int(2, 9)], (x, y) => x - y > 1), b = int(2, 9); return F(SUM, `${a}xy+${b}x-${c}xy=[[${a - c}]]xy+${b}x`, `Nur xy zu xy: ${a} − ${c} = ${a - c}. ${b}x ist eine andere Sorte.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(2, 9)], (x, y) => x * y !== x + y), n = int(2, 3), s = a + b; return C(SUM, `${a}x^{${n}}+${b}x^{${n}}=?`, `${s}x^{${n}}`, [`${s}x^{${2 * n}}`, `${a * b}x^{${n}}`, `${a * b}x^{${2 * n}}`], `Beim Plusrechnen bleibt der Exponent: ${a} + ${b} = ${s}, also ${T(`${s}x^{${n}}`)}.`); },
    ], [
      ({ int }) => { const A = int(5, 15) * 10, d = int(1, 4) * 10, b = int(1, 5), Fk = int(2, 30) * 10; return F(SUM, `G(x)=${A}x-${c1(b)}x^{2}-${d}x-${Fk}=[[${A - d}]]x-${c1(b)}x^{2}-${Fk}`, `Nur die x: ${A} − ${d} = ${A - d}. x² und ${Fk} bleiben.`); },
      ({ int, pick }) => { const [a, c] = till(() => [pick([0.5, 1.5, 2, 3]), pick([0.5, 1.5, 2.5, 4])], (x, y) => x + y > 1), A = int(4, 12) * 10, d = int(1, 3) * 10; return F(SUM, `${A}x-${N(a)}x^{2}-${d}x-${N(c)}x^{2}=[[${A - d}]]x-[[${a + c}]]x^{2}`, `x: ${A} − ${d} = ${A - d}. x²: ${f(a)} + ${f(c)} = ${f(a + c)}, beide mit Minus.`); },
      ({ int, pick }) => { const [a, b] = till(() => [int(2, 12), int(2, 15)], (x, y) => Math.abs(x - y) > 1), e = pick(['e^{-x}', 'e^{2x}', '\\sqrt{x}', '\\lambda ']); return F(SUM, `${a}${e}-${b}${e}=[[${a - b}]]${e}`, `${T(e)} zählt wie eine Sorte: ${a} − ${b} = ${f(a - b)}.`); },
      ({ int }) => { const A = int(5, 12) * 10, d = int(1, 4) * 10, B = int(3, 9) * 10, k = int(2, 9); return F(SUM, `${A}x+${B}y-${d}x-${k}y=[[${A - d}]]x+[[${B - k}]]y`, `x: ${A} − ${d} = ${A - d}. y: ${B} − ${k} = ${B - k}.`); },
    ]] },

  { id: 'ausmul', group: 'terme', title: 'Klammern ausmultiplizieren', rule: 'a·(b + c) = a·b + a·c', tip: 'Der Faktor geht an jeden Summanden, auch an den letzten.', ex: '3·(x + 4) = 3x + 12', sec: 9, types: ['gewinnzone', 'marktgleichgewicht_erloes', 'gewinnmax_multivar', 'lagrange'], levels: [
    [
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F('Multipliziere aus', `${a}(x+${b})=${a}x+[[${a * b}]]`, `Auch die zweite Zahl: ${a}·${b} = ${a * b}.`); },
      ({ int }) => { const a = int(2, 6), b = int(2, 6), c = int(2, 9); return F('Multipliziere aus', `${a}(${b}x-${c})=[[${a * b}]]x-[[${a * c}]]`, `${a}·${b} = ${a * b} und ${a}·${c} = ${a * c}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F('Multipliziere aus', `x(${a}x+${b})=${a}x^{[[2]]}+[[${b}]]x`, `x·${a}x = ${a}x² und x·${b} = ${b}x.`); },
    ], [
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F('Multipliziere aus', `-${a}(x-${b})=[[${a * b}]]-${a}x`, `Minus mal minus ist plus: −${a}·(−${b}) = ${a * b}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F('Multipliziere aus', `(x+${a})(x+${b})=x^{2}+[[${a + b}]]x+[[${a * b}]]`, `x: ${a} + ${b} = ${a + b}. Zahl: ${a}·${b} = ${a * b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 7), int(4, 12)], (x, y) => y - x > 1); return F('Multipliziere aus', `(x-${a})(x+${b})=x^{2}+[[${b - a}]]x-[[${a * b}]]`, `x: ${b} − ${a} = ${b - a}. Zahl: −${a}·${b} = −${a * b}.`); },
      ({ int }) => { const a = int(2, 6), b = int(2, 6), c = int(2, 9); return F('Multipliziere aus', `${a}x(${b}x-${c})=[[${a * b}]]x^{2}-[[${a * c}]]x`, `${a}x·${b}x = ${a * b}x² und ${a}x·${c} = ${a * c}x.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return C('Multipliziere aus', `-${a}(x-${b})=?`, `-${a}x+${a * b}`, [`-${a}x-${a * b}`, `-${a}x-${b}`, `-${a}x+${b}`], `−${a}·x = −${a}x und −${a}·(−${b}) = +${a * b}.`); },
    ], [
      ({ int }) => { const A = int(3, 20) * 10, b = int(2, 9); return F('Erlös: Preis mal Menge', `E(x)=(${A}-${b}x)${DOT}x=[[${A}]]x-[[${b}]]x^{[[2]]}`, `${A}·x = ${A}x und ${b}x·x = ${b}x².`); },
      ({ int }) => { const [a, b] = till(() => [int(3, 9) * 10, int(1, 4) * 10], (x, y) => x > y); return F('Multipliziere aus', `(${a}-x)(x-${b})=-x^{2}+[[${a + b}]]x-[[${a * b}]]`, `x: ${a} + ${b} = ${a + b}. Zahl: ${a}·${b} = ${a * b}.`); },
      ({ int }) => { const a = int(2, 6), B = int(2, 12) * 10; return F('Multipliziere aus', `\\lambda (x+${a}y-${B})=\\lambda x+[[${a}]]\\lambda y-[[${B}]]\\lambda `, `λ geht an jeden der drei Summanden.`); },
      ({ int }) => { const A = int(4, 12) * 10, b = int(1, 4), c = int(2, 5); return F('Multipliziere aus', `x(${A}-${c1(b)}x-${c}y)=${A}x-${c1(b)}x^{2}-[[${c}]]x${DOT}y`, `x·${c}y = ${c}xy, das Minus bleibt.`); },
      ({ int, pick }) => { const [b, k] = till(() => [pick([0.1, 0.2, 0.5, 0.25]), pick([10, 20, 100])], (x, y) => x * y !== 1), a = int(2, 9); return F('Multipliziere aus', `${k}(${a}-${N(b)}x)=[[${k * a}]]-[[${k * b}]]x`, `${k}·${a} = ${k * a} und ${k}·${f(b)} = ${f(k * b)}.`); },
    ]] },

  { id: 'minus-klammer', group: 'terme', title: 'Minus vor der Klammer', rule: '−(a − b + c) = −a + b − c', tip: 'Das Minus dreht jedes Vorzeichen in der Klammer um, nicht nur das erste.', ex: '10 − (x − 3) = 10 − x + 3 = 13 − x', sec: 9, types: ['gewinnzone', 'produktions_gewinnmax', 'gewinnmax_multivar', 'grenzfunktion'], levels: [
    [
      ({ int }) => { const a = int(2, 15), b = int(2, 12); return F(SUM, `${a}-(x-${b})=[[${a + b}]]-x`, `Aus −${b} wird +${b}: ${a} + ${b} = ${a + b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 15), int(2, 12)], (x, y) => x !== y); return F(SUM, `${a}-(x+${b})=[[${a - b}]]-x`, `Aus +${b} wird −${b}: ${a} − ${b} = ${f(a - b)}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 12), s = int(0, 1); return F('Löse die Klammer auf', `-(${a}x${s ? '-' : '+'}${b})=[[${s ? b : -b}]]-${a}x`, `Beide Vorzeichen drehen: aus ${s ? '−' : '+'}${b} wird ${s ? '+' : '−'}${b}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 12); return C('Löse die Klammer auf', `-(${a}x-${b})=?`, `-${a}x+${b}`, [`-${a}x-${b}`, `${a}x-${b}`, `${a}x+${b}`], `Aus ${a}x wird −${a}x, aus −${b} wird +${b}.`); },
    ], [
      ({ int }) => { const [a, b] = till(() => [int(4, 12), int(2, 9)], (x, y) => x - y > 1), c = int(2, 15), s = int(0, 1); return F(SUM, `${a}x-(${b}x${s ? '-' : '+'}${c})=[[${s ? c : -c}]]+${a - b}x`, `Vor der ${c} steht ${s ? 'ein Minus, daraus wird Plus' : 'ein Plus, daraus wird Minus'}: ${s ? '' : '−'}${c}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 12), c = int(2, 9); return F(SUM, `${a}x-(${b}-${c}x)=[[${a + c}]]x-${b}`, `Aus −${c}x wird +${c}x: ${a} + ${c} = ${a + c}.`); },
      ({ int }) => { const [a, b] = till(() => [int(5, 20), int(2, 15)], (x, y) => x !== y), c = int(2, 9); return F(SUM, `${a}-(${b}-${c}x)=[[${a - b}]]+${c}x`, `${a} − ${b} = ${f(a - b)}, und aus −${c}x wird +${c}x.`); },
      ({ int }) => { const [a, b] = till(() => [int(4, 12), int(2, 9)], (x, y) => x - y > 1), c = int(2, 15); return C(SUM, `${a}x-(${b}x-${c})=?`, `${a - b}x+${c}`, [`${a - b}x-${c}`, `${a + b}x-${c}`, `${a + b}x+${c}`], `${a}x − ${b}x + ${c}: Das Minus trifft beide Teile.`); },
    ], [
      ({ int }) => { const A = int(5, 15) * 10, b = int(1, 5), d = int(1, 4) * 10, Fk = int(2, 40) * 10; return F('Gewinn = Erlös − Kosten', `(${A}x-${c1(b)}x^{2})-(${d}x+${Fk})=[[${A - d}]]x-${c1(b)}x^{2}-${Fk}`, `Aus +${d}x wird −${d}x: ${A} − ${d} = ${A - d}.`); },
      ({ int }) => { const A = int(5, 15) * 10, b = int(1, 5), d = int(1, 4) * 10, Fk = int(2, 40) * 10; return F('Gewinn = Erlös − Kosten', `(${A}x-${c1(b)}x^{2})-(${d}x+${Fk})=[[${-Fk}]]+${A - d}x-${c1(b)}x^{2}`, `Das Minus trifft auch die Fixkosten: aus +${Fk} wird −${Fk}.`); },
      ({ int }) => { const A = int(4, 12) * 10, b = int(1, 4), c = int(1, 4), d = int(1, 4) * 10, Fk = int(1, 20) * 10; return F('Gewinn = Erlös − Kosten', `(${A}x-${c1(b)}x^{2})-(${c1(c)}x^{2}-${d}x+${Fk})=[[${-b - c}]]x^{2}+[[${A + d}]]x-${Fk}`, `x²: −${b} − ${c} = −${b + c}. x: ${A} + ${d} = ${A + d}, denn −(−${d}x) wird Plus.`); },
      ({ int }) => { const A = int(4, 12) * 10, d = int(1, 3) * 10, Fk = int(5, 40) * 10; return C('Gewinn = Erlös − Kosten', `${A}x-(${d}x+${Fk})=?`, `${A - d}x-${Fk}`, [`${A - d}x+${Fk}`, `${A + d}x-${Fk}`, `${A + d}x+${Fk}`], `${A}x − ${d}x − ${Fk}: Beide Teile der Kosten werden abgezogen.`); },
      ({ int, pick }) => { const a = pick([0.5, 1.5, 2, 3]), b = int(2, 9) * 10, c = int(5, 30) * 10; return F('Löse die Klammer auf', `-(${N(a)}x^{2}-${b}x+${c})=[[${b}]]x-${N(a)}x^{2}-${c}`, `Aus −${b}x wird +${b}x, die anderen beiden werden Minus.`); },
    ]] },

  { id: 'binom', group: 'terme', title: 'Binomische Formeln', rule: '(a + b)² = a² + 2ab + b² und (a + b)·(a − b) = a² − b²', tip: 'Der mittlere Teil 2ab wird gern vergessen.', ex: '(x − 3)² = x² − 6x + 9', sec: 10, types: ['kurvendiskussion_lücken', 'ableitungen', 'kurvendiskussion'], levels: [
    [
      ({ int }) => { const a = int(2, 12); return F('Löse die Klammer auf', `(x+${a})^{2}=x^{2}+[[${2 * a}]]x+[[${a * a}]]`, `Mitte 2·${a} = ${2 * a}, hinten ${a}² = ${a * a}.`); },
      ({ int }) => { const a = int(2, 12); return F('Löse die Klammer auf', `(x-${a})^{2}=x^{2}-[[${2 * a}]]x+[[${a * a}]]`, `Mitte 2·${a} = ${2 * a}, hinten ${a}² = ${a * a} mit Plus.`); },
      ({ int }) => { const a = int(2, 12); return F('Löse die Klammern auf', `(x+${a})(x-${a})=x^{2}-[[${a * a}]]`, `+${a}x und −${a}x heben sich auf, es bleibt ${a}² = ${a * a}.`); },
    ], [
      ({ int }) => { const a = int(2, 5), b = int(2, 7); return F('Löse die Klammer auf', `(${a}x+${b})^{2}=[[${a * a}]]x^{2}+[[${2 * a * b}]]x+${b * b}`, `Vorn ${a}² = ${a * a}, Mitte 2·${a}·${b} = ${2 * a * b}.`); },
      ({ int }) => { const a = int(2, 5), b = int(2, 7); return F('Löse die Klammer auf', `(${a}x-${b})^{2}=${a * a}x^{2}-[[${2 * a * b}]]x+[[${b * b}]]`, `Mitte 2·${a}·${b} = ${2 * a * b}, hinten ${b}² = ${b * b}.`); },
      ({ int }) => { const a = int(2, 12); return F('Schreib als Klammer', `x^{2}-${2 * a}x+${a * a}=(x-[[${a}]])^{2}`, `Die Hälfte von ${2 * a} ist ${a}, und ${a}² = ${a * a}.`); },
      ({ int }) => { const a = int(2, 12); return F('Schreib als Produkt', `x^{2}-${a * a}=(x-${a})(x+[[${a}]])`, `${a * a} = ${a}², also (x − ${a})·(x + ${a}).`); },
      ({ int }) => { const a = int(2, 12), s = int(0, 1), o = s ? '+' : '-'; return C('Löse die Klammer auf', `(x${o}${a})^{2}=?`, `x^{2}${o}${2 * a}x+${a * a}`, [`x^{2}${o}${a * a}`, `x^{2}${s ? '-' : '+'}${a * a}`, `x^{2}${o}${a}x+${a * a}`], `(x ${s ? '+' : '−'} ${a})·(x ${s ? '+' : '−'} ${a}) hat in der Mitte 2·${a}x = ${2 * a}x.`); },
    ], [
      ({ int }) => { const a = int(2, 12), s = int(0, 1), k = int(1, 4); return F('Kürze die Klammer', `\\frac{${c1(k)}x^{2}-${k * a * a}}{x${s ? '-' : '+'}${a}}=${k > 1 ? `${k}(x` : 'x'}${s ? '+' : '-'}[[${a}]]${k > 1 ? ')' : ''}`, `${k > 1 ? `Erst ${k} ausklammern. ` : ''}x² − ${a * a} = (x − ${a})·(x + ${a}), eine Klammer kürzt sich.`); },
      ({ int }) => { const a = int(2, 12); return F(GAP, `x^{2}-[[${2 * a}]]x+${a * a}=(x-${a})^{2}`, `Mitte: 2·${a} = ${2 * a}.`); },
      ({ int }) => { const a = int(2, 12); return F('Erst Klammer, dann Minus', `-(x-${a})^{2}=[[${2 * a}]]x-x^{2}-[[${a * a}]]`, `(x − ${a})² = x² − ${2 * a}x + ${a * a}, dann alle Vorzeichen drehen.`); },
      ({ int }) => { const a = int(2, 5) * 10, b = int(1, 9); return F('Löse die Klammer auf', `(${a}-${c1(b)}x)^{2}=${a * a}-[[${2 * a * b}]]x+${c1(b * b)}x^{2}`, `Mitte: 2·${a}·${b} = ${2 * a * b}.`); },
    ]] },

  { id: 'ausklammern', group: 'terme', title: 'Ausklammern', rule: 'a·b + a·c = a·(b + c)', tip: 'Probe: Klammer wieder ausmultiplizieren.', ex: '6x² + 9x = 3x·(2x + 3)', sec: 9, types: ['gewinnzone', 'extrema_1var', 'kurvendiskussion', 'kosten_gleichungen'], levels: [
    [
      ({ int }) => { const [a, b] = till(() => [int(2, 7), int(2, 9)], (x, y) => co(x, y)), k = int(2, 7); return F('Klammere aus', `${k * a}x+${k * b}=${k}([[${a}]]x+[[${b}]])`, `${k * a} : ${k} = ${a} und ${k * b} : ${k} = ${b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 7), int(2, 9)], (x, y) => co(x, y)), k = int(2, 7); return F('Welcher Faktor steht davor?', `${k * a}x-${k * b}=[[${k}]](${a}x-${b})`, `${k * a} : ${a} = ${k} und ${k * b} : ${b} = ${k}.`); },
      ({ int }) => { const a = int(2, 15), s = int(0, 1); return F('Klammere aus', `x^{2}${s ? '+' : '-'}${a}x=x(x${s ? '+' : '-'}[[${a}]])`, `Jeder Summand gibt ein x ab: ${a}x = x·${a}.`); },
    ], [
      ({ int }) => { const [a, b] = till(() => [int(2, 7), int(2, 9)], (x, y) => co(x, y)), k = int(2, 6); return F('Klammere aus', `${k * a}x^{2}+${k * b}x=${k}x([[${a}]]x+[[${b}]])`, `${k}x·${a}x = ${k * a}x² und ${k}x·${b} = ${k * b}x.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 7), int(2, 9)], (x, y) => co(x, y)), k = int(2, 6); return F('Welcher Faktor steht davor?', `${k * a}x^{2}-${k * b}x=[[${k}]]x(${a}x-${b})`, `${k}x·${a}x = ${k * a}x² und ${k}x·${b} = ${k * b}x.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F('Klammere aus', `-${a}x+${a * b}=-${a}(x-[[${b}]])`, `Probe: −${a}·(−${b}) = ${a * b}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return C('Klammere aus', `-${a}x-${a * b}=?`, `-${a}(x+${b})`, [`-${a}(x-${b})`, `${a}(x-${b})`, `-${a}(x+${a * b})`], `Probe: −${a}·${b} = −${a * b}. In der Klammer steht Plus.`); },
    ], [
      ({ int }) => { const b = int(2, 8), x = int(3, 25); return F('Klammere aus', `${b * x}x-${b}x^{2}=${b}x([[${x}]]-x)`, `${b}x·${x} = ${b * x}x und ${b}x·x = ${b}x². Nullstellen also 0 und ${x}.`); },
      ({ int }) => { const u = int(1, 6), v = int(2, 9); return F('Klammere aus', `x^{3}-${u + v}x^{2}+${u * v}x=x(x^{2}-[[${u + v}]]x+[[${u * v}]])`, `Jeder Summand verliert genau ein x.`); },
      ({ int, pick }) => { const a = int(2, 9), e = pick(['e^{x}', 'e^{2x}', 'e^{-x}']); return F('Klammere aus', `x${DOT}${e}+${a}${e}=${e}(x+[[${a}]])`, `${T(e)} steckt in beiden Summanden, übrig bleiben x und ${a}.`); },
      ({ int, pick }) => { const a = int(2, 9), e = pick(['e^{-x}', 'e^{x}']); return F('Klammere aus', `${a}x${DOT}${e}-x^{2}${DOT}${e}=x${DOT}${e}([[${a}]]-x)`, `x·${T(e)} steckt in beiden, übrig bleiben ${a} und x.`); },
      ({ int, pick }) => { const a = pick([0.5, 0.2, 0.1, 0.25]), x = int(2, 20) * 10; return F('Klammere aus', `${N(a * x)}x-${N(a)}x^{2}=${N(a)}x([[${x}]]-x)`, `${f(a * x)} : ${f(a)} = ${x}.`); },
    ]] },

  /* ==================== Potenzen, Wurzeln, e und ln ==================== */
  { id: 'pot-mal', group: 'potenzen', title: 'Potenzen malnehmen und teilen', rule: 'xᵃ·xᵇ = x^(a + b) und xᵃ/xᵇ = x^(a − b)', tip: 'Beim Malnehmen werden die Exponenten addiert, nicht multipliziert.', ex: 'x³·x⁵ = x⁸', sec: 7, types: ['ableitungen', 'integral_unbestimmt', 'elastizitaet', 'betriebsminimum_optimum'], levels: [
    [
      ({ int, pick }) => { const a = int(2, 9), b = int(2, 9), v = pick(['x', 'y', 'p']); return F(SUM, `${v}^{${a}}${DOT}${v}^{${b}}=${v}^{[[${a + b}]]}`, `Mal heißt Exponenten addieren: ${a} + ${b} = ${a + b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(4, 12), int(2, 9)], (x, y) => x - y > 1); return F(SUM, `\\frac{x^{${a}}}{x^{${b}}}=x^{[[${a - b}]]}`, `Geteilt heißt Exponenten abziehen: ${a} − ${b} = ${a - b}.`); },
      ({ int }) => { const a = int(2, 9), s = int(0, 1); return F(SUM, s ? `x${DOT}x^{${a}}=x^{[[${a + 1}]]}` : `x^{${a}}${DOT}x=x^{[[${a + 1}]]}`, `x ist x¹: ${a} + 1 = ${a + 1}.`); },
    ], [
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F('Welcher Exponent fehlt?', `x^{${a}}${DOT}x^{[[${b}]]}=x^{${a + b}}`, `${a + b} − ${a} = ${b}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), m = int(1, 5), n = int(2, 5); return F(SUM, `${a}${X(m)}${DOT}${b}${X(n)}=[[${a * b}]]x^{[[${m + n}]]}`, `Zahlen mal: ${a}·${b} = ${a * b}. Exponenten plus: ${m} + ${n} = ${m + n}.`); },
      ({ int }) => { const a = int(2, 6), k = int(2, 6), [m, n] = till(() => [int(3, 9), int(1, 6)], (x, y) => x - y > 1); return F(SUM, `\\frac{${a * k}${X(m)}}{${k}${X(n)}}=[[${a}]]x^{[[${m - n}]]}`, `Zahlen teilen: ${a * k} : ${k} = ${a}. Exponenten minus: ${m} − ${n} = ${m - n}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 7), int(2, 7)], (x, y) => x * y !== x + y); return C(SUM, `x^{${a}}${DOT}x^{${b}}=?`, `x^{${a + b}}`, [`x^{${a * b}}`, `2x^{${a + b}}`, `2x^{${a * b}}`], `${a} Faktoren x und noch ${b} dazu: ${a} + ${b} = ${a + b}.`); },
    ], [
      ({ int }) => { const [a, b, c] = till(() => [int(2, 6), int(2, 6), int(2, 7)], (x, y, z) => x + y - z > 1); return F(SUM, `\\frac{x^{${a}}${DOT}x^{${b}}}{x^{${c}}}=x^{[[${a + b - c}]]}`, `${a} + ${b} − ${c} = ${a + b - c}.`); },
      ({ int }) => { const a = int(2, 5), b = int(2, 12), c = int(5, 40); return F('Stückkosten: durch x teilen', `\\frac{${a}x^{3}-${b}x^{2}+${c}x}{x}=${a}x^{[[2]]}-${b}x+[[${c}]]`, `Jeder Summand verliert ein x: ${a}x², ${b}x und ${c}.`); },
      ({ int }) => { const a = int(2, 6), k = int(2, 5), m = int(2, 4), n = int(2, 4); return F('Vereinfache', `\\frac{${a * k}x^{${m + 1}}y^{${n}}}{${k}x^{${m}}y^{${n}}}=[[${a}]]x`, `${a * k} : ${k} = ${a}, ein x bleibt, y kürzt sich ganz.`); },
      ({ int, pick }) => { const b = int(2, 5), k = int(2, 6), v = pick(['p', 'x']); return F('Vereinfache', `\\frac{-${b * k}${v}${DOT}${v}}{${b}${v}^{2}}=[[${-k}]]`, `${v}·${v} = ${v}² kürzt sich, es bleibt −${b * k} : ${b} = −${k}.`); },
    ]] },

  { id: 'pot-pot', group: 'potenzen', title: 'Potenz einer Potenz', rule: '(xᵃ)ᵇ = x^(a·b) und (2x)³ = 2³·x³ = 8x³', tip: 'Die Zahl in der Klammer wird auch hochgenommen.', ex: '(3x²)² = 9x⁴', sec: 8, types: ['ableitungen', 'integral_unbestimmt', 'lagrange'], levels: [
    [
      ({ int, pick }) => { const a = int(2, 6), b = int(2, 5), v = pick(['x', 'y']); return F('Vereinfache', `(${v}^{${a}})^{${b}}=${v}^{[[${a * b}]]}`, `Hoch hoch heißt mal: ${a}·${b} = ${a * b}.`); },
      ({ int }) => { const a = int(2, 10), n = a < 6 ? int(2, 3) : 2; return F('Löse die Klammer auf', `(${a}x)^{${n}}=[[${a ** n}]]x^{${n}}`, `Auch die ${a} hoch ${n}: ${Array(n).fill(a).join('·')} = ${a ** n}.`); },
    ], [
      ({ int }) => { const a = int(2, 5), m = int(2, 5), n = a < 4 ? int(2, 3) : 2; return F('Löse die Klammer auf', `(${a}x^{${m}})^{${n}}=[[${a ** n}]]x^{[[${m * n}]]}`, `${a}${up(String(n))} = ${a ** n} und ${m}·${n} = ${m * n}.`); },
      ({ int }) => { const a = int(2, 7), b = int(2, 5); return F('Welcher Exponent fehlt?', `(x^{[[${a}]]})^{${b}}=x^{${a * b}}`, `${a * b} : ${b} = ${a}.`); },
      ({ int }) => { const a = int(2, 9), n = a < 6 ? int(2, 3) : 2; return F('Löse die Klammer auf', `\\left(\\frac{x}{${a}}\\right)^{${n}}=\\frac{x^{${n}}}{[[${a ** n}]]}`, `Der Nenner geht mit: ${a}${up(String(n))} = ${a ** n}.`); },
      ({ int }) => { const a = int(2, 6), n = a < 6 ? int(2, 3) : 2, v = (-a) ** n; return F('Löse die Klammer auf', `(-${a}x)^{${n}}=[[${v}]]x^{${n}}`, `(−${a})${up(String(n))} = ${f(v)}, das Minus steht in der Klammer.`); },
      ({ int }) => { const a = int(3, 6), n = 3; return C('Löse die Klammer auf', `(${a}x)^{${n}}=?`, `${a ** n}x^{${n}}`, [`${a}x^{${n}}`, `${a * n}x^{${n}}`, `${a ** n}x`], `${a}x·${a}x·${a}x: ${a}·${a}·${a} = ${a ** n} und x³.`); },
    ], [
      ({ int }) => { const a = int(2, 6), n = int(2, 5), s = int(0, 1); return F('Vereinfache', `(e^{${s ? '-' : ''}${a}x})^{${n}}=e^{[[${(s ? -1 : 1) * a * n}]]x}`, `Exponenten mal: ${s ? '−' : ''}${a}·${n} = ${f((s ? -1 : 1) * a * n)}.`); },
      ({ int }) => { const a = int(2, 9); return F('Vereinfache', `(${a * a}x)^{\\frac{1}{2}}=[[${a}]]x^{\\frac{1}{2}}`, `Hoch 1/2 ist die Wurzel: √${a * a} = ${a}.`); },
      ({ int }) => { const k = int(2, 9), a = int(2, 5), s = int(0, 1); return F('Erst hoch, dann mal', `${s ? '-' : ''}${k}${DOT}(${a}x)^{2}=[[${(s ? -1 : 1) * k * a * a}]]x^{2}`, `(${a}x)² = ${a * a}x², dann ${s ? '−' : ''}${k}·${a * a} = ${f((s ? -1 : 1) * k * a * a)}.`); },
      ({ int }) => { const n = int(2, 6); return F('Vereinfache', `(x^{\\frac{1}{2}})^{${2 * n}}=x^{[[${n}]]}`, `1/2·${2 * n} = ${n}.`); },
    ]] },

  { id: 'pot-neg', group: 'potenzen', title: 'Negative Exponenten', rule: '1/xⁿ = x⁻ⁿ', tip: 'Minus im Exponenten heißt „unter den Bruchstrich“, das Ergebnis wird nicht negativ.', ex: '5/x² = 5x⁻²', sec: 7, types: ['ableitungen', 'integral_unbestimmt', 'betriebsminimum_optimum', 'grenzwerte'], levels: [
    [
      ({ int, pick }) => { const n = int(2, 9), v = pick(['x', 'p']); return F('Schreib ohne Bruch', `\\frac{1}{${v}^{${n}}}=${v}^{[[${-n}]]}`, `Aus dem Nenner nach oben: ${n} wird −${n}.`); },
      ({ int }) => { const n = int(2, 9); return F('Schreib als Bruch', `x^{-${n}}=\\frac{1}{x^{[[${n}]]}}`, `Nach unten wechselt das Vorzeichen: aus −${n} wird ${n}.`); },
      ({ int }) => { const a = int(2, 9), n = int(1, 6); return F('Schreib ohne Bruch', `\\frac{${a}}{${X(n)}}=${a}x^{[[${-n}]]}`, `Die ${a} bleibt, x kommt mit −${n} nach oben.`); },
    ], [
      ({ int }) => { const [a, b] = till(() => [int(1, 6), int(2, 9)], (x, y) => x !== y && Math.abs(x - y) !== 0 && x - y !== 1); return F(SUM, `${X(a)}${DOT}x^{-${b}}=x^{[[${a - b}]]}`, `${a} − ${b} = ${f(a - b)}.`); },
      ({ int }) => { const [a, b] = till(() => [int(1, 6), int(2, 9)], (x, y) => y > x); return F(SUM, `\\frac{${X(a)}}{x^{${b}}}=x^{[[${a - b}]]}`, `Exponent oben minus unten: ${a} − ${b} = ${f(a - b)}.`); },
      ({ int }) => { const a = int(1, 6), b = int(1, 6); return F(SUM, `\\frac{${X(a)}}{x^{-${b}}}=x^{[[${a + b}]]}`, `Minus und Minus wird Plus: ${a} − (−${b}) = ${a + b}.`); },
      ({ int }) => { const a = int(2, 9), n = int(2, 6); return C('Was ist dasselbe?', `\\frac{${a}}{x^{${n}}}=?`, `${a}x^{-${n}}`, [`-${a}x^{${n}}`, `(${a}x)^{-${n}}`, `-${a}x^{-${n}}`], `Nur das x wandert nach oben und bekommt −${n}. Die ${a} bleibt ${a}.`); },
    ], [
      ({ int }) => { const a = int(2, 20) * 10, b = int(2, 9) * 5, n = int(2, 4); return F('Schreib ohne Bruch', `\\frac{${a}}{x}+\\frac{${b}}{x^{${n}}}=${a}x^{[[-1]]}+${b}x^{[[${-n}]]}`, `x ist x¹, wird also x⁻¹. x${up(String(n))} wird x⁻${up(String(n))}.`); },
      ({ int }) => { const a = int(2, 30), n = int(2, 4), s = int(0, 1); return F('Schreib als Bruch', `${s ? '-' : ''}${a}x^{-${n}}=\\frac{[[${s ? -a : a}]]}{x^{[[${n}]]}}`, `Nur x${up('−' + n)} wandert nach unten, die Zahl bleibt oben.`); },
      ({ int }) => { const a = int(2, 9); return F('Welche Zahl fehlt?', `e^{-${a}x}=\\frac{1}{e^{[[${a}]]x}}`, `Nach unten wechselt das Vorzeichen: aus −${a}x wird ${a}x.`); },
      ({ int }) => { const n = int(1, 5), b = int(2, 5), k = int(2, 6); return F('Vereinfache', `\\frac{-${b * k}p^{-${n + 1}}${DOT}p}{${b}p^{-${n}}}=[[${-k}]]`, `Oben −${n + 1} + 1 = −${n}, das kürzt sich. Bleibt −${b * k} : ${b} = −${k}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(2, 9)], (x, y) => x !== y), n = int(1, 4); return F('Teile durch x', `\\frac{${a}${X(n)}+${b}}{x^{${n + 1}}}=${a}x^{[[-1]]}+${b}x^{[[${-n - 1}]]}`, `${n} − ${n + 1} = −1 und 0 − ${n + 1} = −${n + 1}.`); },
    ]] },

  { id: 'wurzel', group: 'potenzen', title: 'Wurzel als Potenz', rule: '√x = x^(1/2) und x^(1/3) = ³√x', tip: 'Vor dem Ableiten immer erst als Potenz schreiben.', ex: 'x^(2/3) = ³√(x²)', sec: 9, types: ['ableitungen', 'lagrange', 'produktions_gewinnmax', 'integral_unbestimmt'], levels: [
    [
      ({ int, pick }) => { const n = pick([2, 2, 3, 4, 5]), v = pick(LET), a = pick([1, 1, int(2, 9)]); return F('Schreib als Potenz', `${c1(a)}\\sqrt${n > 2 ? `[${n}]` : ''}{${v}}=${c1(a)}${v}^{[[1/${n}]]}`, n === 2 ? `Die normale Wurzel ist hoch 1/2.` : `Die ${n}. Wurzel ist hoch 1/${n}.`); },
      ({ int, pick }) => { const [m, n] = till(() => [int(1, 5), int(3, 5)], (x, y) => co(x, y) && x > 1), v = pick(LET); return F('Schreib als Wurzel', `${v}^{\\frac{${m}}{${n}}}=\\sqrt[${n}]{${v}^{[[${m}]]}}`, `Unten steht die Wurzel (${n}), oben die Potenz (${m}).`); },
    ], [
      ({ int, pick }) => { const [m, n] = till(() => [int(2, 7), int(2, 5)], (x, y) => co(x, y)), v = pick(['x', 'y']); return F('Schreib als Potenz', `\\sqrt${n > 2 ? `[${n}]` : ''}{${v}^{${m}}}=${v}^{[[${m}/${n}]]}`, `Potenz oben, Wurzel unten: ${m}/${n}.`); },
      ({ int }) => { const k = int(1, 4); return F('Schreib als Potenz', `${X(k)}${DOT}\\sqrt{x}=x^{[[${2 * k + 1}/2]]}`, `Mal heißt plus: ${k} + 1/2 = ${2 * k + 1}/2.`); },
      ({ int, pick }) => { const n = pick([2, 2, 3, 4]), a = int(1, 9); return F('Schreib ohne Bruch', `\\frac{${a}}{\\sqrt${n > 2 ? `[${n}]` : ''}{x}}=${c1(a)}x^{[[-1/${n}]]}`, `Wurzel ist hoch 1/${n}, unter dem Bruchstrich wird es −1/${n}.`); },
      ({ int, pick }) => { const n = pick([2, 3, 4, 5]), k = int(1, 3); return F('Schreib als Potenz', `\\frac{${X(k)}}{\\sqrt${n > 2 ? `[${n}]` : ''}{x}}=x^{[[${k * n - 1}/${n}]]}`, `Geteilt heißt minus: ${k} − 1/${n} = ${k * n - 1}/${n}.`); },
      ({ int }) => { const a = int(2, 12); return C('Was ist dasselbe?', `${a}x^{-\\frac{1}{2}}=?`, `\\frac{${a}}{\\sqrt{x}}`, [`-${a}\\sqrt{x}`, `\\frac{${a}}{x^{2}}`, `\\frac{1}{${a}\\sqrt{x}}`], `Hoch 1/2 ist √x, das Minus schiebt es unter den Bruchstrich. Die ${a} bleibt oben.`); },
    ], [
      ({ int }) => { const a = int(2, 9), b = int(1, 9); return F('Zieh die Zahl heraus', `${c1(b)}\\sqrt{${a * a}x}=[[${a * b}]]\\sqrt{x}`, `√${a * a} = ${a}${b > 1 ? `, dann ${b}·${a} = ${a * b}` : ''}.`); },
      ({ int }) => { const a = int(2, 20); return F('Schreib als Potenzen', `${a}\\sqrt{x${DOT}y}=${a}x^{[[1/2]]}${DOT}y^{[[1/2]]}`, `Die Wurzel gilt für beide: x^(1/2) und y^(1/2).`); },
      ({ int }) => { const a = int(2, 20); return F('Schreib als Potenz', `\\frac{${a}\\sqrt{x}}{x}=${a}x^{[[-1/2]]}`, `1/2 − 1 = −1/2.`); },
      ({ int }) => { const a = int(2, 20), n = int(1, 2); return F(SUM, `${a}x^{-\\frac{1}{2}}${DOT}${X(n)}=${a}x^{[[${2 * n - 1}/2]]}`, `−1/2 + ${n} = ${2 * n - 1}/2.`); },
      ({ int }) => { const a = int(2, 20); return F('Schreib mit Wurzel', `${a}x^{-\\frac{1}{2}}=\\frac{[[${a}]]}{\\sqrt{x}}`, `Nur das x geht nach unten, die ${a} bleibt oben.`); },
    ]] },

  { id: 'pot-zahl', group: 'potenzen', title: 'Potenzen mit Zahlen', rule: '8^(2/3) = (³√8)² = 2² = 4', tip: 'Erst die Wurzel ziehen, dann hochnehmen. Hoch 0 ist immer 1.', ex: '2⁻³ = 1/8 und 9⁰ = 1', sec: 9, types: ['lagrange', 'produktions_gewinnmax', 'marktgleichgewicht_erloes'], levels: [
    [
      ({ int }) => { const a = int(2, 12); return F(CALC, `${a * a}^{\\frac{1}{2}}=[[${a}]]`, `Hoch 1/2 ist die Wurzel: √${a * a} = ${a}.`); },
      ({ pick }) => { const a = pick([2, 3, 4, 5, 10]); return F(CALC, `${a ** 3}^{\\frac{1}{3}}=[[${a}]]`, `Dritte Wurzel: ${a}·${a}·${a} = ${a ** 3}.`); },
      ({ int }) => { const a = int(2, 20); return F(CALC, `${a}^{0}=[[1]]`, `Jede Zahl hoch 0 ist 1.`); },
      ({ int }) => { const a = int(2, 10), n = a < 6 ? int(1, 3) : int(1, 2); return F('Schreib als Bruch', `${a}^{-${n}}=\\frac{1}{[[${a ** n}]]}`, `Minus im Exponenten heißt 1 durch: ${a}${up(String(n))} = ${a ** n}.`); },
    ], [
      ({ pick }) => { const [b, w, m, n] = pick([[8, 2, 2, 3], [27, 3, 2, 3], [64, 4, 2, 3], [125, 5, 2, 3], [16, 2, 3, 4], [81, 3, 3, 4], [4, 2, 3, 2], [9, 3, 3, 2], [16, 4, 3, 2], [25, 5, 3, 2], [32, 2, 2, 5], [32, 2, 3, 5], [100, 10, 3, 2], [1000, 10, 2, 3]]); return F(CALC, `${b}^{\\frac{${m}}{${n}}}=[[${w ** m}]]`, `${n === 2 ? 'Wurzel' : `${n}. Wurzel`} aus ${b} ist ${w}, dann ${w}${up(String(m))} = ${w ** m}.`); },
      ({ int }) => { const a = int(2, 10); return F('Schreib als Bruch', `${a * a}^{-\\frac{1}{2}}=\\frac{1}{[[${a}]]}`, `√${a * a} = ${a}, das Minus macht 1 durch ${a}.`); },
      ({ int }) => { const a = int(2, 9), n = a < 5 ? int(2, 3) : int(1, 2); return F(CALC, `\\left(\\frac{1}{${a}}\\right)^{-${n}}=[[${a ** n}]]`, `Das Minus dreht den Bruch um: ${n > 1 ? a + up(String(n)) + ' = ' : ''}${a ** n}.`); },
      ({ int }) => { const a = int(3, 12), k = int(2, 9); return F(CALC, `${k}${DOT}${a}^{0}=[[${k}]]`, `${a}⁰ = 1, also bleibt ${k}.`); },
      ({ int }) => { const a = int(3, 12); return C(CALC, `${a}^{-2}=?`, `\\frac{1}{${a * a}}`, [`-${a * a}`, `-${2 * a}`, `\\frac{1}{${2 * a}}`], `${a}² = ${a * a}, und das Minus im Exponenten heißt 1 durch ${a * a}.`); },
    ], [
      ({ int, pick }) => { const [a, b] = till(() => [int(2, 7), int(2, 7)], (x, y) => x !== y), k = pick([2, 3, 4, 5, 10]); return F('Produktionsfunktion ausrechnen', `${k}${DOT}${a * a}^{\\frac{1}{2}}${DOT}${b * b}^{\\frac{1}{2}}=[[${k * a * b}]]`, `√${a * a} = ${a} und √${b * b} = ${b}: ${k}·${a}·${b} = ${k * a * b}.`); },
      ({ int }) => { const a = int(2, 10), k = int(2, 8); return F(CALC, `${k * a}${DOT}${a * a}^{-\\frac{1}{2}}=[[${k}]]`, `Durch die Wurzel teilen: ${k * a} : ${a} = ${k}.`); },
      ({ int }) => { const a = int(4, 15); return F(GAP, `[[${a * a}]]^{\\frac{1}{2}}=${a}`, `Rückwärts quadrieren: ${a}² = ${a * a}.`); },
      ({ int, pick }) => { const a = pick([2, 3, 4, 5]), k = int(2, 9); return F(CALC, `${k * a}${DOT}${a ** 3}^{-\\frac{1}{3}}=[[${k}]]`, `Dritte Wurzel aus ${a ** 3} ist ${a}: ${k * a} : ${a} = ${k}.`); },
      ({ int }) => { const a = int(2, 10), k = int(2, 9); return F(CALC, `${k}${DOT}${a * a}^{0{,}5}=[[${k * a}]]`, `Hoch 0,5 ist die Wurzel: √${a * a} = ${a}, dann ${k}·${a} = ${k * a}.`); },
    ]] },

  { id: 'e-regeln', group: 'potenzen', title: 'Rechnen mit e', rule: 'eᵃ·eᵇ = e^(a + b), 1/eᵃ = e^(−a), e⁰ = 1', tip: 'e ist nur eine Zahl (etwa 2,72). Es gelten die normalen Potenzregeln.', ex: 'e^(3x)·e^(2x) = e^(5x)', sec: 8, types: ['elastizitaet', 'ableitungen', 'marktgleichgewicht_erloes', 'umkehrfunktion_eigenschaften'], levels: [
    [
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F(SUM, `e^{${a}}${DOT}e^{${b}}=e^{[[${a + b}]]}`, `Exponenten addieren: ${a} + ${b} = ${a + b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(4, 12), int(2, 9)], (x, y) => x - y > 1); return F(SUM, `\\frac{e^{${a}x}}{e^{${b}x}}=e^{[[${a - b}]]x}`, `Exponenten abziehen: ${a} − ${b} = ${a - b}.`); },
      ({ int }) => { const a = int(2, 20); return F(CALC, `${a}e^{0}=[[${a}]]`, `e⁰ = 1, also ${a}·1 = ${a}.`); },
    ], [
      ({ int }) => { const [a, b] = till(() => [int(1, 6), int(2, 9)], (x, y) => x !== y && x - y !== 1 && y - x !== 1); return F(SUM, `e^{${c1(a)}x}${DOT}e^{-${b}x}=e^{[[${a - b}]]x}`, `${a} − ${b} = ${f(a - b)}.`); },
      ({ int }) => { const a = int(2, 9), s = int(0, 1); return F('Schreib ohne Bruch', `\\frac{1}{e^{${s ? '-' : ''}${a}x}}=e^{[[${s ? a : -a}]]x}`, `Nach oben wechselt das Vorzeichen: ${s ? '−' : ''}${a}x wird ${s ? '' : '−'}${a}x.`); },
      ({ int }) => { const a = int(2, 9), s = int(0, 1); return F('Zerlege in zwei Faktoren', `e^{x${s ? '+' : '-'}${a}}=e^{x}${DOT}e^{[[${s ? a : -a}]]}`, `Aus Plus im Exponenten wird Mal. Der Rest ist ${s ? '' : '−'}${a}.`); },
      ({ int }) => { const a = int(2, 7), b = int(2, 5); return F('Vereinfache', `(e^{${a}x})^{${b}}=e^{[[${a * b}]]x}`, `Hoch hoch heißt mal: ${a}·${b} = ${a * b}.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 7), int(2, 7)], (x, y) => x * y !== x + y); return C(SUM, `e^{${a}x}${DOT}e^{${b}x}=?`, `e^{${a + b}x}`, [`e^{${a * b}x}`, `2e^{${a + b}x}`, `e^{${a * b}x^{2}}`], `Beim Malnehmen Exponenten addieren: ${a}x + ${b}x = ${a + b}x.`); },
    ], [
      ({ int }) => { const a = int(2, 9), c = int(2, 9); return F('Elastizität kürzen', `\\frac{-${a * c}e^{-${a}p}${DOT}p}{${c}e^{-${a}p}}=[[${-a}]]p`, `Die e-Teile kürzen sich: −${a * c} : ${c} = −${a}.`); },
      ({ int }) => { const a = int(2, 6), b = int(2, 6), [m, n] = till(() => [int(1, 4), int(2, 6)], (x, y) => y - x > 1); return F(SUM, `${a}e^{-${c1(m)}x}${DOT}${b}e^{${n}x}=[[${a * b}]]e^{[[${n - m}]]x}`, `${a}·${b} = ${a * b} und −${m} + ${n} = ${n - m}.`); },
      ({ int }) => { const b = int(1, 6), x = int(2, 12); return F('Wann ist das null?', [`(${b * x}-${c1(b)}x)${DOT}e^{-x}=0`, `x=[[${x}]]`], `e hoch etwas ist nie null, also ${T(`${b * x}-${c1(b)}x=0`)}.`); },
      ({ int, pick }) => { const A = int(2, 40) * 5, k = pick([0.5, 0.2, 2, 3]), F0 = int(0, 1) ? int(2, 20) * 5 : 0; return F('Wert bei x = 0', [`f(x)=${F0 ? F0 + '+' : ''}${A}e^{${N(k)}x}`, `f(0)=[[${A + F0}]]`], `${f(k)}·0 = 0 und e⁰ = 1: ${F0 ? `${F0} + ${A}·1 = ${A + F0}` : `${A}·1 = ${A}`}.`); },
    ]] },

  { id: 'ln-regeln', group: 'potenzen', title: 'Rechnen mit ln', rule: 'ln(eᵃ) = a, ln(a) + ln(b) = ln(a·b), ln(aⁿ) = n·ln(a)', tip: 'ln(a + b) lässt sich nicht zerlegen.', ex: 'ln(2) + ln(3) = ln(6)', sec: 9, types: ['umkehrfunktion_eigenschaften', 'marktgleichgewicht_erloes', 'integral_unbestimmt'], levels: [
    [
      ({ int }) => { const a = int(2, 15), s = int(0, 1); return F(CALC, `\\ln(e^{${s ? -a : a}})=[[${s ? -a : a}]]`, `ln und e heben sich auf, der Exponent bleibt: ${s ? '−' : ''}${a}.`); },
      ({ int }) => { const a = int(2, 20); return F(CALC, `e^{\\ln(${a})}=[[${a}]]`, `e und ln heben sich auf: ${a}.`); },
      ({ int }) => { const a = int(2, 9), s = int(0, 1); return F(CALC, s ? `${a}${DOT}\\ln(e)=[[${a}]]` : `${a}+\\ln(1)=[[${a}]]`, s ? `ln(e) = 1, also bleibt ${a}.` : `ln(1) = 0, also bleibt ${a}.`); },
    ], [
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F(SUM, `\\ln(${a})+\\ln(${b})=\\ln([[${a * b}]])`, `Plus wird mal: ${a}·${b} = ${a * b}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F(SUM, `\\ln(${a * b})-\\ln(${b})=\\ln([[${a}]])`, `Minus wird geteilt: ${a * b} : ${b} = ${a}.`); },
      ({ int }) => { const a = int(2, 9), n = a < 5 ? int(2, 3) : 2; return F('Zieh die Zahl hinein', `${n}${DOT}\\ln(${a})=\\ln([[${a ** n}]])`, `Der Faktor wird Exponent: ${a}${up(String(n))} = ${a ** n}.`); },
      ({ int }) => { const n = int(2, 9), s = int(0, 1); return F('Vereinfache', s ? `\\ln(x^{${n}})=[[${n}]]\\ln(x)` : `\\ln(e^{-${n}x})=[[${-n}]]x`, s ? `Der Exponent ${n} kommt als Faktor nach vorn.` : `ln und e heben sich auf, es bleibt −${n}x.`); },
      ({ int }) => { const [a, b] = till(() => [int(2, 9), int(2, 9)], (x, y) => x !== y && x * y !== x + y); return C(SUM, `\\ln(${a})+\\ln(${b})=?`, `\\ln(${a * b})`, [`\\ln(${a + b})`, `\\ln(${a})${DOT}\\ln(${b})`, `\\ln(${a}^{${b}})`], `Aus Plus wird im ln mal: ${a}·${b} = ${a * b}.`); },
    ], [
      ({ int }) => { const a = int(2, 9), b = int(2, 9), k = int(2, 5); return F('Löse nach x auf', [`${a}e^{${k}x}=${a * b}`, `x=\\frac{\\ln([[${b}]])}{${k}}`], `Erst durch ${a}: ${a * b} : ${a} = ${b}. Dann ln, dann durch ${k}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return F('Löse nach x auf', [`${a}${DOT}\\ln(x)=${a * b}`, `x=e^{[[${b}]]}`], `ln(x) = ${a * b} : ${a} = ${b}, dann e hoch beide Seiten.`); },
      ({ int }) => { const a = int(2, 30), k = int(2, 9); return F('Löse nach p auf', [`x=${a}e^{-${k}p}`, `p=\\frac{\\ln(${a})-\\ln(x)}{[[${k}]]}`], `ln auf beiden Seiten: ln(x) = ln(${a}) − ${k}p. Dann durch ${k}.`); },
      ({ int }) => { const a = int(2, 9), n = a < 5 ? int(2, 3) : 2; return F(CALC, `e^{${n}\\ln(${a})}=[[${a ** n}]]`, `${n}·ln(${a}) = ln(${a ** n}), und e hebt ln auf.`); },
      ({ int }) => { const a = int(2, 9); return F(CALC, `\\ln\\left(\\frac{1}{e^{${a}}}\\right)=[[${-a}]]`, `1/e${up(String(a))} = e⁻${up(String(a))}, ln davon ist −${a}.`); },
    ]] },

  /* ==================== Gleichungen ==================== */
  { id: 'gl-linear', group: 'gleichungen', title: 'Lineare Gleichungen', rule: 'Erst Plus und Minus auf die andere Seite, dann teilen', tip: 'Was die Seite wechselt, wechselt das Vorzeichen.', ex: '3x + 5 = 20, also 3x = 15, also x = 5', sec: 10, types: ['marktgleichgewicht_erloes', 'gewinnzone', 'extrema_1var', 'kosten_gleichungen'], levels: [
    [
      ({ int }) => { const a = int(2, 9), x = int(2, 10), b = int(1, 15); return F('Löse nach x auf', [`${a}x+${b}=${a * x + b}`, `x=[[${x}]]`], `${a * x + b} − ${b} = ${a * x}, dann ${a * x} : ${a} = ${x}.`); },
      ({ int }) => { const a = int(2, 9), x = int(2, 10), b = int(1, 15); return F('Löse nach x auf', [`${a}x-${b}=${a * x - b}`, `x=[[${x}]]`], `${f(a * x - b)} + ${b} = ${a * x}, dann ${a * x} : ${a} = ${x}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 12); return F('Löse nach x auf', [`\\frac{x}{${a}}=${b}`, `x=[[${a * b}]]`], `Mal ${a}: ${b}·${a} = ${a * b}.`); },
    ], [
      ({ int }) => { const [a, c] = till(() => [int(3, 9), int(2, 7)], (p, q) => p > q), x = int(-5, 9) || 4, b = int(1, 12), d = (a - c) * x + b; return F('Löse nach x auf', [`${a}x+${b}=${P([c, 'x'], [d])}`, `x=[[${x}]]`], `x nach links: ${T(c1(a - c) + 'x')} = ${f(d)} − ${b} = ${f(d - b)}${a - c > 1 ? `, durch ${a - c}: ${f(x)}` : ''}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), x = int(1, 12); if (x === b) return F('Löse nach x auf', [`${a}(x-${b})=0`, `x=[[${b}]]`], `Die Klammer muss null sein, also x = ${b}.`); return F('Löse nach x auf', [`${a}(x-${b})=${a * (x - b)}`, `x=[[${x}]]`], `Durch ${a}: x − ${b} = ${f(x - b)}, dann plus ${b}: ${x}.`); },
      ({ int }) => { const a = int(2, 9), x = int(2, 12), s = int(0, 1); return F('Löse nach x auf', [`-${a}x=${s ? '' : '-'}${a * x}`, `x=[[${s ? -x : x}]]`], s ? `Durch −${a}: Plus durch Minus ist Minus, also −${x}.` : `Durch −${a}: Minus durch Minus ist Plus, also ${x}.`); },
      ({ int }) => { const a = int(2, 9), x = int(2, 9), b = int(5, 40); return F('Löse nach x auf', [`${b}-${a}x=${b - a * x}`, `x=[[${x}]]`], `−${a}x = ${f(b - a * x)} − ${b} = −${a * x}, durch −${a}: ${x}.`); },
    ], [
      ({ int }) => { const b = int(2, 9), x = int(3, 25); return F('Grenzgewinn gleich null', [`${b * x}-${b}x=0`, `x=[[${x}]]`], `${b}x = ${b * x}, durch ${b}: ${x}.`); },
      ({ int }) => { const b = int(2, 8), d = int(1, 6), x = int(2, 12), c = int(1, 9) * 10; return F('Nachfrage gleich Angebot', [`${c + (b + d) * x}-${b}x=${c}+${c1(d)}x`, `x=[[${x}]]`], `${c + (b + d) * x} − ${c} = ${(b + d) * x} und ${b}x + ${T(c1(d) + 'x')} = ${b + d}x: x = ${x}.`); },
      ({ int, pick }) => { const [d, k] = pick(DEC), x = int(2, 20) * 10; return F('Löse nach x auf', [`${N(d)}x-${N(d * x)}=0`, `x=[[${x}]]`], `${f(d * x)} durch ${f(d)} ist mal ${k}: ${x}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 20), c = int(2, 12); return F('Löse nach x auf', [`\\frac{x}{${a}}-${b}=${c}`, `x=[[${a * (b + c)}]]`], `x/${a} = ${c} + ${b} = ${b + c}, dann mal ${a}: ${a * (b + c)}.`); },
    ]] },

  { id: 'umstellen', group: 'gleichungen', title: 'Nach p oder einer anderen Variablen umstellen', rule: 'x = a − b·p, also p = a/b − x/b', tip: 'Beim Teilen wird jeder Summand geteilt.', ex: 'x = 100 − 5p, also p = 20 − x/5', sec: 13, types: ['marktgleichgewicht_erloes', 'elastizitaet', 'umkehrfunktion_eigenschaften', 'gewinnzone', 'lagrange', 'produktions_gewinnmax'], levels: [
    [
      ({ int }) => { const a = int(5, 60); return F('Stelle nach p um', [`x+p=${a}`, `p=[[${a}]]-x`], `x auf beiden Seiten abziehen: ${a} − x.`); },
      ({ int }) => { const a = int(2, 40); return F('Stelle nach p um', [`x=p-${a}`, `p=x+[[${a}]]`], `Auf beiden Seiten plus ${a}.`); },
      ({ int }) => { const a = int(2, 20); return F('Stelle nach x um', [`y=${a}x`, `x=\\frac{y}{[[${a}]]}`], `Auf beiden Seiten durch ${a}.`); },
      ({ int }) => { const a = int(2, 12); return F('Stelle nach x um', [`y=\\frac{x}{${a}}`, `x=[[${a}]]y`], `Auf beiden Seiten mal ${a}.`); },
    ], [
      ({ int }) => { const b = int(2, 9), P0 = int(3, 15); return F('Stelle nach p um', [`x=${b * P0}-${b}p`, `p=[[${P0}]]-\\frac{x}{[[${b}]]}`], `${b}p = ${b * P0} − x, alles durch ${b}: ${b * P0} : ${b} = ${P0}.`); },
      ({ int }) => { const b = int(2, 9), P0 = int(2, 12); return F('Stelle nach x um', [`y=${b}x+${b * P0}`, `x=\\frac{y}{[[${b}]]}-[[${P0}]]`], `Erst −${b * P0}, dann alles durch ${b}: ${b * P0} : ${b} = ${P0}.`); },
      ({ int }) => { const b = int(2, 6), k = int(2, 5), c = int(2, 10); return F('Stelle nach y um', [`${b * k}x+${b}y=${b * c}`, `y=[[${c}]]-[[${k}]]x`], `${b}y = ${b * c} − ${b * k}x, alles durch ${b}.`); },
      ({ int }) => { const [b, P0] = till(() => [int(2, 9), int(3, 15)], (u, v) => u !== v); return C('Stelle nach p um', [`x=${b * P0}-${b}p`, 'p=?'], `${P0}-\\frac{x}{${b}}`, [`${b * P0}-\\frac{x}{${b}}`, `${P0}-${b}x`, `\\frac{x}{${b}}-${P0}`], `${b}p = ${b * P0} − x. Beide Teile durch ${b}: ${P0} und x/${b}.`); },
    ], [
      ({ int, pick }) => { const b = pick([10, 15, 20, 25, 30, 40, 50]), P0 = int(4, 20); return F('Aus Nachfrage wird Preis', [`x=${b * P0}-${b}p`, `p=[[${P0}]]-\\frac{x}{[[${b}]]}`], `${b}p = ${b * P0} − x, alles durch ${b}: ${b * P0} : ${b} = ${P0}.`); },
      ({ int, pick }) => { const [d, k] = pick(DEC), a = int(2, 20) * 5; return F('Aus Nachfrage wird Preis', [`x=${a}-${N(d)}p`, `p=[[${a * k}]]-[[${k}]]x`], `Durch ${f(d)} ist mal ${k}: ${a}·${k} = ${a * k}.`); },
      ({ int }) => { const b = int(2, 9), B = int(2, 20) * 10; return F('Nebenbedingung nach x umstellen', [`x+${b}y-${B}=0`, `x=[[${B}]]-[[${b}]]y`], `−${B} wird +${B}, +${b}y wird −${b}y.`); },
      ({ int }) => { const a = int(2, 10); return F('Wie viel Rohstoff r?', [`x=${a}\\sqrt{r}`, `r=\\frac{x^{2}}{[[${a * a}]]}`], `√r = x/${a}, dann quadrieren: ${a}² = ${a * a}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), c = int(2, 6); return F('Stelle nach λ um', [`${a * c}x+${b * c}-${c}\\lambda =0`, `\\lambda =[[${a}]]x+[[${b}]]`], `${c}λ = ${a * c}x + ${b * c}, alles durch ${c}.`); },
    ]] },

  { id: 'gl-quadrat', group: 'gleichungen', title: 'x² = a und Produkt gleich null', rule: 'x² = 49: x = 7 oder x = −7. A·B = 0: A = 0 oder B = 0', tip: 'Es gibt zwei Lösungen. Nie durch x teilen, sonst fehlt x = 0.', ex: 'x² − 6x = x·(x − 6) = 0, also x = 0 oder x = 6', sec: 11, types: ['gewinnzone', 'extrema_1var', 'kurvendiskussion', 'betriebsminimum_optimum'], levels: [
    [
      ({ int }) => { const a = int(1, 15); return F('Beide Lösungen', [`x^{2}=${a * a}`, `x_{1}=[[${a}]],\\quad x_{2}=[[${-a}]]`], `${a}² = ${a * a} und (−${a})² = ${a * a}.`, ANY); },
      ({ int }) => { const a = int(1, 9), b = int(1, 9); return F('Beide Lösungen', [`(x-${a})(x+${b})=0`, `x_{1}=[[${a}]],\\quad x_{2}=[[${-b}]]`], `x − ${a} = 0 gibt ${a}, x + ${b} = 0 gibt −${b}.`, ANY); },
      ({ int }) => { const a = int(1, 15), s = int(0, 1); return F('Beide Lösungen', [`x(x${s ? '+' : '-'}${a})=0`, `x_{1}=[[0]],\\quad x_{2}=[[${s ? -a : a}]]`], `Entweder x = 0 oder die Klammer ist null: ${s ? '−' : ''}${a}.`, ANY); },
    ], [
      ({ int }) => { const a = int(2, 10), k = int(2, 5); return F('Beide Lösungen', [`${k}x^{2}=${k * a * a}`, `x_{1}=[[${a}]],\\quad x_{2}=[[${-a}]]`], `Durch ${k}: x² = ${a * a}, also ${a} und −${a}.`, ANY); },
      ({ int }) => { const a = int(2, 20), s = int(0, 1); return F('Beide Lösungen', [`x^{2}${s ? '+' : '-'}${a}x=0`, `x_{1}=[[0]],\\quad x_{2}=[[${s ? -a : a}]]`], `x ausklammern: x·(x ${s ? '+' : '−'} ${a}) = 0.`, ANY); },
      ({ int }) => { const k = int(2, 5), a = int(2, 9), b = int(1, 9); return F('Beide Lösungen', [`(${k}x-${k * a})(x+${b})=0`, `x_{1}=[[${a}]],\\quad x_{2}=[[${-b}]]`], `${k}x = ${k * a} gibt ${a}, x + ${b} = 0 gibt −${b}.`, ANY); },
      ({ int }) => { const a = int(2, 9), k = int(2, 7); return F('Beide Lösungen', [`${k}x^{2}=${k * a}x`, `x_{1}=[[0]],\\quad x_{2}=[[${a}]]`], `Nicht durch x teilen: ${k}x·(x − ${a}) = 0.`, ANY); },
    ], [
      ({ int }) => { const b = int(2, 6), x = int(3, 25); return F('Wann ist der Erlös null?', [`${b * x}x-${b}x^{2}=0`, `x_{1}=[[0]],\\quad x_{2}=[[${x}]]`], `${b}x·(${x} − x) = 0, also 0 und ${x}.`, ANY); },
      ({ int }) => { const a = int(2, 12), k = int(2, 6); return F('Beide Lösungen', [`${k}x^{2}-${k * a * a}=0`, `x_{1}=[[${a}]],\\quad x_{2}=[[${-a}]]`], `${k}x² = ${k * a * a}, durch ${k}: x² = ${a * a}.`, ANY); },
      ({ int }) => { const a = int(1, 9), s = pickSign(int); return F('Beide Lösungen', [`(${a * a}-x^{2})${DOT}e^{${s}x}=0`, `x_{1}=[[${a}]],\\quad x_{2}=[[${-a}]]`], `e hoch etwas ist nie null, also x² = ${a * a}.`, ANY); },
      ({ int, pick }) => { const [x, c] = till(() => [int(2, 12) * 5, pick([0.5, 1, 2, 4])], (u, v) => u * u * v % 1 === 0); return F('Betriebsoptimum: positive Lösung', [`${N(c)}-\\frac{${N(c * x * x)}}{x^{2}}=0,\\quad x>0`, `x=[[${x}]]`], `${T(c1(c) + 'x^{2}')} = ${f(c * x * x)}, also x² = ${x * x} und x = ${x}.`); },
    ]] },

  { id: 'pq-formel', group: 'gleichungen', title: 'p-q-Formel', rule: 'x² + px + q = 0: x = −p/2 ± √((p/2)² − q)', tip: 'Vor x² darf keine Zahl stehen. Steht eine da, zuerst alles durch sie teilen.', ex: 'x² + 6x − 16 = 0: x = −3 ± √25, also 2 und −8', sec: 20, types: ['gewinnzone', 'extrema_1var', 'kosten_gleichungen', 'marktgleichgewicht_erloes'], levels: [
    [
      ({ int }) => { const [h, q] = till(() => [int(-7, 7), int(-12, 15)], (u, v) => u && v && u * u - v > 1), D = h * h - q; return F('Setz in die Formel ein', [`${P([1, 'x^{2}'], [2 * h, 'x'], [q])}=0`, `x=[[${-h}]]\\pm \\sqrt{[[${D}]]}`], `Halbe Zahl vor x, Vorzeichen drehen: ${f(-h)}. Wurzel: ${h * h} − ${nb(q)} = ${D}.`); },
      ({ int }) => { const [h, w] = till(() => [int(-8, 8), int(1, 9)], (u, v) => u !== v && u !== -v && u); return F('Beide Lösungen', [`x=${h}\\pm \\sqrt{${w * w}}`, `x_{1}=[[${h + w}]],\\quad x_{2}=[[${h - w}]]`], `√${w * w} = ${w}: ${f(h)} + ${w} = ${f(h + w)} und ${f(h)} − ${w} = ${f(h - w)}.`, ANY); },
    ], [
      ({ int }) => { const [u, v] = till(() => [int(-6, 9), int(-6, 9)], (a, b) => a < b && a && b && a + b && (a + b) % 2 === 0), h = (u + v) / 2; return F('Beide Lösungen', [`${P([1, 'x^{2}'], [-u - v, 'x'], [u * v])}=0`, `x_{1}=[[${v}]],\\quad x_{2}=[[${u}]]`], `x = ${f(h)} ± √(${h * h} − ${nb(u * v)}) = ${f(h)} ± ${(v - u) / 2}.`, ANY); },
      ({ int }) => { const [h, q] = till(() => [int(-8, 8), int(-20, 20)], (u, v) => u && v && u * u - v > 1), D = h * h - q; return F('Setz in die Formel ein', [`${P([1, 'x^{2}'], [2 * h, 'x'], [q])}=0`, `x=${-h}\\pm \\sqrt{[[${D}]]}`], `(p/2)² = ${h * h}, minus q: ${h * h} − ${nb(q)} = ${D}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 30), s = int(0, 1); return F('Bring alles auf eine Seite', [`x^{2}=${s ? '' : '-'}${a}x+${b}`, `x^{2}+([[${s ? -a : a}]])x+([[${-b}]])=0`], `Beim Seitenwechsel drehen sich die Vorzeichen: ${s ? '−' : '+'}${a}x und −${b}.`); },
    ], [
      ({ int }) => { const k = int(2, 6), s = int(2, 12), q = int(2, 20); return F('Mach x² frei', [`${k}x^{2}-${k * s}x+${k * q}=0`, `x^{2}-[[${s}]]x+[[${q}]]=0`], `Alles durch ${k}: ${k * s} : ${k} = ${s} und ${k * q} : ${k} = ${q}.`); },
      ({ int }) => { const [u, v] = till(() => [int(1, 9), int(2, 15)], (a, b) => a < b && (a + b) % 2 === 0); const m = int(0, 1) ? 1 : 10; return F('Gewinnschwellen: Gewinn gleich null', [`-x^{2}+${(u + v) * m}x-${u * v * m * m}=0`, `x_{1}=[[${u * m}]],\\quad x_{2}=[[${v * m}]]`], `Mal −1, dann x = ${(u + v) * m / 2} ± √${((v - u) * m / 2) ** 2} = ${(u + v) * m / 2} ± ${(v - u) * m / 2}.`, ANY); },
      ({ int }) => { const k = int(2, 5), s = int(2, 9) * 2, q = int(2, 30); return F('Mach x² frei', [`-${k}x^{2}+${k * s}x-${k * q}=0`, `x^{2}-[[${s}]]x+[[${q}]]=0`], `Alles durch −${k}, jedes Vorzeichen dreht sich: ${s} und ${q}.`); },
      ({ int, pick }) => { const [d, k] = pick(DEC), p = int(2, 9), c = int(2, 20) * 5; return F('Mach x² frei', [`${N(d)}x^{2}+${p}x-${c}=0`, `x^{2}+[[${p * k}]]x-[[${c * k}]]=0`], `Durch ${f(d)} ist mal ${k}: ${p}·${k} = ${p * k} und ${c}·${k} = ${c * k}.`); },
    ]] },

  { id: 'gl-wurzel-e', group: 'gleichungen', title: 'Gleichungen mit Wurzel, e und ln', rule: 'Wurzel weg: quadrieren. e weg: ln. ln weg: e hoch beide Seiten', tip: 'Erst die Wurzel oder das e allein stellen, dann erst umkehren.', ex: '3·√x = 12, also √x = 4, also x = 16', sec: 12, types: ['lagrange', 'produktions_gewinnmax', 'umkehrfunktion_eigenschaften', 'extrema_1var'], levels: [
    [
      ({ int }) => { const a = int(2, 15); return F('Löse nach x auf', [`\\sqrt{x}=${a}`, `x=[[${a * a}]]`], `Quadrieren: ${a}² = ${a * a}.`); },
      ({ int }) => { const k = int(2, 5), a = int(2, 9); return F('Löse nach x auf', [`e^{${k}x}=e^{${k * a}}`, `x=[[${a}]]`], `Exponenten gleich setzen: ${k}x = ${k * a}, also ${a}.`); },
      ({ int }) => { const a = int(2, 12), k = int(1, 5), s = int(0, 1); return F('Löse nach x auf', [`${c1(k)}e^{x${s ? '-' : '+'}${a}}=${k}`, `x=[[${s ? a : -a}]]`], `e hoch 0 ist 1, also x ${s ? '−' : '+'} ${a} = 0.`); },
    ], [
      ({ int }) => { const a = int(2, 9), b = int(1, 12), s = int(0, 1); return F('Löse nach x auf', [`\\sqrt{x${s ? '-' : '+'}${b}}=${a}`, `x=[[${s ? a * a + b : a * a - b}]]`], `Quadrieren: x ${s ? '−' : '+'} ${b} = ${a * a}, also x = ${f(s ? a * a + b : a * a - b)}.`); },
      ({ int }) => { const a = int(2, 9), k = int(2, 9); return F('Löse nach x auf', [`${k}\\sqrt{x}=${k * a}`, `x=[[${a * a}]]`], `Erst durch ${k}: √x = ${a}, dann quadrieren: ${a * a}.`); },
      ({ int }) => { const a = int(2, 9), k = int(2, 7), c = int(2, 9); return F('Löse nach x auf', [`${c}e^{${k}x-${k * a}}=${c}`, `x=[[${a}]]`], `Durch ${c} bleibt 1, also Exponent null: ${k}x = ${k * a}.`); },
      ({ int }) => { const a = int(2, 9), b = int(1, 6); return F('Löse nach x auf', [`\\ln(x-${a})=${b > 1 ? `\\ln(${b})` : 0}`, `x=[[${a + b}]]`], `${b > 1 ? 'ln auf beiden Seiten weg' : '0 = ln(1)'}, also x − ${a} = ${b} und x = ${a + b}.`); },
    ], [
      ({ int }) => { const a = int(2, 10), k = int(2, 9); return F('Löse nach x auf', [`\\frac{${a * k}}{\\sqrt{x}}=${k}`, `x=[[${a * a}]]`], `√x = ${a * k} : ${k} = ${a}, dann quadrieren: ${a * a}.`); },
      ({ int }) => { const a = int(2, 10), k = int(2, 9); return F('Ableitung gleich null', [`${k}-\\frac{${a * k}}{\\sqrt{x}}=0`, `x=[[${a * a}]]`], `${k}·√x = ${a * k}, also √x = ${a} und x = ${a * a}.`); },
      ({ int }) => { const a = int(2, 9), k = int(2, 9); return F('Löse nach x auf', [`${a * k}x^{-\\frac{1}{2}}=${k}`, `x=[[${a * a}]]`], `Das ist ${a * k}/√x = ${k}, also √x = ${a}.`); },
      ({ int }) => { const b = int(2, 9), x = int(1, 12); return F('Löse nach x auf', [`(${b * x}-${b}x)${DOT}e^{-0{,}5x}=0`, `x=[[${x}]]`], `e hoch etwas ist nie null, also ${b}x = ${b * x}.`); },
      ({ int }) => { const c = int(2, 30), k = int(2, 9); return F('Löse nach x auf', [`e^{${k}x}-${c}=0`, `x=\\frac{\\ln(${c})}{[[${k}]]}`], `e^(${k}x) = ${c}, ln auf beiden Seiten: ${k}x = ln(${c}).`); },
    ]] },

  { id: 'gl-zwei', group: 'gleichungen', title: 'Zwei Gleichungen mit zwei Unbekannten', rule: 'Eine Gleichung nach x oder y umstellen und in die andere einsetzen', tip: 'Am Ende beide Zahlen in beide Gleichungen einsetzen.', ex: 'x + y = 10 und x − y = 4: 2x = 14, also x = 7 und y = 3', sec: 20, types: ['gewinnmax_multivar', 'lagrange', 'lgs_inverse', 'input_output'], levels: [
    [
      ({ int }) => { const [x, y] = till(() => [int(2, 12), int(1, 11)], (a, b) => a > b); return F('Finde x und y', [`x+y=${x + y}`, `x-y=${x - y}`, `x=[[${x}]],\\quad y=[[${y}]]`], `Beide addieren: 2x = ${2 * x}, also x = ${x}. Dann y = ${x + y} − ${x} = ${y}.`); },
      ({ int }) => { const k = int(2, 5), x = int(2, 9); return F('Finde x und y', [`y=${k}x`, `x+y=${(k + 1) * x}`, `x=[[${x}]],\\quad y=[[${k * x}]]`], `Einsetzen: ${k + 1}x = ${(k + 1) * x}, also x = ${x} und y = ${k}·${x} = ${k * x}.`); },
    ], [
      ({ int }) => { const a = int(2, 5), x = int(2, 9), y = int(1, 9); return F('Finde x und y', [`${a}x+y=${a * x + y}`, `x+y=${x + y}`, `x=[[${x}]],\\quad y=[[${y}]]`], `Abziehen: ${T(c1(a - 1) + 'x')} = ${(a - 1) * x}, also x = ${x}. Dann y = ${x + y} − ${x} = ${y}.`); },
      ({ int }) => { const k = int(2, 4), b = int(2, 5), c = int(1, 9), x = int(1, 6), y = k * x + c; return F('Finde x und y', [`y=${k}x+${c}`, `${b}x+y=${b * x + y}`, `x=[[${x}]],\\quad y=[[${y}]]`], `Einsetzen: ${b + k}x + ${c} = ${b * x + y}, also x = ${x}. Dann y = ${k}·${x} + ${c} = ${y}.`); },
      ({ int }) => { const a = int(2, 4), b = int(2, 4), [x, y] = till(() => [int(1, 7), int(1, 7)], (u, v) => u !== v); return F('Finde x und y', [`${a}x+${b}y=${a * x + b * y}`, `x-y=${x - y}`, `x=[[${x}]],\\quad y=[[${y}]]`], `x = y ${x < y ? '−' : '+'} ${Math.abs(x - y)} einsetzen: ${a + b}y = ${(a + b) * y}, also y = ${y} und x = ${x}.`); },
    ], [
      ({ int }) => { const a = int(2, 5) * 2, x = int(2, 9), y = int(2, 9), b = int(1, 2); return F('Beide Ableitungen gleich null', [`${a * x + b * y}-${a}x-${c1(b)}y=0`, `${b * x + 2 * y}-${c1(b)}x-2y=0`, `x=[[${x}]],\\quad y=[[${y}]]`], `Probe: ${a}·${x}${b > 1 ? ` + ${b}·${y}` : ` + ${y}`} = ${a * x + b * y} und ${b > 1 ? `${b}·${x}` : x} + 2·${y} = ${b * x + 2 * y}.`); },
      ({ int }) => { const k = int(2, 5), p = int(2, 5), q = int(1, 4), x = int(2, 9) * 2; return F('In die Nebenbedingung einsetzen', [`y=${k}x`, `${p}x+${c1(q)}y=${(p + q * k) * x}`, `x=[[${x}]],\\quad y=[[${k * x}]]`], `${p}x + ${q * k}x = ${p + q * k}x = ${(p + q * k) * x}, also x = ${x} und y = ${k}·${x} = ${k * x}.`); },
      ({ int }) => { const x = int(2, 9) * 5, y = int(2, 9) * 5, a = int(2, 4); return F('Finde x und y', [`x+y=${x + y}`, `${a}x+y=${a * x + y}`, `x=[[${x}]],\\quad y=[[${y}]]`], `Abziehen: ${T(c1(a - 1) + 'x')} = ${(a - 1) * x}, also x = ${x}. Dann y = ${x + y} − ${x} = ${y}.`); },
    ]] },

  { id: 'def-bereich', group: 'gleichungen', title: 'Definitionsbereich und Ungleichung', rule: 'Nenner ≠ 0, unter der Wurzel ≥ 0, im ln > 0', tip: 'Mal oder durch eine negative Zahl dreht das Zeichen um: aus < wird >.', ex: '−2x < 10, also x > −5', sec: 10, types: ['kurvendiskussion_lücken', 'kurvendiskussion', 'umkehrfunktion_eigenschaften', 'marktgleichgewicht_erloes'], levels: [
    [
      ({ int }) => { const a = int(1, 15), s = int(0, 1); return F('Welches x ist verboten?', [`f(x)=\\frac{1}{x${s ? '-' : '+'}${a}}`, `x\\ne [[${s ? a : -a}]]`], `Der Nenner darf nicht null sein: x ${s ? '−' : '+'} ${a} = 0 bei ${s ? '' : '−'}${a}.`); },
      ({ int }) => { const a = int(1, 15), s = int(0, 1); return F('Welche x sind erlaubt?', [`f(x)=\\sqrt{x${s ? '-' : '+'}${a}}`, `x\\ge [[${s ? a : -a}]]`], `Unter der Wurzel mindestens null: x ${s ? '−' : '+'} ${a} ≥ 0.`); },
      ({ int }) => { const a = int(1, 15), s = int(0, 1); return F('Welche x sind erlaubt?', [`f(x)=\\ln(x${s ? '-' : '+'}${a})`, `x>[[${s ? a : -a}]]`], `Im ln größer als null: x ${s ? '−' : '+'} ${a} > 0.`); },
    ], [
      ({ int }) => { const k = int(2, 6), a = int(1, 9), s = int(0, 1); return F('Welches x ist verboten?', [`f(x)=\\frac{${int(1, 9)}}{${k}x${s ? '-' : '+'}${k * a}}`, `x\\ne [[${s ? a : -a}]]`], `${k}x ${s ? '−' : '+'} ${k * a} = 0 bei x = ${s ? '' : '−'}${a}.`); },
      ({ int }) => { const k = int(2, 6), a = int(1, 9); return F('Welche x sind erlaubt?', [`f(x)=\\sqrt{${k * a}-${k}x}`, `x\\le [[${a}]]`], `${k * a} − ${k}x ≥ 0, also ${k * a} ≥ ${k}x und x ≤ ${a}.`); },
      ({ int }) => { const k = int(2, 6), a = int(1, 9), s = int(0, 1); return F('Welche x sind erlaubt?', [`f(x)=\\ln(${k}x${s ? '-' : '+'}${k * a})`, `x>[[${s ? a : -a}]]`], `${k}x > ${s ? '' : '−'}${k * a}, durch ${k}: x > ${s ? '' : '−'}${a}.`); },
      ({ int }) => { const k = int(2, 9), a = int(1, 9); return C('Löse die Ungleichung', [`-${k}x<${k * a}`, '?'], `x>-${a}`, [`x<-${a}`, `x>${a}`, `x<${a}`], `Durch −${k} teilen dreht das Zeichen um: x > −${a}.`); },
    ], [
      ({ int }) => { const a = int(1, 12), b = int(1, 9); return F('Beide Definitionslücken', [`f(x)=\\frac{x+${a === b ? a + 1 : b}}{x^{2}-${a * a}}`, `x\\ne [[${a}]],\\quad x\\ne [[${-a}]]`], `x² = ${a * a} gilt für ${a} und für −${a}.`, ANY); },
      ({ int }) => { const b = int(2, 9), x = int(3, 25); return F('Der Preis muss positiv bleiben', [`${b * x}-${b}x\\ge 0`, `x\\le [[${x}]]`], `${b * x} ≥ ${b}x, durch ${b}: x ≤ ${x}.`); },
      ({ int }) => { const a = int(1, 15), k = int(1, 4); return F('Beide Definitionslücken', [`f(x)=\\frac{${int(2, 9)}}{${c1(k)}x^{2}-${c1(k * a)}x}`, `x\\ne [[0]],\\quad x\\ne [[${a}]]`], `Ausklammern: ${T(c1(k) + 'x')}·(x − ${a}) = 0 bei 0 und ${a}.`, ANY); },
      ({ int }) => { const d = int(1, 6) * 5, x = int(2, 20), Fk = d * x; return F('Ab wann gibt es Gewinn?', [`${d}x-${Fk}>0`, `x>[[${x}]]`], `${d}x > ${Fk}, durch ${d}: x > ${x}.`); },
      ({ int }) => { const b = int(2, 9), x = int(2, 20); return C('Wann ist das negativ?', [`${b * x}-${b}x<0`, '?'], `x>${x}`, [`x<${x}`, `x>-${x}`, `x<-${x}`], `${b * x} < ${b}x, durch ${b}: ${x} < x.`); },
    ]] },

  /* ==================== Ableiten ==================== */
  { id: 'abl-potenz', group: 'ableiten', title: 'Potenzregel', rule: 'f(x) = xⁿ, dann f\'(x) = n·x^(n − 1)', tip: 'Exponent als Faktor nach vorn, dann oben eins weniger. Beides.', ex: 'f(x) = 5x³, f\'(x) = 15x²', sec: 7, types: ['ableitungen', 'extrema_1var', 'kurvendiskussion', 'grenzfunktion', 'gewinnmax_multivar'], levels: [
    [
      ({ int }) => { const n = int(3, 12); return F('Leite ab', [`f(x)=x^{${n}}`, `f'(x)=[[${n}]]x^{[[${n - 1}]]}`], `Die ${n} nach vorn, oben ${n} − 1 = ${n - 1}.`); },
      ({ int }) => { const a = int(2, 9), n = int(3, 5); return F('Leite ab', [`f(x)=${a}x^{${n}}`, `f'(x)=[[${a * n}]]x^{[[${n - 1}]]}`], `${a}·${n} = ${a * n}, oben ${n} − 1 = ${n - 1}.`); },
      ({ int }) => { const a = int(1, 15), s = int(0, 2); return s ? F('Leite ab', [`f(x)=${c1(a)}x^{2}`, `f'(x)=[[${2 * a}]]x`], `${a > 1 ? `${a}·2 = ${2 * a}` : 'Die 2 kommt nach vorn'}, aus x² wird x.`) : F('Leite ab', [`f(x)=${a + 1}x`, `f'(x)=[[${a + 1}]]`], `x abgeleitet ist 1, es bleibt ${a + 1}.`); },
    ], [
      ({ int }) => { const a = int(-9, -2), n = int(2, 6); return F('Leite ab', [`f(x)=${a}x^{${n}}`, `f'(x)=[[${a * n}]]${X(n - 1)}`], `−${-a}·${n} = −${-a * n}, das Minus bleibt.`); },
      ({ int }) => { const n = int(3, 7), a = int(2, 7); return F('Welche Funktion war es?', [`f'(x)=${a * n}x^{${n - 1}}`, `f(x)=[[${a}]]x^{${n}}`], `Rückwärts: ${a * n} : ${n} = ${a}.`); },
      ({ int }) => { const [k, n] = till(() => [int(1, 5), int(3, 7)], co); return F('Leite ab', [`f(x)=\\frac{${k}}{${n}}x^{${n}}`, `f'(x)=${c1(k)}x^{[[${n - 1}]]}`], `${n} mal ${k}/${n} ist ${k}, oben ${n} − 1 = ${n - 1}.`); },
      ({ pick }) => { const [a, n] = till(() => [pick([0.5, 0.1, 0.2, 1.5, 2.5, 0.25]), pick([2, 3, 4])], (x, y) => x * y !== 1); return F('Leite ab', [`f(x)=${N(a)}x^{${n}}`, `f'(x)=[[${rd(a * n)}]]${X(n - 1)}`], `${f(a)}·${n} = ${f(a * n)}, oben ${n} − 1 = ${n - 1}.`); },
      ({ int }) => { const [a, n] = [int(2, 9), int(3, 6)]; return C('Leite ab', [`f(x)=${a}x^{${n}}`, `f'(x)=?`], `${a * n}x^{${n - 1}}`, [`${a * n}x^{${n}}`, `${a}x^{${n - 1}}`, `${a + n}x^{${n - 1}}`], `${a}·${n} = ${a * n} und oben eins weniger: ${n - 1}.`); },
    ], [
      ({ int, pick }) => { const [a, n] = till(() => [pick([0.5, 0.2, 0.1, 1.5, 2, 3, 4]), pick([2, 3])], (x, y) => x * y !== 1), Fk = int(1, 9) * 100; return F('Grenzkosten: leite ab', [`K(x)=${N(a)}x^{${n}}+${Fk}`, `K'(x)=[[${rd(a * n)}]]${X(n - 1)}`], `${f(a)}·${n} = ${f(a * n)}, oben ${n} − 1 = ${n - 1}. Die ${Fk} fällt weg.`); },
      ({ int }) => { const a = int(1, 9), n = int(3, 5); return F('Leite zweimal ab', [`f(x)=${c1(a)}x^{${n}}`, `f''(x)=[[${a * n * (n - 1)}]]${X(n - 2)}`], `Erst ${T(`${a * n}x^{${n - 1}}`)}, dann ${a * n}·${n - 1} = ${a * n * (n - 1)}.`); },
      ({ int }) => { const b = int(1, 15), v = int(0, 1) ? 'p' : 'x'; return F('Leite ab', [`E(${v})=-${c1(b)}${v}^{2}`, `E'(${v})=[[${-2 * b}]]${v}`], `−${b}·2 = −${2 * b}, aus ${v}² wird ${v}.`); },
      ({ int }) => { const a = int(2, 9), n = int(2, 5), x = int(1, 2); return F('Leite nach t ab', [`U(t)=${a}t^{${n}}+${x * 100}`, `U'(t)=[[${a * n}]]${X(n - 1, 't')}`], `${a}·${n} = ${a * n}, die Zahl ${x * 100} fällt weg.`); },
    ]] },

  { id: 'abl-summe', group: 'ableiten', title: 'Summen ableiten', rule: 'Jeden Summanden einzeln ableiten. Zahl mit x: Zahl bleibt. Zahl allein: 0', tip: 'Fixkosten fallen beim Ableiten weg.', ex: 'f(x) = 3x² − 5x + 7, f\'(x) = 6x − 5', sec: 10, types: ['ableitungen', 'extrema_1var', 'gewinnzone', 'betriebsminimum_optimum', 'wendepunkt', 'kurvendiskussion'], levels: [
    [
      ({ int }) => { const a = int(2, 9), b = int(2, 15), c = int(1, 20); return F('Leite ab', [`f(x)=${a}x^{2}+${b}x+${c}`, `f'(x)=[[${2 * a}]]x+[[${b}]]`], `${a}·2 = ${2 * a}, aus ${b}x wird ${b}, die ${c} fällt weg.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 15), c = int(1, 20); return F('Leite ab', [`f(x)=${a}x^{2}-${b}x-${c}`, `f'(x)=[[${2 * a}]]x-[[${b}]]`], `${a}·2 = ${2 * a}, aus −${b}x wird −${b}, die ${c} fällt weg.`); },
      ({ int }) => { const a = int(2, 20), b = int(2, 90); return F('Leite ab', [`f(x)=${a}x+${b}`, `f'(x)=[[${a}]]`], `Aus ${a}x wird ${a}, die ${b} fällt weg.`); },
    ], [
      ({ int }) => { const a = int(2, 5), b = int(2, 9), c = int(1, 20); return F('Leite ab', [`f(x)=${a}x^{3}-${b}x^{2}+${c}`, `f'(x)=[[${3 * a}]]x^{2}-[[${2 * b}]]x`], `${a}·3 = ${3 * a}, ${b}·2 = ${2 * b}, die ${c} fällt weg.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 12); return F(GAP, [`f(x)=x^{3}+[[${a}]]x^{2}-${b}x`, `f'(x)=3x^{2}+${2 * a}x-${b}`], `Rückwärts: ${2 * a} : 2 = ${a}.`); },
      ({ int }) => { const a = int(2, 5), n = int(3, 5), b = int(2, 12); return F('Leite ab', [`f(x)=${b}x-${a}x^{${n}}`, `f'(x)=[[${b}]]-[[${a * n}]]x^{[[${n - 1}]]}`], `Aus ${b}x wird ${b}. ${a}·${n} = ${a * n}, oben ${n - 1}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), c = int(2, 30); return C('Leite ab', [`f(x)=${a}x^{2}+${b}x+${c}`, `f'(x)=?`], `${2 * a}x+${b}`, [`${2 * a}x+${b + c}`, `${2 * a}x+${b}x`, `${a}x+${b}`], `Aus ${b}x wird ${b}, die Zahl ${c} allein wird 0.`); },
    ], [
      ({ int }) => { const b = int(3, 15), c = int(10, 90), Fk = int(2, 40) * 10; return F('Grenzkosten: leite ab', [`K(x)=x^{3}-${b}x^{2}+${c}x+${Fk}`, `K'(x)=3x^{2}-[[${2 * b}]]x+[[${c}]]`], `${b}·2 = ${2 * b}, aus ${c}x wird ${c}, die Fixkosten ${Fk} fallen weg.`); },
      ({ int }) => { const b = int(1, 9), A = int(4, 20) * 10, Fk = int(2, 40) * 10; return F('Grenzgewinn: leite ab', [`G(x)=-${c1(b)}x^{2}+${A}x-${Fk}`, `G'(x)=[[${-2 * b}]]x+[[${A}]]`], `−${b}·2 = −${2 * b}, aus ${A}x wird ${A}, die ${Fk} fällt weg.`); },
      ({ int }) => { const b = int(3, 15), c = int(10, 90), Fk = int(2, 40) * 10; return F('Leite zweimal ab', [`K(x)=x^{3}-${b}x^{2}+${c}x+${Fk}`, `K''(x)=[[6]]x-[[${2 * b}]]`], `Erst 3x² − ${2 * b}x + ${c}, dann 6x − ${2 * b}.`); },
      ({ int, pick }) => { const a = pick([0.2, 0.1, 0.25, 1.5]), b = int(2, 40), Fk = int(2, 40) * 10; return F('Grenzkosten: leite ab', [`K(x)=${N(a)}x^{2}+${b}x+${Fk}`, `K'(x)=[[${2 * a}]]x+[[${b}]]`], `${f(a)}·2 = ${f(2 * a)}, aus ${b}x wird ${b}, die ${Fk} fällt weg.`); },
    ]] },

  { id: 'abl-wurzel', group: 'ableiten', title: 'Wurzeln und Brüche ableiten', rule: 'Umschreiben, ableiten, zurück: (√x)\' = 1/(2·√x) und (1/x)\' = −1/x²', tip: 'Beim Ableiten wird der Exponent kleiner: aus −1 wird −2, aus 1/2 wird −1/2.', ex: 'f(x) = 32·√x, f\'(x) = 16/√x', sec: 12, types: ['ableitungen', 'lagrange', 'produktions_gewinnmax', 'betriebsminimum_optimum'], levels: [
    [
      ({ int }) => { const a = int(2, 20) * 2; return F('Leite ab', [`f(x)=${a}\\sqrt{x}`, `f'(x)=\\frac{[[${a / 2}]]}{\\sqrt{x}}`], `${a}·x^(1/2) wird ${a}·1/2·x^(−1/2), also ${a / 2}/√x.`); },
      ({ int }) => { const a = int(1, 20); return F('Leite ab', [`f(x)=\\frac{${a}}{x}`, `f'(x)=\\frac{[[${-a}]]}{x^{[[2]]}}`], `${T(c1(a) + 'x^{-1}')} wird −${T(c1(a) + 'x^{-2}')}, also −${a}/x².`); },
      ({ int }) => { const n = int(2, 9); return F('Leite ab', [`f(x)=x^{-${n}}`, `f'(x)=[[${-n}]]x^{[[${-n - 1}]]}`], `Die −${n} nach vorn, oben −${n} − 1 = −${n + 1}.`); },
    ], [
      ({ int }) => { const a = int(2, 9), n = int(2, 4); return F('Leite ab', [`f(x)=\\frac{${a}}{x^{${n}}}`, `f'(x)=\\frac{[[${-a * n}]]}{x^{[[${n + 1}]]}}`], `${T(`${a}x^{-${n}}`)} wird ${a}·(−${n})·${T(`x^{-${n + 1}}`)} = −${a * n}/${T(`x^{${n + 1}}`)}.`); },
      ({ int, pick }) => { const [[m, n], k] = till(() => [pick([[3, 2], [5, 2], [1, 3], [2, 3], [4, 3], [1, 4], [3, 4], [1, 2]]), int(1, 6)], ([x], y) => x * y > 1), a = n * k; return F('Leite ab', [`f(x)=${a}x^{\\frac{${m}}{${n}}}`, `f'(x)=[[${a * m / n}]]x^{[[${Q(m - n, n)}]]}`], `${a}·${m}/${n} = ${a * m / n}, oben ${m}/${n} − 1 = ${frac(m - n, n)}.`); },
      ({ int }) => { const a = int(1, 9) * 2; return F(GAP, [`f(x)=[[${2 * a}]]\\sqrt{x}`, `f'(x)=\\frac{${a}}{\\sqrt{x}}`], `Beim Ableiten kommt 1/2 dazu, rückwärts also ${a}·2 = ${2 * a}.`); },
      ({ int }) => { const a = int(2, 15) * 2; return C('Leite ab', [`f(x)=${a}\\sqrt{x}`, `f'(x)=?`], `\\frac{${a / 2}}{\\sqrt{x}}`, [`${a / 2}\\sqrt{x}`, `-\\frac{${a / 2}}{\\sqrt{x}}`, `\\frac{${a}}{\\sqrt{x}}`], `${a}·1/2 = ${a / 2}. Oben 1/2 − 1 = −1/2, das x geht in den Nenner.`); },
    ], [
      ({ int }) => { const a = int(1, 9), Fk = int(2, 40) * 10, b = int(2, 30); return F('Stückkosten ableiten', [`k(x)=${c1(a)}x+${b}+\\frac{${Fk}}{x}`, `k'(x)=${a}-\\frac{[[${Fk}]]}{x^{[[2]]}}`], `${Fk}x⁻¹ wird −${Fk}x⁻². Die ${b} fällt weg.`); },
      ({ int }) => { const a = int(2, 25) * 2, c = int(2, 12); return F('Leite nach r ab', [`G(r)=${a}\\sqrt{r}-${c}r`, `G'(r)=\\frac{[[${a / 2}]]}{\\sqrt{r}}-[[${c}]]`], `${a}·1/2 = ${a / 2} über √r, aus ${c}r wird ${c}.`); },
      ({ int }) => { const a = int(2, 25) * 2; return F('Leite ab', [`f(x)=\\frac{${a}}{\\sqrt{x}}`, `f'(x)=[[${-a / 2}]]x^{[[-3/2]]}`], `${a}x^(−1/2): ${a}·(−1/2) = −${a / 2}, oben −1/2 − 1 = −3/2.`); },
      ({ int }) => { const a = int(2, 15) * 2, b = int(1, 9) * 2; return F('Leite nach r ab', [`x(r)=${a}r^{\\frac{1}{2}}+${b}`, `x'(r)=[[${a / 2}]]r^{[[-1/2]]}`], `${a}·1/2 = ${a / 2}, oben 1/2 − 1 = −1/2.`); },
    ]] },

  { id: 'abl-e-ln', group: 'ableiten', title: 'e und ln ableiten', rule: '(eˣ)\' = eˣ, (e^(kx))\' = k·e^(kx), (ln(x))\' = 1/x', tip: 'Der Exponent von e bleibt genau so stehen. Nie eins weniger.', ex: 'f(x) = 4·e^(−2x), f\'(x) = −8·e^(−2x)', sec: 8, types: ['ableitungen', 'elastizitaet', 'marktgleichgewicht_erloes', 'extrema_1var'], levels: [
    [
      ({ int }) => { const a = int(2, 20), b = int(2, 9); return F('Leite ab', [`f(x)=${a}e^{x}+${b}x`, `f'(x)=[[${a}]]e^{x}+[[${b}]]`], `eˣ bleibt eˣ, aus ${b}x wird ${b}.`); },
      ({ int }) => { const a = int(2, 30); return F('Leite ab', [`f(x)=${a}\\ln(x)`, `f'(x)=\\frac{[[${a}]]}{x}`], `ln(x) wird 1/x, mal ${a} gibt ${a}/x.`); },
      ({ int }) => { const k = int(2, 12), s = int(0, 1); return F('Leite ab', [`f(x)=e^{${s ? -k : k}x}`, `f'(x)=[[${s ? -k : k}]]e^{${s ? -k : k}x}`], `Die Zahl vor x kommt als Faktor nach vorn: ${s ? '−' : ''}${k}.`); },
    ], [
      ({ int }) => { const a = int(2, 9), k = int(2, 7); return F('Leite ab', [`f(x)=${a}e^{-${k}x}`, `f'(x)=[[${-a * k}]]e^{-${k}x}`], `${a}·(−${k}) = −${a * k}, der Exponent bleibt.`); },
      ({ int }) => { const a = int(2, 9), k = int(2, 7); return F(GAP, [`f(x)=[[${a}]]e^{${k}x}`, `f'(x)=${a * k}e^{${k}x}`], `Rückwärts: ${a * k} : ${k} = ${a}.`); },
      ({ int }) => { const a = int(1, 9), k = int(2, 9); return F('Leite ab', [`f(x)=${c1(a)}\\ln(${k}x)`, `f'(x)=\\frac{[[${a}]]}{x}`], `ln(${k}x) = ln(${k}) + ln(x). ln(${k}) ist nur eine Zahl und fällt weg.`); },
      ({ int }) => { const a = int(2, 9), k = int(3, 7); return C('Leite ab', [`f(x)=${a}e^{${k}x}`, `f'(x)=?`], `${a * k}e^{${k}x}`, [`${a}e^{${k}x}`, `${a * k}x${DOT}e^{${k}x}`, `${a * k}e^{${k - 1}x}`], `Der Exponent bleibt, davor ${a}·${k} = ${a * k}.`); },
    ], [
      ({ int, pick }) => { const A = int(2, 20) * 10, k = pick([0.1, 0.2, 0.5]); return F('Nachfrage nach p ableiten', [`x(p)=${A}e^{-${N(k)}p}`, `x'(p)=[[${-A * k}]]e^{-${N(k)}p}`], `${A}·(−${f(k)}) = −${A * k}, der Exponent bleibt.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 40); return F('Leite ab', [`f(x)=${a}x+${b}\\ln(x)`, `f'(x)=[[${a}]]+\\frac{[[${b}]]}{x}`], `Aus ${a}x wird ${a}, aus ${b}·ln(x) wird ${b}/x.`); },
      ({ int, pick }) => { const A = int(1, 9) * 100, [B, k] = till(() => [int(1, 9) * 10, pick([0.1, 0.2, 0.5, 2])], (x, y) => x * y !== 1); return F('Leite nach t ab', [`U(t)=${A}-${B}e^{-${N(k)}t}`, `U'(t)=[[${B * k}]]e^{-${N(k)}t}`], `−${B}·(−${f(k)}) = ${f(B * k)}, die ${A} fällt weg.`); },
      ({ int }) => { const a = int(1, 9), k = int(2, 5); return F('Leite zweimal ab', [`f(x)=${c1(a)}e^{-${k}x}`, `f''(x)=[[${a * k * k}]]e^{-${k}x}`], `Zweimal mal −${k}: ${a}·(−${k})·(−${k}) = ${a * k * k}.`); },
    ]] },

  { id: 'abl-kette', group: 'ableiten', title: 'Kettenregel', rule: 'Außen ableiten, innen stehen lassen, mal innere Ableitung', tip: 'Der Faktor ist die Ableitung der Klammer, nicht die Klammer selbst.', ex: 'f(x) = (2x + 1)³, f\'(x) = 3·(2x + 1)²·2 = 6·(2x + 1)²', sec: 13, types: ['ableitungen', 'elastizitaet', 'extrema_1var', 'beweise_ableitungsregeln', 'marktgleichgewicht_erloes'], levels: [
    [
      ({ int }) => { const a = int(1, 9), n = int(3, 8); return F('Leite ab', [`f(x)=(x+${a})^{${n}}`, `f'(x)=[[${n}]](x+${a})^{[[${n - 1}]]}`], `Die ${n} nach vorn, oben ${n - 1}. Innen abgeleitet ist 1.`); },
      ({ int }) => { const k = int(2, 5), b = int(1, 9), n = int(3, 5); return F('Leite ab', [`f(x)=(${k}x+${b})^{${n}}`, `f'(x)=[[${n * k}]](${k}x+${b})^{${n - 1}}`], `Außen ${n}, innen ${k}x + ${b} abgeleitet ${k}: ${n}·${k} = ${n * k}.`); },
      ({ int }) => { const k = int(2, 9), b = int(1, 9), s = int(0, 1); return F('Leite ab', [`f(x)=e^{${s ? -k : k}x+${b}}`, `f'(x)=[[${s ? -k : k}]]e^{${s ? -k : k}x+${b}}`], `Der Exponent abgeleitet ist ${s ? '−' : ''}${k}, e hoch alles bleibt.`); },
    ], [
      ({ int }) => { const b = int(1, 9), n = int(2, 5); return F('Leite ab', [`f(x)=(x^{2}+${b})^{${n}}`, `f'(x)=[[${2 * n}]]x(x^{2}+${b})${n > 2 ? `^{${n - 1}}` : ''}`], `Außen ${n}, innen x² abgeleitet 2x: ${n}·2x = ${2 * n}x.`); },
      ({ int }) => { const a = int(1, 7), s = int(0, 1); return F('Leite ab', [`f(x)=e^{${c1(s ? -a : a)}x^{2}}`, `f'(x)=[[${s ? -2 * a : 2 * a}]]x${DOT}e^{${c1(s ? -a : a)}x^{2}}`], `Exponent ${T(`${c1(s ? -a : a)}x^{2}`)} abgeleitet: ${s ? '−' : ''}${2 * a}x.`); },
      ({ int }) => { const a = int(1, 5), b = int(1, 9); return F('Leite ab', [`f(x)=\\ln(${c1(a)}x^{2}+${b})`, `f'(x)=\\frac{[[${2 * a}]]x}{${c1(a)}x^{2}+${b}}`], `ln gibt 1 durch die Klammer, mal innen ${2 * a}x.`); },
      ({ int }) => { const k = int(1, 8) * 2, b = int(1, 9); return F('Leite ab', [`f(x)=\\sqrt{${k}x+${b}}`, `f'(x)=\\frac{[[${k / 2}]]}{\\sqrt{${k}x+${b}}}`], `1/2 von außen mal ${k} von innen: ${k / 2}.`); },
      ({ int }) => { const k = int(2, 5), b = int(1, 9), n = int(3, 5); return C('Leite ab', [`f(x)=(${k}x+${b})^{${n}}`, `f'(x)=?`], `${n * k}(${k}x+${b})^{${n - 1}}`, [`${n}(${k}x+${b})^{${n - 1}}`, `${n * k}(${k}x+${b})^{${n}}`, `${n}${DOT}${k}^{${n - 1}}`], `${n} mal innere Ableitung ${k} ist ${n * k}. Die Klammer bleibt, oben ${n - 1}.`); },
    ], [
      ({ int }) => { const A = int(2, 20), n = int(2, 20); return F('Leite nach t ab', [`U(t)=${A}e^{-(t-${n})^{2}}`, `U'(t)=[[${-2 * A}]](t-${n})e^{-(t-${n})^{2}}`], `Exponent abgeleitet: −2·(t − ${n}). Mal ${A} gibt −${2 * A}.`); },
      ({ int }) => { const A = int(2, 9), a = int(1, 6); return F('Nachfrage nach p ableiten', [`x(p)=${A}e^{-${c1(a)}p^{2}}`, `x'(p)=[[${-2 * a * A}]]p${DOT}e^{-${c1(a)}p^{2}}`], `Exponent abgeleitet: −${2 * a}p. Mal ${A} gibt −${2 * a * A}p.`); },
      ({ int }) => { const k = int(2, 5), b = int(2, 9), n = int(3, 5); return F('Leite ab', [`f(x)=(${b}-${k}x)^{${n}}`, `f'(x)=[[${-n * k}]](${b}-${k}x)^{${n - 1}}`], `Innen abgeleitet −${k}: ${n}·(−${k}) = −${n * k}.`); },
      ({ int }) => { const k = int(2, 9), b = int(1, 9) * 10, s = int(0, 1); return F('Leite ab', [`f(x)=\\ln(${b}${s ? '-' : '+'}${k}x)`, `f'(x)=\\frac{[[${s ? -k : k}]]}{${b}${s ? '-' : '+'}${k}x}`], `1 durch die Klammer, mal innere Ableitung ${s ? '−' : ''}${k}.`); },
      ({ int, pick }) => { const [c, A] = till(() => [pick([2, 4, 5]), int(1, 12) * 5], (x, y) => x !== y && (2 * y) % x === 0); return F('Nachfrage nach p ableiten', [`x(p)=${A}e^{-\\frac{p}{${c}}}`, `x'(p)=[[${-A / c}]]e^{-\\frac{p}{${c}}}`], `Exponent abgeleitet: −1/${c}. Mal ${A} gibt ${f(-A / c)}.`); },
    ]] },

  { id: 'abl-produkt', group: 'ableiten', title: 'Produktregel', rule: '(u·v)\' = u\'·v + u·v\'', tip: 'Nicht einfach beide ableiten und malnehmen.', ex: 'f(x) = x·eˣ, f\'(x) = 1·eˣ + x·eˣ = (1 + x)·eˣ', sec: 15, types: ['ableitungen', 'extrema_1var', 'beweise_ableitungsregeln', 'marktgleichgewicht_erloes'], levels: [
    [
      ({ int }) => { const n = int(3, 6), a = int(1, 5); return F('Leite ab', [`f(x)=${c1(a)}x^{${n}}${DOT}e^{x}`, `f'(x)=([[${a * n}]]x^{${n - 1}}+${c1(a)}x^{${n}})${DOT}e^{x}`], `Erster Teil abgeleitet: ${T(`${a * n}x^{${n - 1}}`)}. eˣ bleibt eˣ.`); },
      ({ int }) => { const a = int(2, 15); return F('Leite ab', [`f(x)=${a}x${DOT}e^{x}`, `f'(x)=([[${a}]]+[[${a}]]x)${DOT}e^{x}`], `u'·v = ${a}·eˣ und u·v' = ${a}x·eˣ.`); },
      ({ int }) => { const a = int(1, 15); return F('Leite ab', [`f(x)=(x+${a})${DOT}e^{x}`, `f'(x)=(x+[[${a + 1}]])${DOT}e^{x}`], `1·eˣ + (x + ${a})·eˣ, zusammen ${a} + 1 = ${a + 1}.`); },
      ({ int }) => { const a = int(2, 15); return F('Leite ab', [`f(x)=${a}x${DOT}\\ln(x)`, `f'(x)=${a}\\ln(x)+[[${a}]]`], `${a}·ln(x) + ${a}x·1/x, das x kürzt sich: ${a}.`); },
    ], [
      ({ int }) => { const k = int(2, 9), s = int(0, 1); return F('Leite ab', [`f(x)=x${DOT}e^{${s ? -k : k}x}`, `f'(x)=(1${s ? '-' : '+'}[[${k}]]x)${DOT}e^{${s ? -k : k}x}`], `1·e hoch, plus x mal ${s ? '−' : ''}${k}·e hoch.`); },
      ({ int }) => { const n = int(2, 5), a = int(1, 5); return F('Leite ab', [`f(x)=${c1(a)}x^{${n}}${DOT}\\ln(x)`, `f'(x)=[[${a * n}]]${X(n - 1)}${DOT}\\ln(x)+${c1(a)}${X(n - 1)}`], `u' = ${T(`${a * n}${X(n - 1)}`)}. Der zweite Teil ist ${T(`${c1(a)}x^{${n}}`)}·1/x.`); },
      ({ int }) => { const a = int(2, 9), b = int(1, 9); return F('Leite ab', [`f(x)=(${a}x+${b})${DOT}e^{x}`, `f'(x)=(${a}x+[[${a + b}]])${DOT}e^{x}`], `${a}·eˣ + (${a}x + ${b})·eˣ, zusammen ${a} + ${b} = ${a + b}.`); },
      ({ int }) => { const a = int(2, 9); return C('Leite ab', [`f(x)=${a}x^{2}${DOT}e^{x}`, `f'(x)=?`], `(${2 * a}x+${a}x^{2})${DOT}e^{x}`, [`${2 * a}x${DOT}e^{x}`, `(${2 * a}x-${a}x^{2})${DOT}e^{x}`, `(${2 * a}+${a}x^{2})${DOT}e^{x}`], `u'·v = ${2 * a}x·eˣ, dazu u·v' = ${a}x²·eˣ.`); },
    ], [
      ({ pick }) => { const [k, A] = till(() => [pick([0.1, 0.2, 0.25, 0.5, 2, 3]), pick([10, 20, 40, 50, 100])], (x, y) => x * y !== 1); return F('Erlös nach p ableiten', [`E(p)=${A}p${DOT}e^{-${N(k)}p}`, `E'(p)=([[${A}]]-[[${rd(A * k)}]]p)${DOT}e^{-${N(k)}p}`], `${A}·e hoch, dazu ${A}p·(−${f(k)}) = −${f(A * k)}p.`); },
      ({ int }) => { const b = int(2, 6), a = int(1, 9) * b; return F('Leite ab', [`f(x)=(${a}-${b}x)${DOT}e^{-x}`, `f'(x)=(${b}x-[[${a + b}]])${DOT}e^{-x}`], `−${b} − (${a} − ${b}x) = ${b}x − ${a + b}.`); },
      ({ int }) => { const n = int(2, 6), a = int(1, 4); return F('Leite ab', [`f(x)=${c1(a)}x^{${n}}${DOT}e^{-x}`, `f'(x)=([[${a * n}]]${X(n - 1)}-${c1(a)}x^{${n}})${DOT}e^{-x}`], `u' = ${T(`${a * n}${X(n - 1)}`)}. e^(−x) gibt den Faktor −1.`); },
      ({ int }) => { const k = int(2, 6), a = int(1, 5); return F('Leite ab', [`f(x)=${c1(a)}x^{2}${DOT}e^{${k}x}`, `f'(x)=([[${2 * a}]]x+[[${a * k}]]x^{2})${DOT}e^{${k}x}`], `u' = ${2 * a}x, und e^(${k}x) gibt den Faktor ${k}${a > 1 ? `: ${a}·${k} = ${a * k}` : ''}.`); },
    ]] },

  { id: 'abl-quotient', group: 'ableiten', title: 'Quotientenregel', rule: '(u/v)\' = (u\'·v − u·v\')/v²', tip: 'Oben steht ein Minus, darum die Reihenfolge nicht tauschen. Um u gehört eine Klammer.', ex: 'f(x) = x/(x + 3), f\'(x) = 3/(x + 3)²', sec: 18, types: ['ableitungen', 'elastizitaet', 'betriebsminimum_optimum', 'grenzwerte', 'beweise_ableitungsregeln'], levels: [
    [
      ({ int }) => { const a = int(1, 7), b = int(2, 9), s = int(0, 1); return F('Leite ab', [`f(x)=\\frac{${c1(a)}x}{x${s ? '-' : '+'}${b}}`, `f'(x)=\\frac{[[${s ? -a * b : a * b}]]}{(x${s ? '-' : '+'}${b})^{2}}`], `Oben: ${a > 1 ? a + '·' : ''}(x ${s ? '−' : '+'} ${b}) − ${T(c1(a) + 'x')} = ${s ? '−' : ''}${a * b}.`); },
      ({ int }) => { const a = int(1, 12), b = int(1, 9); return F('Leite ab', [`f(x)=\\frac{${a}}{x+${b}}`, `f'(x)=\\frac{[[${-a}]]}{(x+${b})^{2}}`], `Oben: 0·(x + ${b}) − ${a}·1 = −${a}.`); },
    ], [
      ({ int }) => { const [a, b, c] = till(() => [int(1, 6), int(1, 9), int(1, 9)], (u, v, w) => u * w !== v); return F('Leite ab', [`f(x)=\\frac{${c1(a)}x+${b}}{x+${c}}`, `f'(x)=\\frac{[[${a * c - b}]]}{(x+${c})^{2}}`], `Oben: ${a > 1 ? a + '·' : ''}(x + ${c}) − (${T(c1(a) + 'x')} + ${b}) = ${a * c} − ${b} = ${f(a * c - b)}.`); },
      ({ int }) => { const c = int(1, 9), s = int(0, 1); return F('Leite ab', [`f(x)=\\frac{x^{2}}{x${s ? '-' : '+'}${c}}`, `f'(x)=\\frac{x^{2}${s ? '-' : '+'}[[${2 * c}]]x}{(x${s ? '-' : '+'}${c})^{2}}`], `Oben: 2x·(x ${s ? '−' : '+'} ${c}) − x² = x² ${s ? '−' : '+'} ${2 * c}x.`); },
      ({ int }) => { const a = int(1, 9), b = int(1, 9); return F('Leite ab', [`f(x)=\\frac{x+${a}}{x-${b}}`, `f'(x)=\\frac{[[${-a - b}]]}{(x-${b})^{2}}`], `Oben: (x − ${b}) − (x + ${a}) = −${b} − ${a} = −${a + b}.`); },
      ({ int }) => { const [a, b, c] = till(() => [int(2, 6), int(1, 9), int(1, 9)], (u, v, w) => u * w !== v); return C('Was steht oben?', [`f(x)=\\frac{${a}x+${b}}{x+${c}}`, `f'(x)=\\frac{?}{(x+${c})^{2}}`], `${a}(x+${c})-(${a}x+${b})`, [`${a}(x+${c})+(${a}x+${b})`, `(${a}x+${b})-${a}(x+${c})`, `${a}(x+${c})`], `Erst u'·v = ${a}·(x + ${c}), dann minus u·v' = ${a}x + ${b}.`); },
    ], [
      ({ int }) => { const [a, b, c, d] = till(() => [int(2, 5), int(1, 6), int(2, 4), int(1, 6)], (u, v, w, z) => u * z + v * w < 60); return F('Leite ab', [`f(x)=\\frac{${a}x-${b}}{${c}x+${d}}`, `f'(x)=\\frac{[[${a * d + b * c}]]}{(${c}x+${d})^{2}}`], `Oben: ${a}·${d} − (−${b})·${c} = ${a * d} + ${b * c} = ${a * d + b * c}, die x fallen weg.`); },
      ({ int }) => { const a = int(1, 5), Fk = int(2, 40) * 5; return F('Stückkosten ableiten', [`k(x)=\\frac{${c1(a)}x^{2}+${Fk}}{x}`, `k'(x)=\\frac{${c1(a)}x^{2}-[[${Fk}]]}{x^{2}}`], `Oben: ${2 * a}x·x − (${T(c1(a) + 'x^{2}')} + ${Fk}) = ${T(c1(a) + 'x^{2}')} − ${Fk}.`); },
      ({ int }) => { const k = int(2, 9); return F('Leite ab', [`f(x)=\\frac{e^{${k}x}}{x}`, `f'(x)=\\frac{([[${k}]]x-1)${DOT}e^{${k}x}}{x^{2}}`], `Oben: ${k}·e^(${k}x)·x − e^(${k}x)·1.`); },
      ({ int }) => { const a = int(2, 20), b = int(1, 9); return F('Leite nach p ab', [`x(p)=\\frac{${a}}{p+${b}}`, `x'(p)=\\frac{[[${-a}]]}{(p+${b})^{2}}`], `Oben: 0·(p + ${b}) − ${a}·1 = −${a}.`); },
    ]] },

  { id: 'abl-partiell', group: 'ableiten', title: 'Partielle Ableitung', rule: 'f_x: nach x ableiten, y ist dabei eine feste Zahl', tip: 'Ein Summand ohne x fällt bei f_x ganz weg. In 4xy bleibt das y stehen.', ex: 'f(x, y) = 3x²y + 5y, f_x = 6xy, f_y = 3x² + 5', sec: 11, types: ['partielle_ableitungen', 'gewinnmax_multivar', 'lagrange'], levels: [
    [
      ({ int }) => { const a = int(2, 15), b = int(2, 15), s = int(0, 1); return F(s ? 'Leite nach x ab' : 'Leite nach y ab', [`f(x,y)=${a}x+${b}y`, s ? `f_{x}=[[${a}]]` : `f_{y}=[[${b}]]`], s ? `Aus ${a}x wird ${a}, ${b}y hat kein x und fällt weg.` : `Aus ${b}y wird ${b}, ${a}x hat kein y und fällt weg.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), s = int(0, 1); return F(s ? 'Leite nach x ab' : 'Leite nach y ab', [`f(x,y)=${a}x^{2}+${b}y^{2}`, s ? `f_{x}=[[${2 * a}]]x` : `f_{y}=[[${2 * b}]]y`], s ? `${a}·2 = ${2 * a}, ${b}y² fällt weg.` : `${b}·2 = ${2 * b}, ${a}x² fällt weg.`); },
      ({ int }) => { const a = int(2, 12), s = int(0, 1); return F(s ? 'Leite nach x ab' : 'Leite nach y ab', [`f(x,y)=${a}x${DOT}y`, s ? `f_{x}=[[${a}]]y` : `f_{y}=[[${a}]]x`], s ? `y bleibt als Faktor stehen, x abgeleitet ist 1.` : `x bleibt als Faktor stehen, y abgeleitet ist 1.`); },
    ], [
      ({ int }) => { const a = int(2, 9), n = int(2, 4); return F('Leite nach x ab', [`f(x,y)=${a}x^{${n}}${DOT}y`, `f_{x}=[[${a * n}]]${X(n - 1)}${DOT}y`], `${a}·${n} = ${a * n}, oben ${n - 1}, y bleibt stehen.`); },
      ({ int }) => { const a = int(1, 7), m = int(1, 3), n = int(3, 5); return F('Leite nach y ab', [`f(x,y)=${c1(a)}${X(m)}${DOT}y^{${n}}`, `f_{y}=[[${a * n}]]${X(m)}${DOT}y^{[[${n - 1}]]}`], `Nur y ableiten: ${a}·${n} = ${a * n}, oben ${n - 1}. ${T(X(m))} bleibt.`); },
      ({ int }) => { const a = int(1, 7), b = int(2, 9), c = int(1, 7), s = int(0, 1); return F(s ? 'Leite nach x ab' : 'Leite nach y ab', [`f(x,y)=${c1(a)}x^{2}+${b}x${DOT}y-${c1(c)}y^{2}`, s ? `f_{x}=[[${2 * a}]]x+[[${b}]]y` : `f_{y}=[[${b}]]x-[[${2 * c}]]y`], s ? `Aus ${T(c1(a) + 'x^{2}')} wird ${2 * a}x, aus ${b}xy wird ${b}y, y² fällt weg.` : `x² fällt weg, aus ${b}xy wird ${b}x, aus ${T(c1(c) + 'y^{2}')} wird ${2 * c}y.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9); return C('Leite nach x ab', [`f(x,y)=${a}x^{2}${DOT}y+${b}y`, `f_{x}=?`], `${2 * a}x${DOT}y`, [`${2 * a}x${DOT}y+${b}`, `${2 * a}x`, `${a}x^{2}+${b}`], `y bleibt als Faktor stehen: ${2 * a}xy. ${b}y hat kein x und fällt weg.`); },
    ], [
      ({ int }) => { const A = int(3, 12) * 10, B = int(3, 12) * 10, a = int(2, 6), b = int(2, 6), c = int(2, 4), s = int(0, 1); return F(s ? 'Leite nach x ab' : 'Leite nach y ab', [`G(x,y)=${A}x+${B}y-${a}x^{2}-${b}y^{2}-${c}x${DOT}y`, s ? `G_{x}=${A}-[[${2 * a}]]x-[[${c}]]y` : `G_{y}=${B}-[[${2 * b}]]y-[[${c}]]x`], s ? `${a}·2 = ${2 * a}, aus ${c}xy wird ${c}y, alles ohne x fällt weg.` : `${b}·2 = ${2 * b}, aus ${c}xy wird ${c}x, alles ohne y fällt weg.`); },
      ({ int }) => { const a = int(2, 6), b = int(2, 6), c = int(2, 4), w = int(0, 2); return F('Zweite Ableitung für die Hesse-Matrix', [`G(x,y)=-${a}x^{2}-${b}y^{2}-${c}x${DOT}y`, [`G_{xx}=[[${-2 * a}]]`, `G_{yy}=[[${-2 * b}]]`, `G_{xy}=[[${-c}]]`][w]], [`G_x = −${2 * a}x − ${c}y, nochmal nach x: −${2 * a}.`, `G_y = −${2 * b}y − ${c}x, nochmal nach y: −${2 * b}.`, `G_x = −${2 * a}x − ${c}y, dann nach y: −${c}.`][w]); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), c = int(2, 9), B = int(2, 12) * 10; return F('Lagrange: leite nach x ab', [`L=${a}x${DOT}y+\\lambda (${b}x+${c}y-${B})`, `L_{x}=[[${a}]]y+[[${b}]]\\lambda `], `Aus ${a}xy wird ${a}y, aus λ·${b}x wird ${b}λ, der Rest hat kein x.`); },
      ({ int }) => { const a = int(2, 15) * 2, s = int(0, 1); return F(s ? 'Leite nach x ab' : 'Leite nach y ab', [`f(x,y)=${a}x^{\\frac{1}{2}}${DOT}y^{\\frac{1}{2}}`, s ? `f_{x}=[[${a / 2}]]x^{[[-1/2]]}${DOT}y^{\\frac{1}{2}}` : `f_{y}=[[${a / 2}]]x^{\\frac{1}{2}}${DOT}y^{[[-1/2]]}`], `${a}·1/2 = ${a / 2}, oben 1/2 − 1 = −1/2. ${s ? 'y' : 'x'}^(1/2) bleibt.`); },
    ]] },

  { id: 'abl-stelle', group: 'ableiten', title: 'Ableitung an einer Stelle', rule: 'Erst ableiten, dann die Zahl einsetzen', tip: 'Zuerst einsetzen geht nicht: Eine Zahl abgeleitet ist immer 0.', ex: 'f(x) = x² + 4x, f\'(x) = 2x + 4, f\'(3) = 10', sec: 13, types: ['grenzfunktion', 'extrema_1var', 'elastizitaet', 'wendepunkt', 'gewinnzone'], levels: [
    [
      ({ int }) => { const a = int(1, 5), x = int(1, 9); return F('Ableiten, dann einsetzen', [`f(x)=${c1(a)}x^{2}`, `f'(${x})=[[${2 * a * x}]]`], `f'(x) = ${2 * a}x, also ${2 * a}·${x} = ${2 * a * x}.`); },
      ({ int }) => { const b = int(1, 12), x = int(1, 9); return F('Ableiten, dann einsetzen', [`f(x)=x^{2}+${c1(b)}x`, `f'(${x})=[[${2 * x + b}]]`], `f'(x) = 2x + ${b}, also 2·${x} + ${b} = ${2 * x + b}.`); },
    ], [
      ({ int }) => { const x = int(1, 4), b = int(1, 12); return F('Ableiten, dann einsetzen', [`f(x)=x^{3}-${c1(b)}x`, `f'(${x})=[[${3 * x * x - b}]]`], `f'(x) = 3x² − ${b}, also ${3 * x * x} − ${b} = ${f(3 * x * x - b)}.`); },
      ({ int }) => { const x = int(1, 5), k = int(1, 5); return F('Ableiten, dann einsetzen', [`f(x)=\\frac{${k * x * x}}{x}`, `f'(${x})=[[${-k}]]`], `f'(x) = −${k * x * x}/x². Bei ${x}: −${k * x * x} : ${x * x} = −${k}.`); },
      ({ int }) => { const w = int(1, 9), k = int(1, 5); return F('Ableiten, dann einsetzen', [`f(x)=${2 * k * w}\\sqrt{x}`, `f'(${w * w})=[[${k}]]`], `f'(x) = ${k * w}/√x. Bei ${w * w}: ${k * w} : ${w} = ${k}.`); },
      ({ int }) => { const a = int(1, 9), k = int(2, 7), s = int(0, 1); return F('Ableiten, dann einsetzen', [`f(x)=${c1(a)}e^{${s ? -k : k}x}`, `f'(0)=[[${s ? -a * k : a * k}]]`], `Davor steht ${s ? '−' : ''}${a * k}, und e⁰ = 1.`); },
    ], [
      ({ int }) => { const b = int(1, 5), A = int(4, 12) * 10, Fk = int(5, 40) * 10, x = int(1, 4) * 5; return F('Grenzgewinn an der Stelle', [`G(x)=-${c1(b)}x^{2}+${A}x-${Fk}`, `G'(${x})=[[${A - 2 * b * x}]]`], `G'(x) = −${2 * b}x + ${A}, also −${2 * b * x} + ${A} = ${f(A - 2 * b * x)}.`); },
      ({ int, pick }) => { const a = pick([0.5, 0.2, 0.1, 0.25]), b = int(2, 30), Fk = int(5, 40) * 10, x = int(1, 9) * 10; return F('Grenzkosten an der Stelle', [`K(x)=${N(a)}x^{2}+${b}x+${Fk}`, `K'(${x})=[[${rd(2 * a * x + b)}]]`], `K'(x) = ${T(c1(rd(2 * a)) + 'x')} + ${b}, also ${f(2 * a * x)} + ${b} = ${f(2 * a * x + b)}.`); },
      ({ int }) => { const b = int(1, 6), x = int(2, 25), Fk = int(5, 40) * 10; return F('Wo ist die Ableitung null?', [`G(x)=${2 * b * x}x-${c1(b)}x^{2}-${Fk}`, `G'(x)=0,\\quad x=[[${x}]]`], `${2 * b * x} − ${2 * b}x = 0, also x = ${2 * b * x} : ${2 * b} = ${x}.`); },
      ({ int }) => { const w = int(1, 9), c = int(10, 90), Fk = int(2, 20) * 10; return F('Wendestelle: zweite Ableitung null', [`K(x)=x^{3}-${3 * w}x^{2}+${c}x+${Fk}`, `K''(x)=0,\\quad x=[[${w}]]`], `K''(x) = 6x − ${6 * w} = 0, also x = ${w}.`); },
    ]] },

  /* ==================== Aufleiten ==================== */
  { id: 'int-potenz', group: 'aufleiten', title: 'Potenzregel rückwärts', rule: '∫ xⁿ dx = x^(n + 1)/(n + 1) + c', tip: 'Durch den neuen Exponenten teilen, nicht durch den alten. Probe: ableiten.', ex: '∫ 6x² dx = 2x³ + c', sec: 11, types: ['integral_unbestimmt', 'flaechenberechnung', 'grenzkosten_integral'], levels: [
    [
      ({ int, pick }) => { const n = int(2, 9), v = pick(['x', 't']); return F('Leite auf', `\\int ${v}^{${n}}\\,d${v}=\\frac{1}{[[${n + 1}]]}${v}^{[[${n + 1}]]}+c`, `Oben ${n} + 1 = ${n + 1}, dann durch ${n + 1}.`); },
      ({ int }) => { const n = int(1, 5), a = int(2, 7); return F('Leite auf', `\\int ${a * (n + 1)}${X(n)}\\,dx=[[${a}]]x^{[[${n + 1}]]}+c`, `Oben ${n + 1}, davor ${a * (n + 1)} : ${n + 1} = ${a}.`); },
      ({ int }) => { const b = int(2, 20), a = int(1, 9); return F('Leite auf', `\\int (${2 * a}x+${b})\\,dx=${c1(a)}x^{2}+[[${b}]]x+c`, `Eine Zahl bekommt ein x: aus ${b} wird ${b}x.`); },
    ], [
      ({ int }) => { const [n, a] = till(() => [int(1, 7), int(1, 9)], (x, y) => y % (x + 1)); return F('Leite auf', `\\int ${c1(a)}${X(n)}\\,dx=[[${Q(a, n + 1)}]]x^{${n + 1}}+c`, `Durch den neuen Exponenten ${n + 1}: ${a}/${n + 1}${co(a, n + 1) ? '' : ' = ' + frac(a, n + 1)}.`); },
      ({ int }) => { const a = int(2, 6), b = int(2, 9), c = int(2, 15); return F('Leite auf', `\\int (${3 * a}x^{2}-${2 * b}x+${c})\\,dx=[[${a}]]x^{3}-[[${b}]]x^{2}+[[${c}]]x+c`, `${3 * a} : 3 = ${a}, ${2 * b} : 2 = ${b}, aus ${c} wird ${c}x.`); },
      ({ int }) => { const n = int(2, 4), k = int(2, 7), a = k * (n - 1); return F('Leite auf', `\\int \\frac{${a}}{x^{${n}}}\\,dx=[[${-k}]]x^{[[${1 - n}]]}+c`, `Erst ${a}x${up('−' + n)}. Oben −${n} + 1 = ${f(1 - n)}, dann ${a} durch ${f(1 - n)}.`); },
      ({ int }) => { const n = int(2, 6), a = (n + 1) * int(2, 5); return C('Leite auf', `\\int ${a}x^{${n}}\\,dx=?`, `${a / (n + 1)}x^{${n + 1}}+c`, [`${a * n}x^{${n - 1}}+c`, `${a}x^{${n + 1}}+c`, `${a * (n + 1)}x^{${n + 1}}+c`], `Oben ${n + 1}, dann teilen: ${a} : ${n + 1} = ${a / (n + 1)}.`); },
    ], [
      ({ int }) => { const b = int(2, 12), c = int(10, 90), a = int(1, 3); return F('Aus Grenzkosten werden Kosten', [`K'(x)=${3 * a}x^{2}-${2 * b}x+${c}`, `K(x)=${c1(a)}x^{3}-[[${b}]]x^{2}+[[${c}]]x+c`], `${2 * b} : 2 = ${b}, aus ${c} wird ${c}x. c sind die Fixkosten.`); },
      ({ int, pick }) => { const a = pick([0.1, 0.2, 0.25, 1.5]), c = int(2, 30), Fk = int(2, 40) * 10; return F('Kosten mit Fixkosten', [`K'(x)=${N(2 * a)}x+${c},\\quad K(0)=${Fk}`, `K(x)=[[${a}]]x^{2}+${c}x+[[${Fk}]]`], `${f(2 * a)} : 2 = ${f(a)}. Bei Menge 0 bleibt nur c, also ${Fk}.`); },
      ({ int }) => { const a = int(1, 9) * 3; return F('Wurzel zuerst als Potenz', `\\int ${a}\\sqrt{x}\\,dx=[[${2 * a / 3}]]x^{[[3/2]]}+c`, `Oben 1/2 + 1 = 3/2. ${a} durch 3/2 ist ${a}·2/3 = ${2 * a / 3}.`); },
      ({ int }) => { const a = int(1, 15); return F('Leite auf', `\\int \\frac{${a}}{\\sqrt{x}}\\,dx=[[${2 * a}]]\\sqrt{x}+c`, `x^(−1/2) wird x^(1/2) durch 1/2, also mal 2: ${2 * a}.`); },
      ({ int }) => { const a = int(1, 20); return F('Leite auf', `\\int \\frac{${a}}{x^{2}}\\,dx=\\frac{[[${-a}]]}{x}+c`, `${T(c1(a) + 'x^{-2}')} wird ${a}·x⁻¹ durch −1, also −${a}/x.`); },
    ]] },

  { id: 'int-e-ln', group: 'aufleiten', title: 'e, 1/x und Klammern aufleiten', rule: '∫ e^(kx) dx = 1/k·e^(kx) + c und ∫ 1/x dx = ln|x| + c', tip: 'Beim Aufleiten durch die innere Ableitung teilen, nicht malnehmen.', ex: '∫ 6·e^(3x) dx = 2·e^(3x) + c', sec: 13, types: ['integral_unbestimmt', 'flaechenberechnung', 'grenzkosten_integral'], levels: [
    [
      ({ int }) => { const a = int(2, 9), b = int(2, 20); return F('Leite auf', `\\int (${a}e^{x}+${b})\\,dx=[[${a}]]e^{x}+[[${b}]]x+c`, `eˣ bleibt eˣ, aus ${b} wird ${b}x.`); },
      ({ int }) => { const a = int(2, 30); return F('Leite auf', `\\int \\frac{${a}}{x}\\,dx=[[${a}]]\\ln|x|+c`, `1/x wird ln|x|, die ${a} bleibt davor.`); },
      ({ int }) => { const k = int(2, 6), a = int(2, 6); return F('Leite auf', `\\int ${a * k}e^{${k}x}\\,dx=[[${a}]]e^{${k}x}+c`, `Durch die Zahl vor x teilen: ${a * k} : ${k} = ${a}.`); },
    ], [
      ({ int }) => { const [k, a] = till(() => [int(2, 8), int(1, 5)], (x, y) => y % x); return F('Leite auf', `\\int ${c1(a)}e^{${k}x}\\,dx=[[${Q(a, k)}]]e^{${k}x}+c`, `Durch ${k} teilen: ${a}/${k}${co(a, k) ? '' : ' = ' + frac(a, k)}. Der Exponent bleibt.`); },
      ({ int }) => { const k = int(2, 6), a = int(2, 6); return F('Leite auf', `\\int ${a * k}e^{-${k}x}\\,dx=[[${-a}]]e^{-${k}x}+c`, `Durch −${k} teilen: ${a * k} : (−${k}) = −${a}.`); },
      ({ int }) => { const b = int(1, 9), n = int(2, 6); return F('Leite auf', `\\int (x+${b})^{${n}}\\,dx=\\frac{1}{[[${n + 1}]]}(x+${b})^{[[${n + 1}]]}+c`, `Wie bei x${up(String(n))}: oben ${n + 1}, dann durch ${n + 1}.`); },
      ({ int }) => { const [a, k] = till(() => [int(1, 3), int(2, 7)], (x, y) => x < y && co(x, y)); return C('Leite auf', `\\int ${c1(a)}e^{${k}x}\\,dx=?`, `${R(a, k)}e^{${k}x}+c`, [`${a * k}e^{${k}x}+c`, `${c1(a)}e^{${k}x}+c`, `${R(a, k + 1)}e^{${k + 1}x}+c`], `Probe: ${a}/${k}·${k} = ${a}. Der Exponent ändert sich nicht.`); },
    ], [
      ({ int }) => { const k = int(2, 5), b = int(1, 9), n = int(2, 4); return F('Leite auf', `\\int (${k}x+${b})^{${n}}\\,dx=\\frac{1}{[[${k * (n + 1)}]]}(${k}x+${b})^{${n + 1}}+c`, `Durch ${n + 1} und durch die innere Ableitung ${k}: ${n + 1}·${k} = ${k * (n + 1)}.`); },
      ({ int }) => { const a = int(2, 15), b = int(1, 9), s = int(0, 1); return F('Leite auf', s ? `\\int \\frac{${a}}{(${b}-x)^{2}}\\,dx=\\frac{[[${a}]]}{${b}-x}+c` : `\\int \\frac{${a}}{(x+${b})^{2}}\\,dx=\\frac{[[${-a}]]}{x+${b}}+c`, s ? `Durch −1 (neuer Exponent) und durch −1 (innen): zweimal Minus gibt ${a}.` : `Hoch −2 wird hoch −1, dann durch −1: −${a}.`); },
      ({ int }) => { const k = int(2, 6), a = int(2, 6), b = int(1, 9); return F('Leite auf', `\\int \\frac{${a * k}}{${k}x+${b}}\\,dx=[[${a}]]\\ln|${k}x+${b}|+c`, `ln der Klammer, durch innen ${k}: ${a * k} : ${k} = ${a}.`); },
      ({ int, pick }) => { const [d, k] = pick(DEC), A = int(2, 20); return F('Leite auf', `\\int ${A}e^{-${N(d)}x}\\,dx=[[${-A * k}]]e^{-${N(d)}x}+c`, `Durch −${f(d)} ist mal −${k}: ${A}·(−${k}) = −${A * k}.`); },
    ]] },

  { id: 'int-grenzen', group: 'aufleiten', title: 'Grenzen einsetzen', rule: '∫ von a bis b über f(x) dx = F(b) − F(a)', tip: 'Obere Grenze zuerst. Beim Abziehen das Minus auf den ganzen zweiten Teil anwenden.', ex: '∫ von 1 bis 3 über 2x dx = 3² − 1² = 8', sec: 16, types: ['flaechenberechnung', 'grenzkosten_integral', 'integral_unbestimmt'], levels: [
    [
      ({ int }) => { const [a, b] = till(() => [int(0, 6), int(1, 9)], (x, y) => x < y), k = int(1, 4); return F('Setz die Grenzen ein', `\\left[${c1(k)}x^{2}\\right]_{${a}}^{${b}}=[[${k * (b * b - a * a)}]]`, `Oben minus unten: ${k * b * b} − ${k * a * a} = ${k * (b * b - a * a)}.`); },
      ({ int }) => { const [a, b] = till(() => [int(0, 4), int(1, 7)], (x, y) => x < y); return F(CALC, `\\int_{${a}}^{${b}}2x\\,dx=[[${b * b - a * a}]]`, `F(x) = x²: ${b * b} − ${a * a} = ${b * b - a * a}.`); },
      ({ int }) => { const [a, b] = till(() => [int(0, 9), int(2, 15)], (x, y) => x < y), k = int(2, 9); return F(CALC, `\\int_{${a}}^{${b}}${k}\\,dx=[[${k * (b - a)}]]`, `F(x) = ${k}x: ${k * b} − ${k * a} = ${k * (b - a)}.`); },
    ], [
      ({ int }) => { const [a, b] = till(() => [int(0, 3), int(1, 4)], (x, y) => x < y), k = int(1, 3); return F(CALC, `\\int_{${a}}^{${b}}${3 * k}x^{2}\\,dx=[[${k * (b ** 3 - a ** 3)}]]`, `F(x) = ${T(c1(k) + 'x^{3}')}: ${k * b ** 3} − ${k * a ** 3} = ${k * (b ** 3 - a ** 3)}.`); },
      ({ int }) => { const [a, b, c] = till(() => [int(1, 3), int(2, 6), int(1, 9)], (x, y) => x < y), A = a * a - c * a, B = b * b - c * b; return F('Setz die Grenzen ein', `\\left[x^{2}-${c1(c)}x\\right]_{${a}}^{${b}}=[[${B - A}]]`, `Oben ${f(B)}, unten ${f(A)}: ${f(B)} − ${nb(A)} = ${f(B - A)}.`); },
      ({ int }) => { const a = int(1, 5), b = int(1, 6), k = int(1, 9); return F('Setz die Grenzen ein', `\\left[x^{2}+${c1(k)}x\\right]_{-${a}}^{${b}}=[[${b * b + k * b - (a * a - k * a)}]]`, `Oben ${b * b + k * b}, unten (−${a})² − ${k * a} = ${f(a * a - k * a)}. Differenz: ${f(b * b + k * b - (a * a - k * a))}.`); },
    ], [
      ({ int }) => { const b = int(1, 4), k = int(1, 4), c = int(1, 9) * 2; return F('Fläche: rechne aus', `\\int_{0}^{${b}}(${c}x+${3 * k}x^{2})\\,dx=[[${c / 2 * b * b + k * b ** 3}]]`, `F(x) = ${T(`${c1(c / 2)}x^{2}+${c1(k)}x^{3}`)}: ${c / 2 * b * b} + ${k * b ** 3} = ${c / 2 * b * b + k * b ** 3}.`); },
      ({ int }) => { const a = int(1, 3) * 10, b = a + 10, c = int(2, 20); return F('Mehrkosten zwischen zwei Mengen', `\\int_{${a}}^{${b}}(0{,}2x+${c})\\,dx=[[${rd(0.1 * (b * b - a * a) + 10 * c)}]]`, `F(x) = 0,1x² + ${c}x: ${rd(0.1 * b * b + c * b)} − ${rd(0.1 * a * a + c * a)} = ${rd(0.1 * (b * b - a * a) + 10 * c)}.`); },
      ({ int }) => { const k = int(2, 9), a = int(1, 9); return F(CALC, `\\int_{0}^{\\ln(${k})}${c1(a)}e^{x}\\,dx=[[${a * (k - 1)}]]`, `e hoch ln(${k}) ist ${k}, e⁰ = 1: ${a > 1 ? `${a}·(${k} − 1)` : `${k} − 1`} = ${a * (k - 1)}.`); },
      ({ int }) => { const a = int(1, 20); return F(CALC, `\\int_{1}^{e}\\frac{${a}}{x}\\,dx=[[${a}]]`, `F(x) = ${a > 1 ? a + '·' : ''}ln(x), ln(e) = 1 und ln(1) = 0: ${a}.`); },
    ]] },

  /* ==================== Einsetzen und Matrizen ==================== */
  { id: 'einsetzen', group: 'einsetzen', title: 'Zahl in einen Term einsetzen', rule: 'Negative Zahl immer in Klammern. Erst hoch, dann mal, dann plus und minus', tip: '2·3² ist 2·9 = 18, nicht 6².', ex: 'f(x) = 2x² − 5x, f(−2) = 2·4 + 10 = 18', sec: 11, types: ['extrema_1var', 'kurvendiskussion', 'elastizitaet', 'gewinnzone', 'oek_begriffe_mc'], levels: [
    [
      ({ int }) => { const a = int(2, 5), b = int(1, 9), x = int(2, 6); return F('Setz ein', [`f(x)=${a}x^{2}+${b}`, `f(${x})=[[${a * x * x + b}]]`], `${a}·${x * x} = ${a * x * x}, plus ${b} gibt ${a * x * x + b}.`); },
      ({ int }) => { const a = int(1, 9), x = int(2, 9); return F('Setz ein', [`f(x)=x^{2}-${c1(a)}x`, `f(${x})=[[${x * x - a * x}]]`], `${x * x} − ${a * x} = ${f(x * x - a * x)}.`); },
    ], [
      ({ int }) => { const a = int(1, 5), b = int(2, 9), x = int(1, 5); return F('Setz ein', [`f(x)=${c1(a)}x^{2}-${b}x`, `f(-${x})=[[${a * x * x + b * x}]]`], `(−${x})² = ${x * x}, und −${b}·(−${x}) = +${b * x}: ${a * x * x} + ${b * x} = ${a * x * x + b * x}.`); },
      ({ int }) => { const a = int(1, 9), x = int(1, 4), n = int(0, 1) ? 3 : 2; return F('Setz ein', [`f(x)=${a}-x^{${n}}`, `f(-${x})=[[${a - (-x) ** n}]]`], n === 3 ? `(−${x})³ = −${x ** 3}, minus minus gibt plus: ${a} + ${x ** 3} = ${a + x ** 3}.` : `(−${x})² = ${x * x}: ${a} − ${x * x} = ${f(a - x * x)}.`); },
      ({ int }) => { const a = int(1, 5) * 4, b = int(1, 9) * 2; return F('Setz ein', [`f(x)=${a}x^{2}+${b}x`, `f\\left(\\frac{1}{2}\\right)=[[${a / 4 + b / 2}]]`], `${a}·1/4 = ${a / 4} und ${b}·1/2 = ${b / 2}, zusammen ${a / 4 + b / 2}.`); },
      ({ int }) => { const a = int(2, 5), x = int(2, 5); return C('Setz ein', [`f(x)=-${a}x^{2}`, `f(-${x})=?`], `${-a * x * x}`, [`${a * x * x}`, `${a * a * x * x}`, `${-2 * a * x}`], `(−${x})² = ${x * x}, dann −${a}·${x * x} = −${a * x * x}.`); },
    ], [
      ({ int }) => { const b = int(1, 4), A = int(4, 12) * 10, Fk = int(5, 40) * 10, x = int(1, 2) * 10; return F('Gewinn ausrechnen', [`G(x)=-${c1(b)}x^{2}+${A}x-${Fk}`, `G(${x})=[[${-b * x * x + A * x - Fk}]]`], `−${b * x * x} + ${A * x} − ${Fk} = ${f(-b * x * x + A * x - Fk)}.`); },
      ({ int }) => { const x = int(1, 4) * 5, q = int(1, 9), a = int(1, 3), b = int(1, 20); return F('Stückkosten ausrechnen', [`k(x)=${c1(a)}x+${b}+\\frac{${q * x}}{x}`, `k(${x})=[[${a * x + b + q}]]`], `${a * x} + ${b} + ${q} = ${a * x + b + q}.`); },
      ({ int, pick }) => { const m = pick([1, 2, 3, 4]), b = int(2, 5), p = m * int(1, 5), a = b * p + b * p / m; return F('Elastizität ausrechnen', [`f(p)=\\frac{-${b}p}{${a}-${b}p}`, `f(${p})=[[${-m}]]`], `Oben −${b * p}, unten ${a} − ${b * p} = ${b * p / m}: −${b * p} : ${b * p / m} = −${m}.`); },
      ({ int }) => { const a = int(2, 9), b = int(2, 9), A = int(4, 9) * 10, x = int(1, 4), y = int(1, 4); return F('Setz x und y ein', [`f(x,y)=${A}x-${a}x^{2}+${b}x${DOT}y`, `f(${x};\\,${y})=[[${A * x - a * x * x + b * x * y}]]`], `${A * x} − ${a * x * x} + ${b * x * y} = ${A * x - a * x * x + b * x * y}.`); },
    ]] },

  { id: 'matrix', group: 'einsetzen', title: 'Zeile mal Spalte', rule: 'Erste mal erste plus zweite mal zweite: (2 3)·(4; 5) = 2·4 + 3·5', tip: 'Immer Zeile links mal Spalte rechts, danach addieren.', ex: '(1 2; 3 4)·(5; 6) = (17; 39)', sec: 16, types: ['matrizen', 'input_output', 'lgs_inverse', 'simplex'], levels: [
    [
      ({ int }) => { const a = int(1, 6), b = int(1, 6), c = int(1, 6), d = int(1, 6); return F(CALC, `${M([a, b])}${DOT}${M([c], [d])}=[[${a * c + b * d}]]`, `${a}·${c} + ${b}·${d} = ${a * c} + ${b * d} = ${a * c + b * d}.`); },
      ({ int }) => { const a = int(1, 4), b = int(0, 4), c = int(0, 4), d = int(1, 4), x = int(1, 5), y = int(1, 5); return F(CALC, `${M([a, b], [c, d])}${DOT}${M([x], [y])}=${M([`[[${a * x + b * y}]]`], [`[[${c * x + d * y}]]`])}`, `Oben ${a}·${x} + ${b}·${y} = ${a * x + b * y}, unten ${c}·${x} + ${d}·${y} = ${c * x + d * y}.`); },
    ], [
      ({ int }) => { const a = int(1, 6), b = int(1, 6), x = int(1, 6), y = int(1, 6), c = int(1, 6), z = int(1, 6); return F(CALC, `${M([a, -b, c])}${DOT}${M([x], [y], [z])}=[[${a * x - b * y + c * z}]]`, `${a * x} − ${b * y} + ${c * z} = ${f(a * x - b * y + c * z)}.`); },
      ({ int }) => { const A = [[int(1, 5), -int(1, 4)], [int(0, 4), int(1, 5)]], x = int(1, 6), y = int(1, 6), u = A[0][0] * x + A[0][1] * y, v = A[1][0] * x + A[1][1] * y; return F(CALC, `${M(...A)}${DOT}${M([x], [y])}=${M([`[[${u}]]`], [`[[${v}]]`])}`, `Oben ${A[0][0] * x} − ${-A[0][1] * y} = ${f(u)}, unten ${A[1][0] * x} + ${A[1][1] * y} = ${v}.`); },
      ({ int }) => { const A = [[int(1, 4), int(0, 4)], [int(0, 4), int(1, 4)]], B = [[int(1, 4), int(0, 4)], [int(0, 4), int(1, 4)]], i = int(0, 1), j = int(0, 1), p = A.map((r) => [0, 1].map((k) => r[0] * B[0][k] + r[1] * B[1][k])), v = p[i][j], show = p.map((r) => [...r]); show[i][j] = `[[${v}]]`; return F('Welche Zahl fehlt?', `${M(...A)}${DOT}${M(...B)}=${M(...show)}`, `${i + 1}. Zeile mal ${j + 1}. Spalte: ${A[i][0]}·${B[0][j]} + ${A[i][1]}·${B[1][j]} = ${v}.`); },
    ], [
      ({ int }) => { const A = [[int(1, 6), int(1, 6)], [int(1, 6), int(1, 6)]], x = int(1, 6) * 10, y = int(1, 6) * 10, u = A[0][0] * x + A[0][1] * y, v = A[1][0] * x + A[1][1] * y; return F('Rohstoffbedarf ausrechnen', `${M(...A)}${DOT}${M([x], [y])}=${M([`[[${u}]]`], [`[[${v}]]`])}`, `Oben ${A[0][0] * x} + ${A[0][1] * y} = ${u}, unten ${A[1][0] * x} + ${A[1][1] * y} = ${v}.`); },
      ({ pick }) => { const V = [0.1, 0.2, 0.3, 0.4, 0.5], a = pick(V), b = pick(V), c = pick(V), d = pick(V); return F('Zieh Zahl für Zahl ab', `${M([1, 0], [0, 1])}-${M([a, b], [c, d])}=${M([`[[${rd(1 - a)}]]`, `[[${-b}]]`], [-c, rd(1 - d)])}`, `Oben links 1 − ${f(a)} = ${f(1 - a)}, oben rechts 0 − ${f(b)} = −${f(b)}.`); },
      ({ int, pick }) => { const V = [0.1, 0.2, 0.3, 0.4, 0.5], a = pick(V), b = pick(V), x = int(1, 9) * 10, y = int(1, 9) * 10; return F(CALC, `${M([a, b])}${DOT}${M([x], [y])}=[[${rd(a * x + b * y)}]]`, `${f(a)}·${x} + ${f(b)}·${y} = ${f(a * x)} + ${f(b * y)} = ${f(a * x + b * y)}.`); },
      ({ int }) => { const a = int(2, 6), b = int(2, 6), x = int(2, 9), y = int(2, 9); return F('Welche Zahl fehlt?', `${M([a, b])}${DOT}${M([x], [`[[${y}]]`])}=${a * x + b * y}`, `${a}·${x} = ${a * x}, es fehlen ${b * y}, und ${b * y} : ${b} = ${y}.`); },
    ]] },

  { id: 'determinante', group: 'einsetzen', title: 'Determinante und Inverse 2×2', rule: 'det(a b; c d) = a·d − b·c', tip: 'Inverse: a und d tauschen, bei b und c das Vorzeichen drehen, alles durch die Determinante.', ex: 'det(4 1; 2 3) = 4·3 − 1·2 = 10', sec: 14, types: ['lgs_inverse', 'input_output', 'gewinnmax_multivar'], levels: [
    [
      ({ int }) => { const a = int(1, 9), b = int(1, 6), c = int(1, 6), d = int(1, 9); return F(CALC, `\\det ${M([a, b], [c, d])}=[[${a * d - b * c}]]`, `${a}·${d} − ${b}·${c} = ${a * d} − ${b * c} = ${f(a * d - b * c)}.`); },
    ], [
      ({ int }) => { const a = int(1, 7), b = int(1, 6), c = int(1, 6), d = int(1, 7); return F(CALC, `\\det ${M([a, -b], [c, d])}=[[${a * d + b * c}]]`, `${a}·${d} − (−${b})·${c} = ${a * d} + ${b * c} = ${a * d + b * c}.`); },
      ({ int }) => { const [a, b, c, d] = till(() => [int(1, 6), int(1, 6), int(1, 6), int(1, 6)], (p, q, r, s) => p * s - q * r > 1); return F('Bilde die Inverse', [`A=${M([a, b], [c, d])}`, `A^{-1}=\\frac{1}{[[${a * d - b * c}]]}${M([d, `[[${-b}]]`], [`[[${-c}]]`, a])}`], `Unten die Determinante ${a * d} − ${b * c} = ${a * d - b * c}. ${b} und ${c} wechseln das Vorzeichen.`); },
      ({ int }) => { const [a, b, c, d] = till(() => [int(1, 6), int(1, 6), int(1, 6), int(1, 6)], (p, q, r, s) => p * s - q * r > 1 && p !== s); return F('Bilde die Inverse', [`A=${M([a, b], [c, d])}`, `A^{-1}=\\frac{1}{${a * d - b * c}}${M([`[[${d}]]`, -b], [-c, `[[${a}]]`])}`], `${a} und ${d} tauschen die Plätze.`); },
    ], [
      ({ int, pick }) => { const V = [0.5, 0.6, 0.7, 0.8, 0.9], a = pick(V), d = pick(V), b = int(1, 4) / 10, c = int(1, 4) / 10; return F(CALC, `\\det ${M([a, -b], [-c, d])}=[[${rd(a * d - b * c)}]]`, `${f(a)}·${f(d)} − ${f(b)}·${f(c)} = ${f(a * d)} − ${f(b * c)} = ${f(a * d - b * c)}.`); },
      ({ int }) => { const a = int(1, 6) * 2, d = int(1, 6) * 2, b = int(1, 6); return F('Hesse-Matrix: Determinante', `\\det ${M([-a, -b], [-b, -d])}=[[${a * d - b * b}]]`, `(−${a})·(−${d}) − (−${b})² = ${a * d} − ${b * b} = ${f(a * d - b * b)}.`); },
      ({ int }) => { const a = int(1, 5), b = int(2, 6), k = int(2, 5); return F('Wann gibt es keine Inverse?', `\\det ${M([a, b], [a * k, `[[${b * k}]]`])}=0`, `Beide Produkte müssen gleich sein: ${b}·${a * k} = ${a * b * k}${a > 1 ? `, durch ${a} gibt ${b * k}` : ''}.`); },
      ({ int }) => { const [a, b, c, d] = till(() => [int(1, 5), int(1, 5), int(1, 5), int(1, 5)], (p, q, r, s) => p * s - q * r > 0), x = int(1, 5), y = int(1, 5), D = a * d - b * c; return F('Letzter Schritt: durch die Determinante', `\\frac{1}{${D}}${DOT}${M([x * D], [y * D])}=${M([`[[${x}]]`], [`[[${y}]]`])}`, `Jede Zahl durch ${D}: ${x * D} : ${D} = ${x} und ${y * D} : ${D} = ${y}.`); },
    ]] },
];
/** sign of an exponent: e^(x) or e^(−x) */
function pickSign(int) { return int(0, 1) ? '-' : ''; }

export const BASICS = LIST.map(({ levels, ...s }) => s);
const LEVELS = Object.fromEntries(LIST.map((s) => [s.id, s.levels]));

/** f(x)=… and f'(x)=… below each other, the signs under each other */
const stack = (lines) => `\\begin{aligned}${lines.map((l) => (/=|<|>|\\(?:ne|le|ge) /.test(l) ? l.replace(/=|<|>|\\(?:ne|le|ge) /, (x) => '&' + x) : '&' + l)).join('\\\\[2pt]')}\\end{aligned}`;

export function task(id, level, seed) {
  const r = rng(seed * 31 + level), list = LEVELS[id][level - 1], q = list[r.int(0, list.length - 1)](r), boxes = [];
  const lines = [].concat(q.tex).map((l) => l.replace(/\[\[(-?[\d.]+)(?:\/(\d+))?\]\]/g, (_, a, b) => { boxes.push(b ? { v: a / b, frac: true } : { v: Number(a) }); return `\\box{${boxes.length - 1}}`; }));
  const it = { skill: id, level, seed, ask: q.ask, tex: Array.isArray(q.tex) ? stack(lines) : lines[0], say: lines.map(T).join(', ') };
  if (q.right != null) { const answer = T(q.right); return { ...it, options: shuffle(r, [answer, ...new Set(q.wrong.map(T).filter((w) => w !== answer))].slice(0, 4)), answer, why: q.why }; }
  return { ...it, boxes, ...(q.anyOrder ? { anyOrder: true } : {}), why: q.why };
}

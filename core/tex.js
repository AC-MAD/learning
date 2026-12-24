/**
 * Typed maths -> LaTeX. Finds the formulas inside German sentences ("f'(x) = 10x·(x² + 3)⁴, also …"),
 * reads them with a small grammar and writes LaTeX with the same meaning. No DOM, so Node can test it.
 * Rule number one: whatever cannot be read with certainty stays exactly as it was typed.
 *
 *   split(text) -> [{ x: 'words', b: bold } | { tex, src, b, d: alone on its line, pre, post }]
 */

const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-', '⁺': '+', 'ⁿ': 'n', 'ˣ': 'x', 'ᵃ': 'a', 'ᵇ': 'b', 'ᵗ': 't', 'ᵏ': 'k', 'ᵐ': 'm', 'ᵘ': 'u' };
const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
const VULGAR = { '½': [1, 2], '⅓': [1, 3], '⅔': [2, 3], '¼': [1, 4], '¾': [3, 4] };
const GREEK = { 'α': 'alpha', 'β': 'beta', 'γ': 'gamma', 'δ': 'delta', 'ε': 'varepsilon', 'λ': 'lambda', 'μ': 'mu', 'π': 'pi', 'σ': 'sigma', 'Δ': 'Delta', 'Σ': 'Sigma' };
const REL = { '=': '=', '≠': '\\neq ', '<': '<', '>': '>', '≤': '\\leq ', '≥': '\\geq ', '≈': '\\approx ', '→': '\\to ', '∈': '\\in ' };
const ARROW = { '⇒': '\\Rightarrow ', '⇔': '\\Leftrightarrow ' };
const FN = ['ln', 'log', 'lg', 'exp', 'sin', 'cos', 'tan', 'det'];
const UNIT = /[ \u00a0]?(%|(?:GE|ME|FE|ZE)(?![A-Za-zÀ-ÿ]))(?!\/)/y;
/** Two letters are a product (ax³, 4xy) only where no German word can stand, three only after a digit. */
const WORDS = new Set('ab am an da du er es im in ja ob so um wo zu der die das ist mal bei mit von aus und bis auf nur was wer wie wir ich man nie den dem des ein ihr per pro vor alt neu gut hat lim max min abc pq bzw vgl zum zur als also je nun gar sie'.split(' '));
const LETTER = /[A-Za-zÀ-ÖØ-öø-ÿ\u0370-\u03ff]/;

/* ---------- reading ---------- */
/** bold[i] tells whether character i was between ** **. */
function reader(s, bold) {
  let i = 0, wordEnd = 0, inInt = 0, names = false;
  const at = (re) => { re.lastIndex = i; return re.exec(s); };
  const skip = () => { const p = i; while (s[i] === ' ' || s[i] === '\u00a0') i++; return i > p; };
  const back = (p) => { i = p; return null; };

  function num() {
    const m = at(/(?:\d{1,3}(?:\.\d{3})+(?!\d)|\d+)(?:,\d+)?/y); if (!m) return null;
    const j = i + m[0].length; if (/[.,]/.test(s[j] || '') && /\d/.test(s[j + 1] || '')) return null; // dates, 2.1.3, 1,2,3
    const n = { t: 'num', s: m[0], p: i }; i = j; return n;
  }
  function word() {
    const p = i, m = at(/[A-Za-zÀ-ÖØ-öø-ÿ\u0370-\u03ff]+/y); if (!m) return null; const w = m[0];
    if (p < wordEnd) return id(); // inside of a product like ax³
    if (FN.includes(w)) {
      i += w.length; const n = { t: 'fn', n: w, p };
      if (s[i] === '(') n.a = group(); else if (s[i] === '|') n.a = abs(); else if (w === 'det') return n; else if (s[i] === ' ') { i++; n.sp = 1; n.a = num() || (/[a-z]/.test(s[i] || '') && !LETTER.test(s[i + 1] || '') ? id() : null); }
      return n.a ? n : back(p);
    }
    if (w === 'lim') { i += 3; if (!skip()) return back(p); const n = { t: 'lim', p, a: term() }; return n.a ? n : back(p); }
    if (w === 'EL') { i += 2; return { t: 'id', n: 'EL', p }; }
    if (w.length === 1) return id();
    if (/^d[a-zA-Zλ]$/.test(w) && (inInt || !WORDS.has(w) || /^ (=|\/)/.test(s.slice(i + 2)))) { i += 2; return { t: 'dif', v: w[1], p }; }
    if (/^[a-zλ]{2,3}$/.test(w) && (/\d/.test(s[p - 1] || '') || (w.length < 3 && !WORDS.has(w) && (/[²³⁴)·(√^/−+=\]]/.test(s.slice(0, p).trimEnd().slice(-1)) || /^[²³⁴ⁿˣ^·/]/.test(s.slice(p + w.length)) || /^ [+−=·] /.test(s.slice(p + w.length)))) || w === 'xy')) { wordEnd = p + w.length; return id(); }
    if (names && /^[A-Z][a-z]{2,}$/.test(w)) { i += w.length; return { t: 'txt', s: w, p }; } // Steigung = Kostenunterschied / Mengenunterschied
    return null;
  }
  function id() {
    const n = { t: 'id', n: s[i], p: i }; i++; if (i < wordEnd) return n; let m;
    if (SUB[s[i]]) { n.sub = ''; while (SUB[s[i]]) n.sub += SUB[s[i++]]; } else if ((m = at(/_(λ|[A-Za-z]{1,4}|\d+)(?![A-Za-zÀ-ÿ\d_])/y))) { n.sub = m[1]; i += m[0].length; }
    if (s[i] === '*') { n.star = 1; i++; } return n;
  }
  /** ( ) and [ ]: matrix, point (4 | −8), interval, list or a plain bracket. */
  function group() {
    const p = i, o = s[i], c = o === '(' ? ')' : o === '[' ? ']' : '}', mx = o === '(' && matrix(); if (mx) return mx;
    i++; skip(); if (s[i] === c && (o === '[' || (o === '(' && SUP[s[i + 1]]))) { i++; return { t: 'grp', o, c, e: { t: 'gap' }, p }; }
    const items = [], seps = [];
    for (;;) { skip(); const e = chain(false); if (!e) return back(p); items.push(e); skip(); const q = s[i]; if (q === c) { i++; break; } if (q === ';' || q === '|' || (q === ',' && s[i + 1] === ' ')) { seps.push(q); i++; } else return back(p); }
    if (new Set(seps).size > 1) return back(p);
    if (o === '{') return { t: 'tup', o: '\\{', c: '\\}', sep: ';', items, p };
    return items.length > 1 ? { t: 'tup', o, c, sep: seps[0], items, p } : { t: 'grp', o, c, e: items[0], p };
  }
  function matrix() {
    const p = i, m = at(/\(([^()|;]+(?:;[^()|;]+)*)\)/y); if (!m) return null; const rows = m[1].split(';').map((r) => r.trim().split(/[ \u00a0]+/)), n = rows[0].length;
    const cell = rows.length > 1 ? /^[−+]?(?:\d[\d.,]*(?:\/\d+)?|[a-z]|[a-zA-Z][₀-₉]+)$/ : /^[−+]?(?:\d[\d.,]*(?:\/\d+)?|[a-zA-Z][₀-₉]+)$/;
    if (n < 2 || !rows.every((r) => r.length === n && r.every((x) => cell.test(x)))) return null;
    let q = p + 1; const out = rows.map((r) => r.map((x) => { q = s.indexOf(x, q); i = q; const e = expr(); q += x.length; return i === q ? e : null; }));
    if (out.some((r) => r.some((e) => !e))) return back(p); i = p + m[0].length; return { t: 'mat', rows: out, p };
  }
  function abs() { const p = i; i++; if (/[ |]/.test(s[i] || ' ')) return back(p); const e = expr(); if (!e || s[i] !== '|') return back(p); i++; return { t: 'abs', e, p }; }
  function root() {
    const p = i; let k = ''; while (SUP[s[i]]) k += SUP[s[i++]]; if (s[i] !== '√' || (k && !/^(\d+|n)$/.test(k))) return back(p); i++; if (s[i] === '(') { const g = group(); return g?.t === 'grp' ? { t: 'root', a: g.e, k, p } : back(p); }
    let a = num(); if (!a) { if (!LETTER.test(s[i] || '')) return back(p); a = word(); if (a) wordEnd = 0; } // √xy would be unclear
    return !a || SUP[s[i]] || s[i] === '^' || LETTER.test(s[i] || '') ? back(p) : { t: 'root', a, k, p };
  }
  /** ∫ f(x) dx, ∫ von 1 bis 3 über f(x) dx */
  function integral() {
    const p = i, n = { t: 'int', p }; i++; skip(); let m = at(/von /y);
    if (m) { i += 4; n.lo = expr(); if (!n.lo || !(m = at(/ bis /y))) return back(p); i += 5; n.hi = expr(); if (!n.hi) return back(p); if (!(m = at(/ über /y))) return n; i += 6; }
    inInt++; const q = i, one = term(), end = i; let e = one;
    if (e && !hasDif(e)) { i = q; const sum = expr(true); if (sum && hasDif(sum)) e = sum; else if (n.lo && sum) { e = sum; const v = [...vars(sum)].filter((x) => 'xtu'.includes(x)); if (v.length !== 1) { inInt--; return back(p); } n.dif = v[0]; } else i = end; }
    inInt--; if (!e) return back(p); n.a = e; return n;
  }
  function base() {
    const c = s[i]; if (c === undefined) return null;
    if (/\d/.test(c)) return num();
    if (VULGAR[c]) { i++; return { t: 'vul', v: VULGAR[c], p: i - 1 }; }
    if (c === '(' || c === '[' || c === '{') return group();
    if (c === '|') return abs(); if (c === '√' || SUP[c]) return root(); if (c === '∫') return integral();
    if (c === '∞' || c === 'ℝ' || c === '…') { i++; return { t: 'sym', n: c, p: i - 1 }; }
    if (c === 'Δ' || c === '∂') { const p = i; i++; const a = LETTER.test(s[i] || '') && !LETTER.test(s[i + 1] || '') ? id() : null; return a ? { ...a, pre: c, p } : back(p); }
    return LETTER.test(c) ? word() : null;
  }
  /** Everything glued to the right of a base: ', ², ^(…), (x), units. */
  function factor() {
    const p = i; let n = base(); if (!n) return null; let name = n.t === 'id';
    for (;;) {
      if (i < wordEnd) return n; const c = s[i];
      if (c === "'" && (name || n.t === 'grp')) { let k = 0; while (s[i] === "'") { k++; i++; } n = { t: 'prime', b: n, k, p }; continue; }
      if (SUP[c]) { let e = ''; while (SUP[s[i]]) e += SUP[s[i++]]; if (e === '-' || !/^[-+]?(\d+|[a-z])?([-+](\d+|[a-z]))?$/.test(e)) return back(p); n = { t: 'pow', b: n, e: { t: 'raw', s: e }, p }; name = name && e === '-1'; continue; }
      if (c === '^') { i++; let e; if (s[i] === '(') { e = group(); if (e?.t !== 'grp') return back(p); e = e.e; } else { e = num() || (s[i] === '…' ? base() : LETTER.test(s[i] || '') && !LETTER.test(s[i + 1] || '') ? id() : null); if (!e) return back(p); } n = { t: 'pow', b: n, e, p }; name = false; continue; }
      if (c === '(' && name) { const a = args(n); if (a) { n = { t: 'call', f: n, ...a, p }; name = false; continue; } }
      const u = (n.t === 'num' || n.t === 'grp') && at(UNIT); if (u) { i += u[0].length; return { t: 'unit', a: n, u: u[1], p }; }
      return n;
    }
  }
  const inner = (n) => (n.b ? inner(n.b) : n);
  /** x(p), K(25), E(x₁, x₂) are calls; x(x − 7) and 2a(b + 1) are products. */
  function args(f) {
    const p = i, b = inner(f), sure = f !== b || b.n === 'EL' || b.sub || /[A-Zfghkε]/.test(b.n), items = []; let sep = null; i++;
    for (;;) { skip(); const e = expr(); if (!e) return back(p); items.push(e); skip(); const c = s[i]; if (c === ')') { i++; break; } if (!';,|'.includes(c || '?') || (sep && sep !== c)) return back(p); sep = c; i++; }
    const a = items[0], simple = a.t === 'num' || a.t === 'id' || (a.t === 'sum' && a.f.length === 1 && a.f[0].n.t === 'num'); return sure || items.length > 1 || simple ? { items, sep } : back(p);
  }
  function term() {
    const first = factor(); if (!first) return null; const f = [{ op: '', n: first, p: first.p }]; let done = inInt && first.t === 'dif';
    while (!done) {
      if (i < wordEnd) { const n = factor(); f.push({ op: '', n, p: n.p }); continue; }
      const p = i, gap = skip(), c = s[i], q = i; let n = null, op;
      if (c === '·' || c === '×' || c === '/' || (c === '\\' && f[0].n.n === 'ℝ')) { i++; op = c; skip(); n = factor(); }
      else if (c === ':' && gap && s[i + 1] === ' ' && f.every((x) => numeric(x.n))) { i++; op = ':'; skip(); n = factor(); }
      else if (!gap && c && /[A-Za-zλ√∫([|]/.test(c) && !(c === '|' || (c === '[' && f.at(-1).n.t !== 'num'))) { op = ''; n = f.at(-1).n.t === 'unit' ? null : factor(); }
      else if (gap && /^(ln|log|∫)/.test(s.slice(i, i + 3)) && numeric(f.at(-1).n)) { op = ''; n = factor(); }
      else if (gap && c === 'd' && /^d[a-zλ](?![A-Za-zÀ-ÿ])/.test(s.slice(i, i + 3)) && (inInt || s.slice(i, i + 2) === 'dx')) { op = ''; i += 2; n = { t: 'dif', v: s[i - 1], p: q }; }
      if (!n) { i = p; break; } f.push({ op, n, p: q }); if (inInt && (n.t === 'dif')) { const z = i; skip(); if (s[i] !== '/') { i = z; done = true; } else i = z; }
    }
    return f.length > 1 ? { t: 'mul', f, p: first.p } : first;
  }
  const numeric = (n) => n.t === 'num' || n.t === 'vul' || (n.t === 'mul' && n.f.every((x) => numeric(x.n))) || (n.t === 'sum' && n.f.every((x) => numeric(x.n))) || (n.t === 'grp' && numeric(n.e));
  function expr() {
    const p = i, f = []; let op = '';
    if ('−+±'.includes(s[i] || '?')) { op = s[i++]; if (skip() && op !== '−' && !/^c(?![A-Za-zÀ-ÿ(])/.test(s.slice(i))) return back(p); } // + c
    for (;;) {
      const o = i, n = term(); if (!n) { if (!f.length) return back(p); i = f.at(-1).end; break; }
      f.push({ op, n, p: f.length ? f.at(-1).next : p, end: i, o }); if (inInt && hasDif(n)) break;
      const gap = skip(); if (!'−+±'.includes(s[i] || '?') || (gap && !/[ \u00a0]/.test(s[i + 1] || ''))) { i = f.at(-1).end; break; }
      f.at(-1).next = i; op = s[i++]; skip();
    }
    return f.length === 1 && !f[0].op ? f[0].n : { t: 'sum', f, p };
  }
  /** a = b < c, may start or (outside of brackets) end with the sign. */
  function chain(open) {
    const p = i, f = []; let rel = '', rp = i;
    if (open && REL[s[i]]) { rel = s[i++]; if (!skip() && rel !== '=') return back(p); }
    for (;;) {
      const e = expr(); if (!e) { if (!f.length) return back(p); i = f.at(-1).end; if (open && rel) return { t: 'rel', f, tail: rel, tp: rp, end: (i = rp + 1), p }; break; }
      f.push({ rel, e, p: rp, end: i }); skip(); if (!REL[s[i]]) { i = f.at(-1).end; break; } rp = i; rel = s[i++]; skip();
    }
    return f.length === 1 && !f[0].rel ? f[0].e : { t: 'rel', f, p };
  }
  function formula(from, withNames) {
    names = withNames; i = from; wordEnd = 0; inInt = 0; const n = chain(true); if (!n) return null; let end = i;
    const l = limOf(n), m = l && at(/ für ([a-z]) → /y); if (m) { i += m[0].length; const to = expr(); if (to) { l.v = m[1]; l.to = to; end = i; } }
    return { n, end };
  }
  return { formula, isBold: (p) => bold[p] };
}
const limOf = (n) => (n.t === 'lim' ? n : n.t === 'rel' ? limOf(n.f[0].e) : n.t === 'mul' ? limOf(n.f[0].n) : null);
const kids = (n) => [n.a, n.e, n.b, n.lo, n.hi, n.to, n.t === 'call' ? n.f : null, ...(n.items || []), ...(n.rows ? n.rows.flat() : []), ...(Array.isArray(n.f) ? n.f.map((x) => x.n || x.e) : [])].filter(Boolean);
const some = (n, f) => f(n) || kids(n).some((k) => some(k, f));
const hasDif = (n) => some(n, (x) => x.t === 'dif');
const vars = (n, o = new Set()) => { if (n.t === 'id' && n.n !== 'e') o.add(n.n); kids(n).forEach((k) => vars(k, o)); return o; };

/* ---------- writing ---------- */
const stacks = (n) => n.t === 'vul' || n.t === 'mat' || (n.t === 'mul' && n.f.some((x) => x.op === '/')) || (n.t === 'pow' ? stacks(n.b) : kids(n).some(stacks)) || (n.t === 'int' && n.lo);
/** f(x) = (4x − 5)/(3x + 5) is worth a tall line also inside of a sentence, 1/2 is not. */
const big = (n) => 'rel int lim'.includes(n.t) && some(n, (x) => x.t === 'mul' && x.f.some((y) => y.op === '/') && some(x, (y) => y.t === 'id'));
/** Tuples of numbers are column vectors where a vector must stand: b = (5; −1; 2), A⁻¹·(140; 84). */
const vector = (n) => n.t === 'tup' && n.sep === ';' && n.o === '(' && !some(n, (x) => x.n === '∞') && n.items.every((x) => some(x, (y) => y.t === 'num' || y.t === 'id'));
function writer(isBold) {
  const B = (t, p) => (isBold(p) ? `\\boldsymbol{${t}}` : t), sign = { '−': '-', '+': '+', '±': '\\pm ' };
  const wrap = (o, x, c, p) => (isBold(p) ? `\\mathopen{\\boldsymbol{${o}}}${x}\\mathclose{\\boldsymbol{${c}}}` : o + x + c); // bold brackets keep the spacing of brackets
  const name = (c) => (GREEK[c] ? `\\${GREEK[c]} ` : c), number = (x) => x.replace(/,/g, '{,}').replace(/\./g, '{.}');
  const bare = (n) => (n.t === 'grp' && n.o === '(' ? n.e : n);
  /** c.lin: inside an exponent, fractions stay on the line. */
  function w(n, c) {
    switch (n.t) {
      case 'num': return B(number(n.s), n.p); case 'raw': return B(n.s, c.at); case 'gap': return '\\;\\;'; case 'txt': return B(`\\text{${n.s}}`, n.p);
      case 'vul': return c.lin ? `${n.v[0]}/${n.v[1]}` : B(`\\frac{${n.v[0]}}{${n.v[1]}}`, n.p);
      case 'sym': return B({ '∞': '\\infty ', 'ℝ': '\\mathbb{R}', '…': '\\ldots ' }[n.n], n.p);
      case 'id': { const x = (n.pre === '∂' ? '\\partial ' : n.pre ? '\\Delta ' : '') + (n.n === 'EL' ? (isBold(n.p) ? '\\mathbf{EL}' : '\\mathrm{EL}') : name(n.n)); return B(x + (n.sub ? `_{${n.sub === 'λ' ? '\\lambda ' : n.sub.length > 2 || /^(BM|BO|MG)$/.test(n.sub) ? `\\mathrm{${n.sub}}` : n.sub}}` : '') + (n.star ? '^{*}' : ''), n.p); }
      case 'dif': return B('d' + name(n.v), n.p);
      case 'fn': return (isBold(n.p) ? `\\mathop{\\boldsymbol{\\${n.n}}}` : `\\${n.n} `) + (n.a ? w(n.a, c) : '');
      case 'lim': return `\\lim${n.v ? `\\limits_{${n.v}\\to ${w(n.to, { ...c, lin: 1 })}}` : ''} ${w(n.a, c)}`;
      case 'grp': case 'tup': { const x = n.t === 'grp' ? w(n.e, c) : n.items.map((x) => w(x, c)).join(n.sep === '|' ? '\\,|\\,' : n.sep === ',' ? ',\\,' : ';\\,'), tall = !c.lin && stacks(n); return tall ? `\\left${n.o}${x}\\right${n.c}` : n.o === '[' ? wrap('\\lbrack ', x, '\\rbrack ', n.p) : wrap(n.o, x, n.c, n.p); }
      case 'abs': return !c.lin && stacks(n.e) ? `\\left|${w(n.e, c)}\\right|` : `\\lvert ${w(n.e, c)}\\rvert `;
      case 'mat': return `\\begin{pmatrix}${n.rows.map((r) => r.map((x) => w(x, c)).join('&')).join('\\\\')}\\end{pmatrix}`;
      case 'root': return `\\sqrt${n.k ? `[${n.k}]` : ''}{${w(n.a, c)}}`;
      case 'unit': return w(n.a, c) + (n.u === '%' ? '\\,\\%' : B(`\\,\\text{${n.u}}`, n.p));
      case 'prime': return w(n.b, c) + "'".repeat(n.k);
      case 'pow': return `${w(n.b, c)}^{${w(n.e, { ...c, lin: 1, at: n.p })}}`;
      case 'call': { const x = n.items.map((a) => w(a, c)).join(n.sep === '|' ? '\\,|\\,' : n.sep === ',' ? ',\\,' : ';\\,'), tall = !c.lin && n.items.some(stacks); return w(n.f, c) + (tall ? `\\left(${x}\\right)` : wrap('(', x, ')', n.p)); }
      case 'int': { const inline = { ...c }, body = n.a ? (n.dif && n.a.t === 'sum' ? `(${w(n.a, inline)})` : w(n.a, inline)) : ''; return `\\int${n.lo ? `\\limits_{${w(n.lo, { ...c, lin: 1 })}}^{${w(n.hi, { ...c, lin: 1 })}}` : ''} ${body}${n.dif ? `\\,d${n.dif}` : ''}`; }
      case 'sum': return n.f.map((x) => (x.op ? B(sign[x.op], x.p) : '') + w(x.n, c)).join('');
      case 'mul': return c.lin ? n.f.map((x) => ({ '': '', '·': '\\cdot ', '×': '\\times ', '/': '/', ':': ':' }[x.op]) + (x.n.t === 'dif' ? '\\,' : '') + w(x.n, c)).join('') : product(n, c);
      case 'rel': return n.f.map((x) => (x.rel ? B(REL[x.rel], x.p) : '') + w(x.e, c)).join('') + (n.tail ? B(REL[n.tail], n.tp) : '');
    } throw new Error('unknown part ' + n.t);
  }
  /** a·b/c is one fraction; 1/2·x and 4/5·x/3 keep what was divided first. */
  function product(n, c) {
    const out = [];
    for (const x of n.f) {
      if (x.op !== '/') { out.push({ op: x.op, n: x.n, p: x.p }); continue; }
      let k = out.length - 1; const one = out[k].n.t === 'num' && out[k].n.s === '1'; if (!out[k].q && !one) while (k > 0 && !out[k - 1].q && out[k].op !== ':') k--;
      const top = out.splice(k), a = top.length === 1 ? (top[0].q || w(bare(top[0].n), c)) : run(top, c), deep = !c.d && (top.some((y) => y.q || stacks(y.n)) || stacks(x.n));
      out.push({ op: top[0].op, p: top[0].p, q: `\\${deep ? 'dfrac' : 'frac'}{${a}}{${w(bare(x.n), c)}}` });
    }
    return run(out, c);
  }
  const run = (list, c) => list.map((x, k) => (k ? { '': x.n?.t === 'dif' ? '\\,' : ' ', '·': B('\\cdot ', x.p) + '\\nobreak ', '×': B('\\times ', x.p) + '\\nobreak ', ':': B('\\mathbin{:}', x.p), '\\': '\\setminus ' }[x.op] : '') + (x.q || (vector(x.n) && list.length > 1 ? column(x.n, c) : w(x.n, c)))).join('');
  const column = (n, c) => `\\begin{pmatrix}${n.items.map((x) => w(x, c)).join('\\\\')}\\end{pmatrix}`;
  return (n, c) => { // x = (180; 220) stands for a vector, (p; a) = (50; 100) for a point
    if (n.t === 'rel') { const l = n.f[0].e; if (n.f[0].rel === '' && l.t === 'id' && /^[xybuv]$/.test(l.n)) return w({ ...n, f: n.f.map((x) => (vector(x.e) && x.rel === '=' ? { ...x, e: { t: 'mat', rows: x.e.items.map((y) => [y]) } } : x)) }, c); }
    return w(n, c);
  };
}

/* ---------- finding ---------- */
const SHORTS = /(?:^|[\s(„])(?:[zZ]\. ?B|[dD]\. ?h|[uU]\. ?a|p\. ?a|s\. ?[ou]|[iI]\. ?d\. ?R|[uU]\. ?d\. ?N|o\. ?ä|v\. ?a)\./g;
const LISTED = /(?:Teil|Teile|Teilaufgabe|Aufgabe|Aufgaben|Punkt|Frage|Variante|Buchstabe|Buchstaben)\s$/, OWNER = /(?:Anbieter|Anbietern|Produkt|Gut|Typ|Firma|Werk|Kunde|Kunden|Anteil|Abteilung|Marke|nach)\s„?$|^von $/;
const lone = (n) => (n.t === 'sum' && n.f.length === 1 ? lone(n.f[0].n) : n);
const plainNum = (n) => { const x = lone(n); return x.t === 'num' || (x.t === 'unit' && x.a.t === 'num'); };

function scan(s, bold, all) {
  const R = reader(s, bold), write = writer(R.isBold), out = [], off = new Set(); let p = 0, last = 0, m;
  for (const x of s.matchAll(SHORTS)) for (let k = x.index; k < x.index + x[0].length; k++) off.add(k);
  const depth = (k) => { let d = 0; for (let j = s.lastIndexOf('\n', k - 1) + 1; j < k; j++) d += s[j] === '(' ? 1 : s[j] === ')' ? -1 : 0; return d; };
  const push = (from, to, tex, extra) => { if (from > last) out.push({ at: last, x: s.slice(last, from) }); out.push({ at: from, src: s.slice(from, to), end: to, ...extra, ...tex }); last = to; };
  while (p < s.length) {
    const c = s[p], prev = s[p - 1] || ' ';
    if (ARROW[c]) { push(p, p + 1, { make: () => ARROW[c] }, { arrow: 1 }); p++; continue; }
    const starts = /[\d(\[{|√∫∞ℝ…Δ∂½⅓⅔¼¾−+±=≠<>≤≥≈→∈]/.test(c) || LETTER.test(c), edge = !/[A-Za-zÀ-ÿ\u0370-\u03ff\d_^√²³⁴'.]/.test(prev) && (prev !== '-' || /(^|[\s(„])[a-z]-$/.test(s.slice(0, p)));
    if (starts && edge && !off.has(p)) {
      let r = /[A-Z\d(]/.test(c) && !/[A-Za-zÀ-ÿ\d] $/.test(s.slice(0, p)) ? R.formula(p, true) : null; const named = r && some(r.n, (x) => x.t === 'txt');
      if (!named || !some(r.n, (x) => x.t === 'mul' && x.f.some((y) => y.op === '/')) || !some(r.n, (x) => x.t === 'num' || (x.t === 'rel' && x.f.length > 1)) || !/^($|\n|[.,;:)])/.test(s.slice(r.end))) r = R.formula(p, false);
      if (r && /\d/.test(c) && /[A-Za-zÀ-ÿ] $/.test(s.slice(0, p)) && /^\d+ =/.test(s.slice(p, p + 8))) { p = s.indexOf('=', p); continue; } // Zinsen 1 = …
      const next = r && (s[r.end] || ' ');
      if (r) {
        const bad = /[A-Za-zÀ-ÿ\u0370-\u03ff\d_^√('²³⁴⁵⁶ⁿˣ⁻*]/.test(next) || (next === '’' && LETTER.test(s[r.end + 1] || '')), v = bad ? 0 : worth(r.n, p, r.end, next);
        if (v) { const n = r.n; push(p, r.end, { make: (o) => write(n, o), stacks: stacks(n), big: big(n) }, { weak: v === 1 }); p = r.end; continue; }
        if (bad && r.n.t !== 'id') { while (p < s.length && !/\s/.test(s[p])) p++; continue; }
      }
    }
    if ((m = /^(?:[A-Za-zÀ-ÿ\u0370-\u03ff]+|\d[\d.,]*)/.exec(s.slice(p, p + 60)))) p += m[0].length; else p++;
  }
  if (last < s.length) out.push({ at: last, x: s.slice(last) });
  return out;

  /** 2 = a formula, 1 = a number that only joins in when there are formulas next to it, 0 = leave it. */
  function worth(n, from, to, next) {
    const src = s.slice(from, to), before = s.slice(Math.max(0, from - 20), from), close = next === ')' && depth(from) <= 0, x = lone(n);
    if (plainNum(n)) return all || /^−\d/.test(src) ? (all ? 2 : 1) : 0;
    if (x.t === 'sym' && x.n === '…') return 0; if (x.t === 'fn' && !x.a) return 0;
    if (x.t === 'id') { if (x.n === 'EL') return x === n ? 0 : 2; if (x !== n || x.sub || x.star) return 2; if (close || (/[a-z]/.test(x.n) && LISTED.test(before)) || (/[A-Z]/.test(x.n) && OWNER.test(before)) || /\d[ \u00a0]$/.test(before) || (/[A-Z]/.test(x.n) && next === '-')) return 0; return 2; }
    if (x.t === 'dif') return 'xt'.includes(x.v) ? 2 : 0; // du is a German word
    if (close && x.t === 'mul' && /^\d+[a-z]$/.test(src)) return 0; // 3a)
    if (x.t === 'mul' && x.f.every((y) => y.n.t === 'num')) { if (/^(?:19|20)?\d\d\/\d\d$/.test(src) && /(?:WS|WiSe|SS|SoSe|Jahr|Klausur)\s*(?:19|20)?$/i.test(before)) return 0; if (/^(19|20)\d\d\/\d\d$/.test(src)) return 0; }
    if (x.t === 'grp' && plainNum(x.e)) return all ? 2 : /−/.test(src) ? 1 : 0; // (2) is a number of a list
    if (x.t === 'grp' && lone(x.e).t === 'id' && /[a-z]/.test(src) && !lone(x.e).sub && depth(from) <= 0 && /^\([a-z]\)$/.test(src)) return /^[xyptrλ]$/.test(x.e.n) ? 2 : 0;
    if (x.t === 'tup' && x.items.every(plainNum) && x.sep === ',') return 0;
    return 2;
  }
}

/** Matrices typed over several lines become one: "A =⏎(1  2)⏎(3  4)" -> "A = (1  2 ; 3  4)". */
const ROW = /^\s*\(\s*([−+]?[\w₀-₉.,/]+(?:[ \u00a0]+[−+]?[\w₀-₉.,/]+)+)\s*\)\s*$/;
function joinRows(chars, bold) {
  const text = chars.join(''), lines = []; let p = 0; for (const l of text.split('\n')) { lines.push({ l, p }); p += l.length + 1; }
  if (!lines.some((x, k) => ROW.test(x.l) && ROW.test(lines[k + 1]?.l || ''))) return [text, bold];
  let s = ''; const b = [], add = (t, from) => { for (let k = 0; k < t.length; k++) b.push(from == null ? false : bold[from + k] || false); s += t; };
  for (let k = 0; k < lines.length; k++) {
    let e = k; const n = (x) => ROW.exec(x)?.[1].split(/[ \u00a0]+/).length; while (n(lines[k].l) && n(lines[e + 1]?.l || '') === n(lines[k].l)) e++;
    if (e > k) { add(k && /[=·]\s*$/.test(lines[k - 1].l) ? ' ' : k ? '\n' : ''); add('(' + lines.slice(k, e + 1).map((x) => ROW.exec(x.l)[1]).join(' ; ') + ')'); k = e; } else { if (k) add('\n'); add(lines[k].l, lines[k].p); }
  }
  return [s, b];
}

const GLUE = /^(?:[ \u00a0]?€(?![A-Za-z/]))?[.,;:!?)“”…]*/; // stays on the line with the formula
/** heavy: for headings, everything in bold letters. all: plain numbers become maths as well (tables of numbers, answers next to formulas). Formulas that stand (almost) alone on their line get d: true. */
export function split(text, { all = false, marks = true, heavy = false } = {}) {
  const chars = [], bold = [];
  for (const t of marks ? String(text).split(/(\*\*[^*]+\*\*)/) : [String(text)]) { const b = marks && t.startsWith('**') && t.length > 4; for (const c of b ? t.slice(2, -2) : t) { for (let k = 0; k < c.length; k++) { chars.push(c[k]); bold.push(b || heavy); } } }
  const [s, bo] = joinRows(chars, bold), raw = scan(s, bo, all), strong = raw.some((x) => x.make && !x.weak && !x.arrow), out = [];
  const cut = (x, at) => { for (let k = 0; k < x.length;) { let e = k + 1; while (e < x.length && bo[at + e] === bo[at + k]) e++; const last = out.at(-1); if (last && last.x != null && last.b === bo[at + k]) last.x += x.slice(k, e); else out.push({ x: x.slice(k, e), b: bo[at + k], at: at + k }); k = e; } };
  const words = []; { let ln = 0, k = 0; const w = (t) => (t.match(/[A-Za-zÀ-ÿ]{2,}/g) || []).length; for (const x of raw) if (x.x != null) x.x.split('\n').forEach((t, j) => { if (j) ln++; words[ln] = (words[ln] || 0) + w(t); }); else { x.ln = ln; k++; } void k; }
  let eat = 0;
  for (const x of raw) {
    if (x.x != null) { const t = x.x.slice(eat); if (t) cut(t, x.at + eat); eat = 0; continue; }
    if (!strong && (x.weak || x.arrow)) { cut(x.src, x.at); continue; }
    const d = (words[x.ln] || 0) <= 3 || x.big, after = s.slice(x.end), post = x.arrow ? '' : GLUE.exec(after)?.[0] || '', lastText = out.at(-1), pre = !x.arrow && lastText?.x && /[(„]$/.test(lastText.x) ? lastText.x.slice(-1) : '';
    if (pre) { lastText.x = lastText.x.slice(0, -1); if (!lastText.x) out.pop(); }
    let b = true; for (let k = x.at; k < x.end; k++) if (!bo[k] && s[k] !== ' ') { b = false; break; }
    eat = post.length; out.push({ tex: x.make({}), src: x.src, b, d, pre, post, stacks: x.stacks, arrow: x.arrow });
  }
  return out;
}

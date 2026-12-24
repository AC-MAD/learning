/**
 * The one place that turns text into page content: **bold** everywhere, and in maths real formulas drawn by KaTeX.
 * Other subjects never call loadMath, so nothing extra is loaded and their text looks as before.
 * If KaTeX cannot be loaded, or a formula cannot be read or drawn, the typed text stays.
 */
import { h } from './ui.js';

let K = null, split = null; const made = new Map();
const plain = (s) => String(s).split(/(\*\*[^*]+\*\*)/).map((t) => (t.startsWith('**') && t.length > 4 ? h('b', {}, t.slice(2, -2)) : t));

/** Loads KaTeX, its styles and the reader for typed maths; all fonts too, so they are there offline. */
export async function loadMath(wait = 6000) {
  const url = (f) => new URL('./katex/' + f, import.meta.url).href, late = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const add = (tag, attrs) => new Promise((ok, no) => { document.head.append(h(tag, { ...attrs, onload: ok, onerror: () => no(new Error(attrs.src || attrs.href)) })); });
  const job = Promise.all([import('./tex.js'), add('script', { src: url('katex.min.js') }), add('link', { rel: 'stylesheet', href: url('katex.min.css') })]).then(async ([m]) => {
    const fonts = Promise.allSettled(['1em KaTeX_Main', 'bold 1em KaTeX_Main', 'italic 1em KaTeX_Math', 'italic bold 1em KaTeX_Math', '1em KaTeX_AMS', '1em KaTeX_Size1', '1em KaTeX_Size2', '1em KaTeX_Size3', '1em KaTeX_Size4'].map((f) => document.fonts.load(f)));
    await Promise.race([fonts, late(2500)]); split = m.split; K = window.katex; document.documentElement.classList.add('has-math');
  });
  await Promise.race([job.catch((e) => console.warn('typed formulas stay:', e.message)), late(wait)]);
}

/** One formula as a node; the punctuation around it hangs on the first and last part, so it never starts a line alone. */
function draw(p) {
  const key = `${p.d ? 'd' : 'i'}${p.pre || ''}|${p.tex}|${p.post || ''}|${p.b}${p.heavy ? 1 : 0}`; let el = made.get(key);
  if (!el) {
    try {
      const box = h('template', {}); box.innerHTML = K.renderToString((p.d ? '\\displaystyle ' : '') + p.tex, { throwOnError: true, strict: 'ignore', output: 'htmlAndMathml' });
      el = h('span', { class: 'mx' + (p.stacks ? ' tall' : '') + (p.src.length < 15 ? ' one' : ''), 'data-t': (p.pre || '') + p.src + (p.post || '') }, box.content); const parts = el.querySelectorAll('.katex-html > .katex-base'), side = (t) => h('span', { class: 'mx-p' + (p.b || p.heavy ? ' fat' : '') }, t.replace(/^ /, '\u00a0'));
      if (p.pre) parts[0].prepend(side(p.pre)); if (p.post) parts[parts.length - 1].append(side(p.post));
    } catch (e) { console.warn('formula stays typed:', p.src, e.message); el = h('span', {}, (p.pre || '') + p.src + (p.post || '')); }
    made.set(key, el);
  }
  const copy = el.cloneNode(true); return p.b ? h('b', {}, copy) : copy;
}
const nodes = (s, o) => { try { return split(s, o).map((p) => (o?.heavy ? (p.tex == null ? p.x : draw({ ...p, b: false, heavy: true })) : p.tex == null ? (p.b ? h('b', {}, p.x) : p.x) : draw(p))); } catch (e) { console.warn('text stays typed:', s, e.message); return o?.marks === false ? [String(s)] : plain(s); } };

/** Text with **bold** and, in maths, with formulas. */
export const bold = (s) => (K ? nodes(s) : plain(s));
/** Text without bold marks: headings, labels, table cells. all: plain numbers are set like formulas, too. */
export const tx = (s, all = false) => (K && s != null && !s.nodeType ? nodes(s, { marks: false, all }) : s);
/** Headings and other bold lines: the formulas are bold, too. */
export const head = (s) => (K && s != null && !s.nodeType ? nodes(s, { marks: false, heavy: true }) : s);
/** Is there a formula in one of these answers? Then a <select> cannot show them. */
export const formulas = (list) => Boolean(K) && list.some((s) => split(s, { marks: false }).some((p) => p.tex != null));
/** Answers of one question: if one of them is a formula, the plain numbers next to it get the same letters. */
export const alike = (list) => { const all = formulas(list); return (s) => (K ? nodes(s, { all }) : plain(s)); };

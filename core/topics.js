/**
 * What to learn first and in which form. Pure data plus small helpers, ids only, no lecture content.
 * CORE: topics to solve on paper, in this order. Everything else is "read the explanation" (Mathe: one task each).
 * FORM: topics where the exam wants a drawing or full sentences. Only an open task counts as solved there, never the quick calculation.
 */
export const CORE = {
  bwl: ['BWL-T01', 'BWL-T04', 'BWL-T05', 'BWL-T03', 'BWL-T07', 'BWL-T02', 'BWL-T06', 'BWL-T08', 'BWL-T09', 'BWL-T12', 'BWL-T18', 'BWL-T10', 'BWL-T13'],
  marketing: ['swot', 'pricestrategy', 'communication', 'growth', 'innovation', 'exchange', 'sales', 'advertising', 'breakeven', 'elasticity', 'environment', 'salespromotion', 'distribution', 'segmentation', 'targeting', 'consumer', 'valuefirm'],
  logistik: ['LOG-T01', 'LOG-T03', 'LOG-T05', 'LOG-T02', 'LOG-T04', 'LOG-T06', 'LOG-T07', 'LOG-T09', 'LOG-T11', 'LOG-T13', 'LOG-T08'],
  rechner: ['num-conv', 'mem-hier', 'twos-comp', 'ieee754', 'ascii-decode', 'iso8859-encode', 'proc-states', 'proc-thread', 'scheduling', 'addr-len', 'paging', 'deadlock'],
  winfo: ['er-model', 'rel-schema', 'epk', 'caesar', 'olap', 'auth-2fa', 'etl-dwh', 'security-risks', 'ecommerce', 'rfid-barcode'],
  mathe: ['ableitungen', 'gewinnmax_multivar', 'produktions_gewinnmax', 'input_output', 'elastizitaet', 'kurvendiskussion_lücken', 'integral_unbestimmt', 'oek_begriffe_mc'],
};
/** Subjects where the other topics still need one solved task, not only reading. */
const SOLVE_REST = ['mathe'];

export const FORM = {
  epk: { draw: true, not: ['wx-epk2'], quick: 'Kurz die EPK-Regeln prüfen', say: 'Zeichne die ganze EPK auf Papier, vom Startereignis bis zu allen Endereignissen.' },
  'rel-schema': { not: ['x26-u-7'], quick: 'Kurz Tabellen und Schlüssel zählen', say: 'Schreib alle Tabellen mit ihren Spalten auf Papier. Primärschlüssel unterstreichen, Fremdschlüssel markieren, Pfeile einzeichnen.' },
  'BWL-T01': { draw: true, not: ['x26-u-3'], quick: 'Kurz einen Zahlungsplan rechnen', say: 'Zeichne den Betrieb auf Papier und erkläre ihn darunter in ganzen Sätzen. Eine Zeichnung ohne Text reicht nicht.' },
  'BWL-T04': { quick: 'Kurz Bilanz und Größenklasse rechnen', say: 'Schreib deine Antwort in ganzen Sätzen auf Papier: erst dein Urteil, dann die Begründung.' },
  'BWL-T05': { quick: 'Kurz Beteiligungen einordnen', say: 'Schreib deine Antwort in ganzen Sätzen auf Papier, zu jeder Form ein Beispiel.' },
  'BWL-T10': { not: ['x26-u-17'], quick: 'Kurz Standorte durchrechnen', say: 'Schreib deine Antwort in ganzen Sätzen auf Papier: Begriff, Einteilung, Beispiele.' },
  'mem-hier': { draw: true, not: ['rx-cache'], first: ['r-2025-4b', 'r-2024-5b'], quick: 'Kurz die Zugriffszeit rechnen', say: 'Schreib die Erklärung in ganzen Sätzen auf Papier und zeichne die Stufen dazu. In der Klausur 2025 waren das 10 Punkte.' },
  'LOG-T04': { not: ['LOG-U08'], n: 2, quick: 'Kurz die Bestellmengen rechnen', say: 'Erkläre den Effekt in ganzen Sätzen auf Papier. Jede Folge braucht einen eigenen Satz mit „weil“ oder „dadurch“.' },
  breakeven: { draw: true, only: ['kh-breakeven-0', 'x26-u-42', 'MKTG-2025-Q2a'], quick: 'Quick numbers', say: 'Draw the chart on paper, label every line and area, then explain it in full sentences.' },
};

/** Topics where the answer is a drawing: the sketch pad is open. */
export const DRAW = [...Object.keys(FORM).filter((k) => FORM[k].draw), 'er-model', 'proc-states', 'deadlock'];

/** Tasks of the ready-made mock exams stay out of normal practice, otherwise the mock is no surprise any more. */
export const isMockTask = (it) => /^(Probeklausur|Mock)/.test(String(it.year));
/** Open tasks that train the exam form of a topic, best first. */
export function formTasks(id, items) {
  const F = FORM[id]; if (!F) return [];
  const list = items.filter((i) => !isMockTask(i) && !(F.not || []).includes(i.id) && (!F.only || F.only.includes(i.id))), rank = (i) => (F.first?.includes(i.id) ? 0 : i.origin === 'derived' ? 1 : 2);
  return list.sort((a, b) => rank(a) - rank(b));
}
/** Did this win count in the form of the exam? Generated tasks have seeds like "epkCheck:123" or, from the paper checker, "papier:epkCheck-123:...". */
export const inForm = (id, seed) => !FORM[id] || !(/^\w+:\d+$/.test(String(seed)) || (String(seed).startsWith('papier:') && !String(seed).startsWith('papier:k-')));
/** Wins that count, from the part of the store that is never cut off. */
export const wins = (state, id) => (state?.mastery?.[id]?.soloWins || []).filter((w) => inForm(id, w.seed));
/** Marked by hand as understood: he knows where to start and what to do. Kept in state.q, where the newest mark wins on every device and in every version. */
export const KNOW = 'know:', knew = (state, id) => Boolean(state?.q?.[KNOW + id]?.ok);
export const solved = (state, id) => wins(state, id).length > 0 || knew(state, id);

export const coreIndex = (subject, id) => (CORE[subject] || []).indexOf(id);
export const readOnly = (subject, id) => Boolean(CORE[subject]) && !SOLVE_REST.includes(subject) && coreIndex(subject, id) < 0;
/** Core topics solved, for the start page. */
export function coreDone(subject, state) { const c = CORE[subject] || []; return { n: c.filter((id) => solved(state, id)).length, all: c.length }; }

/* ---------- Endspurt: only what an okay grade needs ---------- */
/** The hard cut. Chosen by how often and for how many points a topic was asked in the latest real exams, best first. */
export const SPRINT = {
  bwl: ['BWL-T01', 'BWL-T03', 'BWL-T02', 'BWL-T07', 'BWL-T05', 'BWL-T04', 'BWL-T06'],
  marketing: ['swot', 'growth', 'communication', 'pricestrategy', 'innovation', 'exchange', 'advertising', 'breakeven'],
  logistik: ['LOG-T01', 'LOG-T03', 'LOG-T02', 'LOG-T04', 'LOG-T05', 'LOG-T07'],
  rechner: ['num-conv', 'twos-comp', 'ieee754', 'ascii-decode', 'iso8859-encode', 'proc-states', 'mem-hier', 'proc-thread', 'addr-len'],
  winfo: ['er-model', 'rel-schema', 'epk', 'caesar', 'olap', 'etl-dwh', 'ecommerce', 'auth-2fa'],
  mathe: ['ableitungen', 'gewinnmax_multivar', 'produktions_gewinnmax', 'input_output', 'elastizitaet', 'integral_unbestimmt', 'kurvendiskussion_lücken'],
};
export function sprintDone(subject, state) { const c = SPRINT[subject] || []; return { n: c.filter((id) => solved(state, id)).length, all: c.length }; }
/** Points the short list would have brought in each real exam whose points are known: [year, points, all points]. */
export function sprintCover(subject, protocol, total) {
  const by = new Map();
  for (const p of protocol) if (p.origin !== 'derived') { const x = by.get(p.year) || [0, 0], v = Number(p.points) || 0; by.set(p.year, [x[0] + (SPRINT[subject].includes(p.type) ? v : 0), x[1] + v]); }
  return [...by].filter(([, x]) => x[1] >= total * 0.9).map(([y, x]) => [String(y), ...x]);
}

/* ---------- the hard task that proves a topic: used to skip it and at the end of every Endspurt topic ---------- */
/** Share of the points that proves a topic. */
export const PASS = 0.8;
const parts = (i) => (Array.isArray(i.rubric) ? i.rubric.length : 1), size = (i) => parts(i) * 2 + (Number(i.points) || 0), year = (i) => Number(String(i.year).match(/\d{4}/)?.[0]) || 0;
/** Topics where the biggest task is not the one the exam asks: these make the test, in this order. */
const TEST = {
  'BWL-T04': ['x26-u-13', 'x26-u-12', 'x26-u-14'], 'BWL-T06': ['BWL-U08', 'x26-u-18', 'x26-u-20'], 'BWL-T07': ['BWL-U09', 'BWL-2020-Q2c', 'x26-u-21'],
  pricestrategy: ['kh-pricestrategy-0', 'kh-pricestrategy-3'], innovation: ['kh-innovation-0', 'kh-innovation-1'], exchange: ['kh-exchange-1', 'kh-exchange-0'],
  'proc-states': ['r-2021-4', 'r-2020-4'], 'proc-thread': ['r-2025-5a', 'rx-ulkl'], caesar: ['x26-u-13', 'gp2024-4b', 'gp2024-4c'],
  'er-model': ['gp2024-1a', 'x26-u-4', 'wx-kfz-er', 'x26-u-42'], 'rel-schema': ['x26-u-5', 'x26-u-39', 'x26-u-41', 'x26-u-43'],
};
/** Solved example before the test: the newest real task of full size, never one kept for the test. */
export function sampleTask(id, items) {
  const kept = TEST[id] || [FORM[id]?.first?.[0]], fair = items.filter((i) => !isMockTask(i) && !kept.includes(i.id)), old = fair.filter((i) => i.origin !== 'derived'), top = Math.max(0, ...old.map(size));
  return old.sort((a, b) => (size(b) >= top * 0.6) - (size(a) >= top * 0.6) || year(b) - year(a))[0] || fair.sort((a, b) => size(b) - size(a))[1] || null;
}
/** The biggest tasks of a topic, hardest first: many separate points, no part of a longer task, not the example. */
export function hardTasks(id, items) {
  if (TEST[id]) return TEST[id].map((x) => items.find((i) => i.id === x)).filter(Boolean);
  const own = FORM[id] ? formTasks(id, items) : items.filter((i) => !isMockTask(i)), whole = own.filter((i) => !i.needs), ex = sampleTask(id, items)?.id, rest = (whole.length ? whole : own).filter((i) => i.id !== ex), list = rest.length ? rest : own;
  const top = Math.max(0, ...list.map(size)); return list.filter((i) => size(i) >= top * 0.6).sort((a, b) => size(b) - size(a));
}
/** Which generators make the test: hardest first, until at least four results are asked. At most four tasks, the same kind at most twice. */
export function hardGens(gs) {
  const list = gs.map((g) => ({ g, n: g(1).fields.length })).sort((a, b) => b.n - a.n), out = []; let n = 0;
  while (n < 4 && out.length < Math.min(4, list.length * 2)) { const x = list[out.length % list.length]; out.push(x.g); n += x.n; } return out;
}

/* ---------- what has to happen in the head until a topic can be done in the exam ---------- */
/**
 * build: many steps have to run by themselves, grows over days, start early. skill: a fixed recipe on paper, one or two rounds.
 * idea: a connection to understand once and say in own words. fact: to be learned by heart, gone in days, comes late.
 * Assigned by what the real exam tasks ask. Not listed: fact, in maths skill.
 */
const KIND = {
  build: ['ableitungen', 'gewinnmax_multivar', 'produktions_gewinnmax', 'input_output', 'elastizitaet', 'kurvendiskussion_lücken', 'integral_unbestimmt', 'extrema_1var', 'flaechenberechnung', 'lgs_inverse', 'umkehrfunktion_eigenschaften', 'lineare_optimierung', 'simplex', 'lagrange', 'kurvendiskussion', 'er-model', 'epk'],
  skill: ['rel-schema', 'caesar', 'olap', 'er-parts', 'epk-regeln', 'netz-ip', 'num-conv', 'twos-comp', 'ieee754', 'ascii-decode', 'iso8859-encode', 'addr-len', 'paging', 'num-more', 'signed', 'ieee-back', 'utf8', 'sched-times', 'page-repl', 'deadlock',
    'LOG-T01', 'LOG-T02', 'LOG-T05', 'LOG-T06', 'LOG-T09', 'LOG-T10', 'LOG-T11', 'LOG-T12', 'LOG-T13', 'LOG-T14', 'LOG-T19', 'breakeven', 'elasticity', 'evaluate', 'customers', 'BWL-T06', 'BWL-T14', 'BWL-T16', 'BWL-T25', 'BWL-T29', 'BWL-T32', 'BWL-T35', 'BWL-T37'],
  idea: ['oek_begriffe_mc', 'grenzfunktion', 'security-risks', 'krypto', 'scheduling', 'proc-thread', 'LOG-T03', 'LOG-T04', 'LOG-T08', 'LOG-T15', 'LOG-T18', 'LOG-T22', 'swot', 'growth', 'distribution', 'targeting', 'valuefirm', 'portfolio', 'plc', 'positioning', 'demand', 'segattract', 'BWL-T01', 'BWL-T02', 'BWL-T08', 'BWL-T12', 'BWL-T15', 'BWL-T17', 'BWL-T24'],
  fact: ['beweise_ableitungsregeln'],
};
const KIND_OF = new Map(Object.entries(KIND).flatMap(([k, ids]) => ids.map((id) => [id, k])));
export const kindOf = (subject, id) => KIND_OF.get(id) || (subject === 'mathe' ? 'skill' : 'fact');

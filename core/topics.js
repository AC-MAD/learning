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
export const solved = (state, id) => wins(state, id).length > 0;

export const coreIndex = (subject, id) => (CORE[subject] || []).indexOf(id);
export const readOnly = (subject, id) => Boolean(CORE[subject]) && !SOLVE_REST.includes(subject) && coreIndex(subject, id) < 0;
/** Core topics solved, for the start page. */
export function coreDone(subject, state) { const c = CORE[subject] || []; return { n: c.filter((id) => solved(state, id)).length, all: c.length }; }

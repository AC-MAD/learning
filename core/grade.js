/**
 * Pure grading utilities for numbers, sets, sequences, cell-by-cell tables,
 * text normalisation, partial points, and diagnostic feedback.
 * Feedback never says only "wrong": it points out the first wrong step, why,
 * and the typical misconception.
 */

export const round1 = x => Math.round(x * 10) / 10;

/**
 * Normalise user text for tolerant comparison.
 * @param {string} s
 * @param {{lower?: boolean, umlauts?: boolean, stripPunct?: boolean, collapseSpaces?: boolean}} opts
 */
export function normText(s, opts = {}) {
  const { lower = true, umlauts = false, stripPunct = false, collapseSpaces = true } = opts;
  let out = String(s ?? '').trim();
  if (umlauts) {
    out = out
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue')
      .replace(/ß/g, 'ss');
  }
  if (lower) out = out.toLowerCase();
  if (stripPunct) out = out.replace(/[^\p{L}\p{N}\s-]/gu, ' ');
  if (collapseSpaces) out = out.replace(/\s+/g, ' ').trim();
  return out;
}

/** Parse a German or English decimal number (supports comma decimal separator and ∞). */
export function parseNumber(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  const s = String(raw ?? '').trim().replace(/\s+/g, '').replace(',', '.');
  if (s === '') return NaN;
  if (s === '∞' || s.toLowerCase() === 'inf' || s.toLowerCase() === 'infinity') return Infinity;
  if (s === '-∞' || s.toLowerCase() === '-inf') return -Infinity;
  const n = Number(s);
  return Number.isNaN(n) ? NaN : n;
}

/**
 * Grade a numeric answer with optional absolute or relative tolerance.
 */
export function gradeNumber(actualRaw, expected, opts = {}) {
  const { tol = 0, relTol = 0, max = 1, label = 'Wert', misconception = '' } = opts;
  const actual = parseNumber(actualRaw);
  if (expected === Infinity) {
    const ok = actual === Infinity;
    return feedback(ok, { got: ok ? max : 0, max, firstError: ok ? null : label, why: ok ? '' : `Erwartet ∞, eingegeben: ${String(actualRaw || 'leer')}.`, misconception });
  }
  if (!Number.isFinite(actual)) {
    return feedback(false, { got: 0, max, firstError: label, why: `Keine gültige Zahl eingegeben (${String(actualRaw || 'leer')}).`, misconception });
  }
  const allowed = Math.max(tol, Math.abs(expected) * relTol);
  const ok = Math.abs(actual - expected) <= allowed + 1e-12;
  return feedback(ok, {
    got: ok ? max : 0,
    max,
    firstError: ok ? null : label,
    why: ok ? '' : `Eingegeben: ${actual}, erwartet: ${expected}${allowed > 0 ? ` (±${allowed})` : ''}.`,
    misconception: ok ? '' : misconception,
    actual,
    expected,
  });
}

/**
 * Grade an unordered set of tokens.
 */
export function gradeSet(actualItems, expectedItems, opts = {}) {
  const { max = 1, label = 'Menge', norm = x => normText(x), misconception = '' } = opts;
  const act = new Set((actualItems || []).map(norm).filter(Boolean));
  const exp = new Set((expectedItems || []).map(norm).filter(Boolean));
  const missing = [...exp].filter(x => !act.has(x));
  const extra = [...act].filter(x => !exp.has(x));
  const ok = missing.length === 0 && extra.length === 0;
  let why = '';
  if (!ok) {
    const parts = [];
    if (missing.length) parts.push(`fehlt: ${missing.join(', ')}`);
    if (extra.length) parts.push(`zu viel: ${extra.join(', ')}`);
    why = parts.join(' · ');
  }
  const ratio = exp.size === 0 ? (act.size === 0 ? 1 : 0) : Math.max(0, (exp.size - missing.length - 0.5 * extra.length) / exp.size);
  return feedback(ok, {
    got: ok ? max : round1(ratio * max),
    max,
    firstError: ok ? null : label,
    why,
    misconception: ok ? '' : misconception,
    missing,
    extra,
  });
}

/**
 * Grade an ordered sequence, identifying the exact FIRST wrong position.
 */
export function gradeSequence(actualItems, expectedItems, opts = {}) {
  const { max = 1, label = 'Folge', norm = x => normText(x), partial = true, misconception = '' } = opts;
  const act = (actualItems || []).map(norm);
  const exp = (expectedItems || []).map(norm);
  let firstIdx = -1;
  let hits = 0;
  const len = Math.max(act.length, exp.length);
  for (let i = 0; i < len; i++) {
    const match = i < act.length && i < exp.length && act[i] === exp[i];
    if (match) hits++;
    else if (firstIdx === -1) firstIdx = i;
  }
  const ok = firstIdx === -1 && act.length === exp.length;
  const why = ok
    ? ''
    : `Erster Fehler an Position ${firstIdx + 1}: eingegeben "${act[firstIdx] ?? '—'}", erwartet "${exp[firstIdx] ?? '—'}".`;
  const got = ok ? max : (partial && exp.length > 0 ? round1((hits / exp.length) * max) : 0);
  return feedback(ok, {
    got,
    max,
    firstIndex: firstIdx,
    firstError: ok ? null : `${label} (Position ${firstIdx + 1})`,
    why,
    misconception: ok ? '' : misconception,
    hits,
    total: exp.length,
  });
}

/**
 * Grade a 2D table cell by cell. Returns per-cell boolean matrix and FIRST wrong cell.
 */
export function gradeTable(actualRows, expectedRows, opts = {}) {
  const {
    max = 1,
    rowLabels = null,
    colLabels = null,
    cellEq = (a, b) => normText(a) === normText(b),
    partial = true,
    rowPartial = false,
    misconception = '',
  } = opts;
  const nRows = expectedRows.length;
  let totalCells = 0;
  let okCells = 0;
  let okRows = 0;
  let firstCell = null;
  const cellOk = [];

  for (let r = 0; r < nRows; r++) {
    const expRow = expectedRows[r];
    const actRow = actualRows[r] || [];
    const rowFlags = [];
    let rowAllOk = true;
    for (let c = 0; c < expRow.length; c++) {
      totalCells++;
      const a = actRow[c];
      const b = expRow[c];
      const ok = cellEq(a, b);
      rowFlags.push(ok);
      if (ok) okCells++;
      else {
        rowAllOk = false;
        if (!firstCell) {
          firstCell = {
            r,
            c,
            rowLabel: rowLabels ? rowLabels[r] : `Zeile ${r + 1}`,
            colLabel: colLabels ? colLabels[c] : `Spalte ${c + 1}`,
            actual: a,
            expected: b,
          };
        }
      }
    }
    if (rowAllOk) okRows++;
    cellOk.push(rowFlags);
  }

  const ok = !firstCell;
  const ratio = rowPartial
    ? (nRows ? okRows / nRows : 1)
    : (totalCells ? okCells / totalCells : 1);
  const got = ok ? max : (partial ? round1(ratio * max) : 0);
  const why = ok
    ? ''
    : `Erster Fehler in ${firstCell.rowLabel}, ${firstCell.colLabel}: eingegeben "${firstCell.actual === '' || firstCell.actual == null ? 'leer' : firstCell.actual}", erwartet "${firstCell.expected}".`;

  return feedback(ok, {
    got,
    max,
    cellOk,
    okCells,
    totalCells,
    okRows,
    totalRows: nRows,
    firstCell,
    firstError: ok ? null : `${firstCell.rowLabel}, ${firstCell.colLabel}`,
    why,
    misconception: ok ? '' : misconception,
  });
}

/**
 * Combine multiple graded sub-parts with explicit weights/points into one exam-style grade.
 * Preserves the FIRST wrong sub-part's reason and misconception.
 */
export function gradePartial(parts) {
  let got = 0;
  let max = 0;
  const detail = [];
  let firstBad = null;
  let estimate = false;

  for (const p of parts) {
    got += p.got;
    max += p.max;
    if (p.estimate) estimate = true;
    const prefix = p.ok ? '✓' : (p.got > 0 ? '~' : '✗');
    detail.push(`${prefix} ${p.label}: ${round1(p.got)} / ${round1(p.max)} P.${p.why ? ' — ' + p.why : ''}`);
    if (!p.ok && !firstBad) firstBad = p;
  }

  got = round1(got);
  max = round1(max);
  return {
    ok: !firstBad,
    got,
    max,
    firstError: firstBad ? (firstBad.firstError || firstBad.label) : null,
    why: firstBad ? firstBad.why : '',
    misconception: firstBad ? (firstBad.misconception || '') : '',
    detail,
    parts,
    estimate,
  };
}

/**
 * Standard feedback object factory.
 */
export function feedback(ok, extra = {}) {
  return {
    ok: Boolean(ok),
    got: extra.got ?? (ok ? (extra.max ?? 1) : 0),
    max: extra.max ?? 1,
    firstError: ok ? null : (extra.firstError ?? 'Fehler'),
    why: ok ? '' : (extra.why ?? ''),
    misconception: ok ? '' : (extra.misconception ?? ''),
    detail: extra.detail ?? [],
    estimate: Boolean(extra.estimate),
    ...extra,
  };
}

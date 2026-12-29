/**
 * Calculator or not? One answer for every task. Pure, so Node can test it.
 * Sources: maths, front pages 2020/21 and 2021/22 („unprogrammierbarer Taschenrechner“); Logistik, front page 2021 („Taschenrechner zugelassen“);
 * BWL, front pages 2020 and 2021 („Hilfsmittel: keine“), this year only the A5 sheet. Rechner, WInfo, Marketing: written nowhere, so practise without.
 */
const ALLOWED = ['mathe', 'logistik'];
/** Maths where nothing has to be typed in: terms, signs, small whole numbers. */
const EASY = new Set(['lgs3', 'extremaCubic', 'termsTrueFalse', 'integralChoice', 'partials', 'totalDerivative', 'limits', 'gaps']);
const HARD = new Set(['ma-a-5', 'ma-a-6', 'ma-a-7', 'ma-b-8', 'ma-b-10', 'ma-b-15', 'ma-b-17', 'ma-b-18', 'ma-c-19', 'ma-c-20', 'ma-c-22', 'ma-c-25', 'ma-d-26', 'ma-d-35', 'ma-d-36', 'ma-d-37', 'ma-d-38', 'ma-e-39', 'ma-e-42', 'ma-e-43', 'x26-u-3', 'x26-u-4', 'x26-u-6']);
/** Only these topics of WInfo hold calculations; numbers elsewhere are keys and lists. */
const WINFO = ['caesar', 'netz-ip', 'ebusiness', 'vertrauen-zahlen', 'digital-geld'], NOT_REALLY = ['epkCheck', 'erTables', 'shares', 'sizeClass'];

const flat = (v) => (v == null ? '' : typeof v !== 'object' ? String(v) : Object.values(v).map(flat).join(' '));
const SUM = /\d[\d.,]*\s*%?\s*[)]?\s*[·*×:/+−–-]\s*[(]?\d[^=≈\n]{0,60}[=≈]|[=≈]\s*[−-]?\d+[.,]\d|\d+,\d+ %/;
const counts = (it) => SUM.test(`${flat(it.solution)} ${flat(it.steps)}`);

/** x: { task } from a generator or { it } from the exam collection. 'yes' allowed and useful, 'idle' allowed but not needed, 'no' without, null nothing to calculate */
export function calcOf(subject, { task, it }) {
  if (subject === 'mathe') return (task ? !EASY.has(task.type) : HARD.has(it.id)) ? 'yes' : 'idle';
  if (task ? NOT_REALLY.includes(task.type) : !counts(it) || (subject === 'winfo' && !WINFO.includes(it.type))) return null;
  return ALLOWED.includes(subject) ? 'yes' : 'no';
}

/** Without a calculator one decimal place is enough. Exact values (tiny tolerance), whole numbers and values below 1 stay as they are. */
const loose = (f) => f.kind === 'num' && (f.tol ?? 0.01) >= 0.005 && (f.tol ?? 0.01) < 0.051 && Math.abs(f.answer) >= 1 && Math.abs(f.answer * 10 - Math.round(f.answer * 10)) > 1e-6;
export function rough(subject, task) {
  if (calcOf(subject, { task }) !== 'no' || !task.fields.some(loose)) return task;
  const prompt = task.prompt.replace(/(?:zwei|2) Nachkommastellen/g, 'eine Nachkommastelle'); // where the task says nothing about rounding, the line on top does
  return { ...task, prompt, rough: prompt === task.prompt, fields: task.fields.map((f) => (loose(f) ? { ...f, tol: 0.051 } : f)) };
}

export const CALC_TEXT = { yes: 'Mit Taschenrechner', idle: 'Taschenrechner unnötig', no: 'Ohne Taschenrechner' };
/** Line for the front page of a mock exam where the subject's own hints do not mention it. */
export const CALC_COVER = { bwl: 'Kein Taschenrechner. Auf den Klausuren 2020 und 2021 stand „Hilfsmittel: keine“, dieses Jahr ist nur dein A5-Blatt erlaubt.', rechner: 'Ob ein Taschenrechner erlaubt ist, steht nirgends. Üb ohne.', marketing: 'Whether a calculator is allowed is not written anywhere. Practise without one.' };

/** Pure answer checking for generator fields. No DOM, so Node can test it. */
export function numbers(raw) {
  let s = String(raw ?? '').replace(/[\s€$%]/g, '').replace(/[−–]/g, '-').replace(/^[^\d=]*=(?=[-.,\d])/, '').replace(/(\d)[.,]?[A-Za-zÄÖÜäöüß]+(?:[./][A-Za-zÄÖÜäöüß]+)*\.?$/, '$1'); // "x = 37 Stück" is 37
  if (!s) return [];
  const frac = s.match(/^(-?[\d.,]+)\/(-?[\d.,]+)$/);
  if (frac) { const [a] = numbers(frac[1]), [b] = numbers(frac[2]); return b ? [a / b] : []; }
  const out = [];
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) out.push(Number(s.replace(/\./g, '')));
  else if (/^-?[1-9]\d{0,2}(,\d{3})+$/.test(s)) out.push(Number(s.replace(/,/g, ''))); // 12,000 in English
  s = s.replace(',', '.');
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(s)) out.unshift(Number(s));
  return out;
}
const tokens = (raw) => String(raw ?? '').split(/\s*(?:;|→|>|\n|\s{1,})\s*/).filter(Boolean);
const bits = (s) => String(s ?? '').replace(/[\s_|]/g, '').replace(/\(?2\)?$/, '');
const hex = (s) => String(s ?? '').replace(/\s|^0x/gi, '').replace(/\((16|h)\)$/i, '').toUpperCase();
const strip0 = (s) => s.replace(/^0+(?=.)/, '');

export function checkField(f, raw) {
  const tol = (f.tol ?? 0.01) + 1e-9;
  switch (f.kind) {
    case 'num': return numbers(raw).some((v) => Math.abs(v - Number(f.answer)) <= tol);
    case 'int': return numbers(raw).some((v) => v === Number(f.answer));
    case 'bits': return strip0(bits(raw)) === strip0(bits(f.answer)) && bits(raw) !== '';
    case 'bitsExact': return bits(raw) === bits(f.answer);
    case 'hex': return hex(raw) !== '' && strip0(hex(raw)) === strip0(hex(f.answer));
    case 'numSet': {
      const g = tokens(raw).map((t) => numbers(t)[0]).filter((v) => v !== undefined), left = [...f.answer];
      if (g.length !== left.length) return false;
      return g.every((v) => { const i = left.findIndex((a) => Math.abs(a - v) <= tol); if (i < 0) return false; left.splice(i, 1); return true; });
    }
    case 'sequence': {
      const g = tokens(String(raw ?? '').replace(/,/g, ' '));
      return g.length === f.answer.length && g.every((v, i) => v.toLowerCase() === String(f.answer[i]).toLowerCase() || String(f.answer[i]).toLowerCase().endsWith('-' + v.toLowerCase()));
    }
    case 'textExact': return String(raw ?? '').trim() === String(f.answer);
    default: return String(raw ?? '').trim().toLowerCase() === String(f.answer).trim().toLowerCase();
  }
}

/** The unit a field asks for if the answer came without one: still right here, but the exam wants it written down. */
export function missingUnit(f, raw) {
  if (f.kind !== 'num' && f.kind !== 'int') return null;
  const u = /(?:\bin |\()(€|\$|%|Stück|Minuten|min|Stunden|h|ns|ms|Tagen?|kg|t|units)(?![\wäöü])/.exec(f.label)?.[1];
  return u && !/[A-Za-zÄÖÜäöü€$%]/.test(String(raw).replace(/^[^=]*=/, '')) ? u : null;
}

/** Points per task: correct share of fields, rounded to half points; first wrong field is reported. */
export function gradeTask(task, raws, pts = task.points) {
  const ok = task.fields.map((f) => checkField(f, raws[f.id]));
  const share = ok.filter(Boolean).length / ok.length;
  const bad = ok.indexOf(false);
  return { ok, max: pts, got: share === 1 ? pts : Math.floor(share * pts * 2) / 2, first: bad < 0 ? null : task.fields[bad] };
}

export const showAnswer = (f) => Array.isArray(f.answer) ? f.answer.map((v) => typeof v === 'number' ? String(v).replace('.', ',') : v).join(f.kind === 'numSet' ? ' ; ' : ' → ')
  : typeof f.answer === 'number' ? String(f.answer).replace('.', ',') : String(f.answer);

/** Expected-answer rubric in one shape, whatever the extraction produced. */
export function rubricOf(item, pts) {
  let r = item.rubric; if (typeof r === 'string') r = [r];
  r = (Array.isArray(r) ? r : []).map((x) => typeof x === 'string' ? { label: x } : { label: x.point ?? x.label ?? x.text ?? x.criterion ?? JSON.stringify(x), pts: Number(x.p ?? x.pts ?? x.points) || 0 });
  if (!r.length) r = [{ label: 'Antwort stimmt inhaltlich mit der Musterlösung überein' }];
  const sum = r.reduce((s, x) => s + (x.pts || 0), 0);
  if (!sum || r.some((x) => !x.pts)) return r.map((x) => ({ ...x, pts: Math.round((pts / r.length) * 100) / 100 }));
  return Math.abs(sum - pts) < 0.01 ? r : r.map((x) => ({ ...x, pts: Math.round((x.pts * pts / sum) * 100) / 100 }));
}

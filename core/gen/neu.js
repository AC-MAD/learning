/** Task generators, third set: Logistik, BWL, Marketing (English), Rechnerarchitektur, Wirtschaftsinformatik. Pure functions, same seed = same task. */
import { rng } from './rechner.js';

const rd = (v, d = 2) => { const k = 10 ** d; return Math.round(v * k + Math.sign(v) * 1e-7) / k; };
/** German number: thousands dot, decimal comma, real minus. fix = always show d places */
const z = (v, d = 2, fix = false) => {
  const a = Math.abs(rd(v, d)), [i, k] = (fix ? a.toFixed(d) : String(a)).split('.');
  return (rd(v, d) < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+$)/g, '.') + (k ? ',' + k : '');
};
const eur = (v) => (Number.isInteger(rd(v)) ? z(v) : z(v, 2, true)) + ' €';
const en = (v, d = 2) => (v < 0 ? '−' : '') + Math.abs(rd(v, d)).toLocaleString('en-US', { maximumFractionDigits: d });
const usd = (v) => (v < 0 ? '−$' : '$') + en(Math.abs(v));
const num = (id, label, v, d = 2, tol = d === 1 ? 0.06 : 0.011) => ({ id, label, kind: 'num', answer: rd(v, d), tol });
const int = (id, label, v) => ({ id, label, kind: 'int', answer: String(v) });
const choice = (id, label, options, answer) => ({ id, label, kind: 'choice', options, answer });
const sum = (l) => l.reduce((s, x) => s + x, 0);
const shuffle = (r, l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = r.int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- Logistik ---------- */

/** LOG-T19: productivity, economic efficiency, and both ways to raise productivity by p % */
export function productivity(seed, prm) {
  const r = rng(seed);
  const S = [
    { t: 'Die Nordblech GmbH stellt aus {I} kg Blech {O} Dosen her. Ein kg Blech kostet {c}, eine Dose bringt {s}.', i: 'kg', o: 'Dosen', c: [2, 8], m: [10, 50] },
    { t: 'Die Kurier Falk GmbH stellt mit {I} Fahrerstunden {O} Pakete zu. Eine Fahrerstunde kostet {c}, ein Paket bringt {s}.', i: 'Fahrerstunden', one: 'Fahrerstunde', o: 'Pakete', c: [18, 32], m: [12, 40] },
    { t: 'Das Lager der Hansa Teile GmbH packt mit {I} Arbeitsstunden {O} Sendungen. Eine Arbeitsstunde kostet {c}, eine Sendung bringt {s}.', i: 'Arbeitsstunden', one: 'Arbeitsstunde', o: 'Sendungen', c: [20, 36], m: [10, 40] },
    { t: 'Die Bäckerei Lindner backt aus {I} kg Teig {O} Brötchen. Ein kg Teig kostet {c}, ein Brötchen bringt {s}.', i: 'kg', o: 'Brötchen', c: [2, 6], m: [10, 25] },
    { t: 'Die Druckerei Moor druckt mit {I} Rollen Papier {O} Kataloge. Eine Rolle Papier kostet {c}, ein Katalog bringt {s}.', i: 'Rollen', one: 'Rolle', o: 'Kataloge', c: [40, 90], m: [40, 200] }];
  let q = prm;
  while (!q) {
    const k = r.int(0, S.length - 1), per = r.int(...S[k].m), c = r.int(...S[k].c), w = r.pick([0.8, 0.9, 1, 1.1, 1.2, 1.25, 1.4, 1.5, 1.6, 2]), p = r.pick([10, 20, 25, 30, 40, 50, 60]), cent = (w * c * 100) / per;
    if (Math.abs(cent - Math.round(cent)) < 1e-9 && cent >= 5 && (per * p) % 100 === 0) q = { k, per, c, s: Math.round(cent) / 100, p, I: r.int(2, 40) * 10 };
  }
  const { k, per, c, s, p, I } = q, C = S[k], O = I * per, w = (O * s) / (I * c), n = (per * (100 + p)) / 100, X = n * I, Y = O / n, one = C.one || C.i;
  return { type: 'productivity', seed, points: 5,
    prompt: C.t.replace('{I}', z(I)).replace('{O}', z(O)).replace('{c}', eur(c)).replace('{s}', eur(s)) + `\nBerechnen Sie Produktivität und Wirtschaftlichkeit. Die Produktivität soll um ${p} % steigen: Welcher Output ist bei gleichem Input nötig, welcher Input bei gleichem Output? Runden Sie auf 2 Nachkommastellen.`,
    fields: [num('p', `Produktivität in ${C.o} je ${one}`, per), num('w', 'Wirtschaftlichkeit (ohne Einheit)', w), num('x', `Nötiger Output bei gleichem Input in ${C.o}`, X), num('y', `Nötiger Input bei gleichem Output in ${C.i}`, Y)],
    steps: [{ do: `Produktivität = ${z(O)} / ${z(I)} = ${z(per)} ${C.o} je ${one}`, why: 'Output-Menge geteilt durch Input-Menge. Preise kommen hier nicht vor.' },
      { do: `Wirtschaftlichkeit = (${z(O)} · ${eur(s)}) / (${z(I)} · ${eur(c)}) = ${eur(O * s)} / ${eur(I * c)} = ${z(w)}`, why: `Ertrag geteilt durch Aufwand. ${w > 1 + 1e-9 ? 'Über 1 bleibt Gewinn.' : w < 1 - 1e-9 ? 'Unter 1 entsteht Verlust.' : 'Genau 1 deckt nur die Kosten.'}` },
      { do: `Neue Produktivität = ${z(per)} · ${z(1 + p / 100)} = ${z(n)} ${C.o} je ${one}`, why: `${p} % mehr heißt: mal ${z(1 + p / 100)}.` },
      { do: `Gleicher Input: ${z(n)} · ${z(I)} = ${z(X)} ${C.o}`, why: 'Maximalprinzip: mit dem gleichen Einsatz mehr herausholen.' },
      { do: `Gleicher Output: ${z(O)} / ${z(n)} = ${z(Y)} ${C.i}`, why: 'Minimalprinzip: das gleiche Ergebnis mit weniger Einsatz.' }],
    trap: `Den Input einfach um ${p} % gekürzt (${z(I * (1 - p / 100))} ${C.i}). Richtig ist geteilt durch ${z(1 + p / 100)}, also ${z(Y)} ${C.i}.`, seenIn: [] };
}

/** LOG-T19: Lieferbereitschaftsgrad, single and cumulated count */
export function serviceLevel(seed, prm) {
  const r = rng(seed), P = r.pick(['Rapid Schrauben GmbH', 'Kleber Kunststoff GmbH', 'Weber Lacke GmbH', 'Falk Verpackung GmbH']);
  const calc = (soll, ist) => { let a = 0, b = 0; const cs = soll.map((x) => (a += x)), ci = ist.map((x) => (b += x)); return { cs, ci, e: soll.filter((x, i) => x === ist[i]).length, k: cs.filter((x, i) => x === ci[i]).length }; };
  let q = prm;
  while (!q) {
    const n = r.pick([5, 5, 6]), T = r.int(4, 20) * 10, vary = r.int(0, 9) < 3, soll = Array.from({ length: n }, () => (vary ? T + r.int(-2, 2) * 10 : T)); let c = 0;
    const ist = soll.map((x) => { const u = r.int(0, 9), d = c !== 0 && u < 6 ? -c : u < 7 ? 0 : r.pick([-1, 1, -1]) * r.int(1, 8); c += d; return x + d; });
    const v = calc(soll, ist);
    if (v.e && v.k && v.e + v.k < 2 * n && (v.e !== v.k || r.int(0, 3) === 0)) q = { soll, ist };
  }
  const { soll, ist } = q, n = soll.length, v = calc(soll, ist), yes = (a, b) => a.map((x, i) => (x === b[i] ? i + 1 : 0)).filter(Boolean).join(', ');
  return { type: 'serviceLevel', seed, points: 4,
    prompt: `Die ${P} hat in einem Monat ${n} Lieferungen geschickt. Eine Lieferung gilt nur dann als erfüllt, wenn die Menge exakt stimmt.\nBerechnen Sie den Lieferbereitschaftsgrad erst einzeln gezählt, dann kumuliert gezählt (aufaddierte Ist-Menge gegen aufaddierte Soll-Menge). Runden Sie auf 2 Nachkommastellen.`,
    table: { head: ['Lieferung', 'Soll in Stück', 'Ist in Stück'], rows: soll.map((x, i) => [i + 1, x, ist[i]]) },
    fields: [num('e', 'Lieferbereitschaftsgrad einzeln in %', (v.e / n) * 100), int('s', 'Kumulierte Ist-Menge nach der letzten Lieferung in Stück', v.ci[n - 1]), num('k', 'Lieferbereitschaftsgrad kumuliert in %', (v.k / n) * 100)],
    steps: [{ do: `Exakt erfüllt: Lieferung ${yes(soll, ist)}\nLBG einzeln = ${v.e} / ${n} = ${z((v.e / n) * 100)} %`, why: 'Zahl der exakt erfüllten Lieferungen geteilt durch alle Lieferungen. Zu viel zählt genauso als Fehler wie zu wenig.' },
      { do: `Soll kumuliert: ${v.cs.map((x) => z(x)).join('; ')}\nIst kumuliert: ${v.ci.map((x) => z(x)).join('; ')}`, why: 'Jede neue Lieferung auf die bisherige Summe addieren.' },
      { do: `Gleich nach Lieferung ${yes(v.cs, v.ci)}\nLBG kumuliert = ${v.k} / ${n} = ${z((v.k / n) * 100)} %`, why: v.k > v.e ? 'Eine Lieferung kann hier einen früheren Fehler ausgleichen, deshalb ist der Wert höher.' : v.k < v.e ? 'Ein nicht ausgeglichener Fehler wirkt auf die folgenden Lieferungen weiter, deshalb ist der Wert niedriger.' : 'Hier ergeben beide Zählweisen denselben Wert.' }],
    trap: 'Nicht angegeben, wie gezählt wurde. Dieselbe Leistung ergibt je nach Zählweise zwei verschiedene Werte.', seenIn: [] };
}

/** LOG-T11: automatic process, then manual process, surcharges in percent, recovery only on the execution */
export function orderTimePct(seed, prm) {
  const r = rng(seed), O = ['Vor dem manuellen Prozess entsteht ein Rückstau', 'Der manuelle Prozess wartet auf Teile', 'Nichts, beide sind genau gleich schnell'];
  const ta = (q) => ((q.ra * 10 + q.n * q.ga) * (100 + q.va)) / 1000, tm = (q) => (q.rm * 10 * (100 + q.v) + q.n * q.gm * (100 + q.v + q.e)) / 1000; // g in tenths of a minute
  let q = prm; const mode = r.pick([0, 0, 0, 0, 1, 1, 1, 1, 2]);
  while (!q) {
    const c = { n: r.int(2, 20) * 10, rm: r.int(2, 12) * 5, gm: r.int(8, 60), v: r.pick([4, 5, 8, 10, 12]), e: r.pick([5, 8, 10, 12, 15]), va: r.pick([2, 3, 4, 5, 6, 8, 10]) };
    if (mode < 2) { c.ra = r.int(2, 16) * 5; c.ga = Math.max(5, Math.round((c.gm * r.int(75, 145)) / 100)); const d = tm(c) / ta(c) - 1; if (mode === 0 ? d > 0.03 && d < 0.4 : d < -0.03 && d > -0.4) q = c; }
    else { const X = (tm(c) * 1000) / (100 + c.va); if (Math.abs(X - Math.round(X)) > 1e-6) continue; for (let g = 5; g <= 80 && !q; g++) { const ra = (Math.round(X) - c.n * g) / 10; if (Number.isInteger(ra) && ra >= 5 && ra <= 60) q = { ...c, ga: g, ra }; } }
  }
  const { n, ra, ga, va, rm, gm, v, e } = q, A = rd(ta(q)), M = rd(tm(q)), a = ga / 10, m = gm / 10, i = Math.abs(A - M) < 1e-9 ? 2 : M > A ? 0 : 1, fa = 1 + va / 100, fr = 1 + v / 100, fe = 1 + (v + e) / 100;
  return { type: 'orderTimePct', seed, points: 6,
    prompt: `Ein Los von ${n} Stück läuft zuerst durch einen automatischen und danach durch einen manuellen Prozess. Die Zuschläge beziehen sich auf die jeweilige Grundzeit und werden addiert. Der Verteilzeitsatz gilt für Rüsten und Ausführung, der Erholzeitsatz nur für die Ausführung.\nBerechnen Sie die Belegungszeit und die Auftragszeit. Was passiert zwischen den beiden Prozessen, wenn laufend solche Lose kommen? Runden Sie erst das Endergebnis auf 2 Nachkommastellen.`,
    table: { head: ['Prozess', 'Rüstgrundzeit in min', 'Grundzeit in min je Stück', 'Verteilzeitsatz in %', 'Erholzeitsatz in %'], rows: [['automatisch', ra, z(a), va, 'entfällt'], ['manuell', rm, z(m), v, e]] },
    fields: [num('b', 'Belegungszeit (automatisch) in min', A), num('t', 'Zeit je Einheit (manuell) in min', m * fe, 3, 0.006), num('a', 'Auftragszeit (manuell) in min', M), choice('q', 'Zwischen den Prozessen', O, O[i])],
    steps: [{ do: `Automatisch: Rüsten ${ra} · ${z(fa)} = ${z(ra * fa)} min, je Stück ${z(a)} · ${z(fa)} = ${z(a * fa, 3)} min`, why: 'Eine Maschine wird nicht müde, deshalb gibt es nur den Verteilzeitzuschlag.' },
      { do: `Belegungszeit = ${z(ra * fa)} + ${n} · ${z(a * fa, 3)} = ${z(A)} min`, why: 'Einmal rüsten, dann jedes Stück ausführen.' },
      { do: `Manuell: Rüsten ${rm} · ${z(fr)} = ${z(rm * fr)} min, je Stück ${z(m)} · (1 + ${z(v / 100)} + ${z(e / 100)}) = ${z(m * fe, 3)} min`, why: 'Beim Rüsten nur Verteilzeit, bei der Ausführung Verteilzeit und Erholung. Die Sätze werden addiert.' },
      { do: `Auftragszeit = ${z(rm * fr)} + ${n} · ${z(m * fe, 3)} = ${z(M)} min`, why: 'Gleiche Formel wie bei der Maschine: T = t_r + n_L · t_e.' },
      { do: `${z(A)} min gegen ${z(M)} min: ${O[i]}`, why: ['Der Automat liefert schneller, als von Hand verarbeitet wird. Vor der langsameren Station sammeln sich Teile.', 'Der erste Prozess ist der langsamere und bestimmt das Tempo.', 'Beide brauchen für ein Los gleich lange, es entsteht kein Stau.'][i] }],
    trap: 'Den Erholzeitsatz auch auf das Rüsten oder auf die Maschine angewendet.', seenIn: [] };
}

/** LOG-T18: relative market share, BCG field, strategy */
export function relativeShare(seed, prm) {
  const r = rng(seed), F = ['Question Mark', 'Star', 'Cash Cow', 'Poor Dog'];
  const T = ['Offensive: gezielt investieren und Anteil ausbauen', 'Investition: weiter investieren und Position halten', 'Abschöpfung: wenig investieren und Überschüsse nutzen', 'Desinvestition: aussteigen'];
  const N = r.pick([['Akkuschrauber', 'Bohrwerk'], ['Saugroboter', 'Cleanix'], ['E-Bike', 'Radwerk'], ['Kaffeemaschine', 'Barista Plus'], ['Smartwatch', 'Tikko'], ['Gabelstapler', 'Hebefix']]);
  let q = prm; const w = r.int(0, 3);
  while (!q) {
    const a = r.int(4, 42), b = r.int(6, 45), c = r.int(2, b - 1), d = r.int(1, b - 1), hi = w === 1 || w === 2, g = r.pick(w < 2 ? [6, 7, 8, 9, 10, 12, 14, 15, 18] : [0.5, 1, 1.5, 2, 2.5, 3, 4]);
    if (a + b + c + d <= 96 && Math.abs(a / b - 1) >= 0.1 && a / b < 6 && a / b > b / a === hi && Number.isInteger(rd((a / b) * 100, 6))) q = { a, k: shuffle(r, [b, c, d]), g };
  }
  const { a, k, g } = q, b = Math.max(...k), R = a / b, i = g > 5 ? (R > 1 ? 1 : 0) : R > 1 ? 2 : 3, L = ['A', 'B', 'C'];
  return { type: 'relativeShare', seed, points: 4,
    prompt: `Die ${N[1]} GmbH verkauft das Produkt ${N[0]}. Der Markt wächst um ${z(g)} % pro Jahr. Die Marktanteile stehen in der Tabelle.\nBerechnen Sie den relativen Marktanteil (2 Nachkommastellen). Ordnen Sie das Produkt in die BCG-Matrix ein (Grenzen: 5 % Marktwachstum, relativer Marktanteil 1,0) und nennen Sie die passende Strategie.`,
    table: { head: ['Anbieter', 'Marktanteil in %'], rows: [[`${N[1]} GmbH`, a], ...k.map((x, j) => [`Konkurrent ${L[j]}`, x])] },
    fields: [num('r', 'Relativer Marktanteil (ohne Einheit)', R), choice('f', 'Feld der BCG-Matrix', F, F[i]), choice('s', 'Strategie', T, T[i])],
    steps: [{ do: `Stärkster Konkurrent: ${L[k.indexOf(b)]} mit ${b} %`, why: 'Verglichen wird nur mit dem größten Konkurrenten, nicht mit der Summe.' },
      { do: `Relativer Marktanteil = ${a} / ${b} = ${z(R)}`, why: R > 1 ? 'Über 1 heißt: Das Unternehmen ist Marktführer.' : 'Unter 1 heißt: Ein anderer ist Marktführer.' },
      { do: `Wachstum ${z(g)} % ${g > 5 ? '> 5 %, also hoch' : '< 5 %, also niedrig'}; Anteil ${z(R)} ${R > 1 ? '> 1, also hoch' : '< 1, also niedrig'} ⇒ ${F[i]}`, why: 'Beide Achsen zusammen ergeben das Feld.' },
      { do: T[i], why: ['Der Markt wächst, aber der Anteil ist noch klein. Nur mit Geld wird daraus ein Star.', 'Der Markt wächst weiter, dafür braucht der Marktführer laufend Geld.', 'Der Markt wächst kaum noch. Das Produkt bringt mehr ein, als es kostet, und bezahlt neue Produkte.', 'Wenig Wachstum und ein kleiner Anteil: Neues Geld lohnt sich hier meist nicht.'][i] }],
    trap: 'Den eigenen Anteil durch den Gesamtmarkt oder durch die Summe der Konkurrenten geteilt.', seenIn: [] };
}

/** LOG-T21: cumulative figures (Fortschrittszahlen), quantity lead or lag in days of demand */
export function progress(seed, prm) {
  const r = rng(seed), O = ['Mengenvorlauf', 'Mengenrückstand', 'genau im Plan'];
  let q = prm; const mode = r.pick([0, 0, 0, 0, 1, 1, 1, 1, 2]);
  while (!q) {
    const d = r.pick([20, 40, 60, 80, 100, 120, 200]), two = r.int(0, 2) === 0, soll = [0, 1, 2, 3, 4, 5].map((i) => (two ? (i % 2 ? 0 : 2 * d) : d));
    const ist = soll.map((x) => Math.max(0, x + (r.pick([-4, -3, -2, -1, 0, 0, 1, 2, 3, 4]) * d) / 4)), k = r.int(3, 6), D = sum(ist.slice(0, k)) - sum(soll.slice(0, k));
    if (Math.abs(D) <= 3 * d && (mode === 0 ? D > 0 : mode === 1 ? D < 0 : D === 0) && ist.some((x, i) => x !== soll[i])) q = { d, soll, ist, k };
  }
  const { d, soll, ist, k } = q, a = soll.slice(0, k), b = ist.slice(0, k), S = sum(a), I = sum(b), D = I - S, i = D > 0 ? 0 : D < 0 ? 1 : 2;
  return { type: 'progress', seed, points: 5,
    prompt: `Ein Zulieferer steuert seine Lieferungen mit Fortschrittszahlen. Der Kunde braucht gleichmäßig ${d} Stück pro Tag. Die Tabelle zeigt die geplanten und die tatsächlichen Liefermengen je Tag.\nBestimmen Sie die Fortschrittszahlen (kumulierte Mengen) nach Tag ${k} und beurteilen Sie die Lage. Wie vielen Tagen Bedarf entspricht der Abstand?`,
    table: { head: ['Tag', 'Soll-Lieferung in Stück', 'Ist-Lieferung in Stück'], rows: soll.map((x, j) => [j + 1, x, ist[j]]) },
    fields: [int('s', `Fortschrittszahl Soll nach Tag ${k} in Stück`, S), int('i', `Fortschrittszahl Ist nach Tag ${k} in Stück`, I), int('d', 'Abstand in Stück (ohne Vorzeichen)', Math.abs(D)), choice('l', 'Lage', O, O[i]), num('t', 'Abstand in Tagen Bedarf (ohne Vorzeichen)', Math.abs(D) / d)],
    steps: [{ do: `Soll: ${a.join(' + ')} = ${z(S)}`, why: `Alle geplanten Mengen von Tag 1 bis Tag ${k} addieren. Spätere Tage zählen noch nicht.` }, { do: `Ist: ${b.join(' + ')} = ${z(I)}`, why: 'Genauso mit den tatsächlichen Lieferungen.' },
      { do: `Abstand = ${z(I)} − ${z(S)} = ${z(D)} Stück ⇒ ${O[i]}`, why: D > 0 ? 'Ist liegt über Soll, es wurde mehr geliefert als geplant.' : D < 0 ? 'Ist liegt unter Soll, es fehlt Ware.' : 'Ist und Soll sind gleich, obwohl einzelne Tage abweichen.' },
      { do: `${z(Math.abs(D))} / ${d} = ${z(Math.abs(D) / d)} Tage`, why: D > 0 ? 'So lange reicht der Vorsprung beim Kunden.' : D < 0 ? 'So viel Tagesbedarf muss nachgeliefert werden.' : 'Kein Vorsprung und kein Rückstand.' }],
    trap: `Nur Tag ${k} verglichen statt der aufaddierten Mengen, oder die Tage nach Tag ${k} mitgezählt.`, seenIn: [] };
}

/* ---------- BWL ---------- */

/** BWL-T10: location choice before and after tax, structure as in lecture exercise 2.4 */
export function location(seed, prm) {
  const r = rng(seed), W = r.pick([['Schneefräsen', 'Alpin Motor AG'], ['Fahrradanhänger', 'Radlust AG'], ['Industriepumpen', 'Hydro Nord AG'], ['Büroküchen', 'Kochwerk AG'], ['Bootsmotoren', 'Seewind AG']]);
  const want = r.int(0, 1) === 1, best = (l) => l.indexOf(Math.max(...l)), gap = (l) => { const s = [...l].sort((a, b) => b - a); return (s[0] - s[1]) / s[0]; };
  const calc = (q) => { const v = q.c.map((x) => q.n * (q.p - x.w * q.h - q.o - x.t) - x.v); return { v, a: v.map((x, i) => (x * (100 - q.c[i].s)) / 100) }; };
  let q = prm;
  while (!q) {
    const h = r.pick([10, 20, 40, 50, 80, 100]), n = r.pick([2000, 4000, 5000, 8000, 10000]), o = r.int(4, 40) * 50, u = h * r.pick([1, 2, 3]), L = shuffle(r, ['Italien', 'Irland', 'Polen', 'Portugal', 'Spanien', 'Tschechien', 'Estland', 'Ungarn']);
    const c = [{ l: 'Deutschland', w: r.int(50, 64) / 2, t: 0, v: 0, s: r.int(28, 32) }, ...[0, 1].map((i) => ({ l: L[i], w: r.int(26, 46) / 2, t: Math.max(5, Math.round((u * r.int(1, 3)) / 5) * 5), v: Math.round((n * h * r.int(1, 6)) / 100000) * 100000, s: r.int(10, 35) }))];
    const p = Math.ceil((o + c[0].w * h * r.pick([1.1, 1.15, 1.2, 1.3])) / 50) * 50, k = { h, n, o, p, c }, e = calc(k);
    if (c.slice(1).every((x) => x.v > 0) && c.every((x) => x.t < 0.2 * p) && Math.min(...e.v) > 0 && gap(e.v) > 0.04 && gap(e.a) > 0.04 && (best(e.v) !== best(e.a)) === want && (want || new Set(c.map((x) => x.s)).size === 3)) q = k;
  }
  const { h, n, o, p, c } = q, { v, a } = calc(q), i = best(v), j = best(a), O = c.map((x) => x.l);
  return { type: 'location', seed, points: 7,
    prompt: `Die ${W[1]} plant ein Zweigwerk für ${W[0]}. Pro Jahr sollen ${z(n)} Stück hergestellt und verkauft werden. Ein Stück braucht an jedem Standort ${h} Arbeitsstunden, der sonstige Aufwand beträgt ${eur(o)} je Stück, der Verkaufspreis ${eur(p)} je Stück. Die übrigen Werte stehen in der Tabelle.\nBerechnen Sie den Gewinn vor Steuern pro Jahr für jeden Standort. Welcher Standort ist vor Steuern am besten, welcher nach Steuern?`,
    table: { head: ['', ...O], rows: [['Arbeitskosten in € je Stunde', ...c.map((x) => z(x.w, 2, true))], ['Zusätzliche Transportkosten in € je Stück', ...c.map((x) => z(x.t))], ['Zusätzlicher Verwaltungsaufwand in € pro Jahr', ...c.map((x) => z(x.v))], ['Effektiver Steuersatz in %', ...c.map((x) => x.s)]] },
    fields: [...c.map((x, m) => num(`v${m + 1}`, `${x.l}: Gewinn vor Steuern in €`, v[m], 2, 0.5)), choice('b', 'Bester Standort vor Steuern', O, O[i]), num('n', 'Höchster Gewinn nach Steuern in €', a[j], 2, 0.5), choice('a', 'Bester Standort nach Steuern', O, O[j])],
    steps: [...c.map((x, m) => ({ do: `${x.l}: ${z(n)} · (${z(p)} − ${z(x.w)} · ${h} − ${z(o)} − ${z(x.t)}) − ${z(x.v)} = ${eur(v[m])}`, why: m ? 'Vom Preis die Kosten je Stück abziehen, mal Menge. Der Verwaltungsaufwand fällt einmal im Jahr an.' : 'Im Inland gibt es keine zusätzlichen Transport- und Verwaltungskosten.' })),
      { do: `Vor Steuern: ${O[i]}`, why: 'Höchster Gewinn vor Steuern.' }, { do: c.map((x, m) => `${x.l}: ${eur(v[m])} · ${z(1 - x.s / 100)} = ${eur(a[m])}`).join('\n'), why: 'Es bleibt der Anteil 1 minus Steuersatz.' },
      { do: `Nach Steuern: ${O[j]}`, why: i === j ? 'Die Steuer ändert die Reihenfolge an der Spitze hier nicht.' : `Die niedrigere Steuer gleicht den kleineren Gewinn vor Steuern mehr als aus, deshalb verliert ${O[i]} den ersten Platz.` }],
    trap: 'Den Verwaltungsaufwand pro Jahr mit der Stückzahl multipliziert oder nur die Löhne verglichen.', seenIn: [] };
}

/** BWL-T15: extra revenue, extra profit, payback time, structure as in lecture exercise 3.4 */
export function payback(seed, prm) {
  const r = rng(seed), hotel = prm ? prm.hotel : r.int(0, 2) > 0, ok = (I, G, m) => I / G >= 0.8 && I / G <= 12 && Math.abs(I / G - m) >= 0.3;
  let q = prm;
  while (!q) {
    const v = r.pick([20, 25, 30, 35, 40, 50]), m = r.int(2, 8);
    if (hotel) { const c = { hotel, v, m, x: r.pick([20, 40, 60, 80]), a: r.int(12, 28) * 5, d: r.int(2, 8) * 5, o1: r.int(10, 14) * 5, e: r.int(1, 3) * 5, i: r.int(6, 40) * 1000 }; const G = c.x * 3.65 * ((c.o1 + c.e) * (c.a + c.d) - c.o1 * c.a) * (1 - v / 100); if (ok(c.x * c.i, G, m)) q = c; }
    else { const c = { hotel, v, m, x: r.int(4, 40) * 500, a: r.int(4, 40), d: 0, y: 0, i: r.int(4, 120) * 5000 }; c.y = c.x + r.int(1, 8) * 500; c.d = r.int(0, 3); const G = (c.y * (c.a + c.d) - c.x * c.a) * (1 - v / 100); if (ok(c.i, G, m)) q = c; }
  }
  const { v, m } = q, I = hotel ? q.x * q.i : q.i, U0 = hotel ? Math.round((q.x * 365 * q.o1 * q.a) / 100) : q.x * q.a, U1 = hotel ? Math.round((q.x * 365 * (q.o1 + q.e) * (q.a + q.d)) / 100) : q.y * (q.a + q.d), D = U1 - U0, G = D * (1 - v / 100), T = I / G, O = ['ja', 'nein'], u = T <= m ? 'ja' : 'nein';
  const N = r.pick(hotel ? ['Waldblick', 'Strandkrone', 'Am Stadttor', 'Bergfrieden'] : ['Druckerei Moor GmbH', 'Schreinerei Holt GmbH', 'Kerzen Lohe GmbH', 'Brauerei Tann GmbH']);
  const p = hotel ? `Das Hotel „${N}“ hat ${q.x} Zimmer und will alle modernisieren. Das kostet ${eur(q.i)} pro Zimmer. Der Zimmerpreis steigt dadurch von ${eur(q.a)} auf ${eur(q.a + q.d)} pro Nacht, die Auslastung von ${q.o1} % auf ${q.o1 + q.e} %. Rechnen Sie mit 365 Tagen.`
    : `Die ${N} will eine neue Maschine für ${eur(q.i)} kaufen. Der Absatz steigt dadurch von ${z(q.x)} auf ${z(q.y)} Stück pro Jahr, der Verkaufspreis ${q.d ? `von ${eur(q.a)} auf ${eur(q.a + q.d)} je Stück` : `bleibt bei ${eur(q.a)} je Stück`}.`;
  return { type: 'payback', seed, points: 6,
    prompt: `${p} Zusätzliche variable Kosten betragen ${v} % der Umsatzsteigerung.\nBerechnen Sie den Jahresumsatz vorher und nachher, den zusätzlichen Gewinn pro Jahr und die Amortisationsdauer (2 Nachkommastellen). Zinsen, Steuern und Abschreibungen bleiben außer Acht. Die Geschäftsführung verlangt, dass sich das Geld in höchstens ${m} Jahren zurückverdient.`,
    fields: [num('a', 'Umsatz vorher in € pro Jahr', U0, 2, 0.5), num('b', 'Umsatz nachher in € pro Jahr', U1, 2, 0.5), num('g', 'Zusätzlicher Gewinn in € pro Jahr', G, 2, 0.5), num('t', 'Amortisationsdauer in Jahren', T), choice('u', 'Vorgabe erfüllt?', O, u)],
    steps: [{ do: hotel ? `Vorher: ${q.x} · 365 · ${z(q.o1 / 100)} · ${eur(q.a)} = ${eur(U0)}` : `Vorher: ${z(q.x)} · ${eur(q.a)} = ${eur(U0)}`, why: hotel ? 'Zimmer mal Tage mal Auslastung ergibt die verkauften Nächte, mal Preis den Umsatz.' : 'Menge mal Preis.' },
      { do: hotel ? `Nachher: ${q.x} · 365 · ${z((q.o1 + q.e) / 100)} · ${eur(q.a + q.d)} = ${eur(U1)}` : `Nachher: ${z(q.y)} · ${eur(q.a + q.d)} = ${eur(U1)}`, why: 'Gleiche Rechnung mit den neuen Werten.' },
      { do: `Umsatzsteigerung = ${eur(U1)} − ${eur(U0)} = ${eur(D)}`, why: 'Nur die Veränderung hat mit der Investition zu tun.' },
      { do: `Zusätzlicher Gewinn = ${eur(D)} · (1 − ${z(v / 100)}) = ${eur(G)}`, why: `${v} % der Umsatzsteigerung gehen für variable Kosten weg.` },
      { do: `Amortisationsdauer = ${hotel ? `(${q.x} · ${eur(q.i)}) / ${eur(G)} = ${eur(I)} / ${eur(G)}` : `${eur(I)} / ${eur(G)}`} = ${z(T)} Jahre`, why: 'Investition geteilt durch das, was pro Jahr zusätzlich übrig bleibt.' },
      { do: `${z(T)} ${T <= m ? '≤' : '>'} ${m} ⇒ Vorgabe ${T <= m ? 'erfüllt' : 'nicht erfüllt'}`, why: 'Die Amortisationsdauer zeigt das Risiko, aber nicht den Gewinn nach dieser Zeit. Dazu gehört immer noch eine strategische Beurteilung.' }],
    trap: hotel ? 'Die Kosten pro Zimmer nicht mit der Zahl der Zimmer multipliziert oder durch den ganzen Umsatz geteilt.' : 'Durch den ganzen Umsatz statt durch den zusätzlichen Gewinn geteilt.', seenIn: [] };
}

/** BWL-T04: from an inventory list to the balance sheet */
export function balance(seed, prm) {
  const r = rng(seed), P = { a: [['Grundstück mit Lagerhalle', 100, 600], ['Maschinen', 40, 300], ['Lieferwagen', 20, 90], ['Büroausstattung', 5, 40], ['Dauerhaft genutzte Software-Lizenz', 5, 40], ['Langfristige Beteiligung an einem Zulieferer', 30, 150]],
    u: [['Rohstoffe', 10, 90], ['Fertige Erzeugnisse', 15, 120], ['Forderungen an Kunden', 20, 150], ['Bankguthaben', 10, 100], ['Kassenbestand', 1, 9]], f: [['Bankdarlehen', 50, 350], ['Offene Rechnungen von Lieferanten', 10, 90], ['Noch nicht gezahlte Steuern', 2, 25], ['Rückstellung für Garantiefälle', 3, 25], ['Erhaltene Anzahlungen von Kunden', 3, 30]] };
  const tot = (l, g) => sum(l.filter((x) => x.g === g).map((x) => x.v));
  let l = prm;
  while (!l) {
    const pick = (g, n) => shuffle(r, P[g]).slice(0, n).map(([t, lo, hi]) => ({ g, t, v: r.int(lo, hi) * 1000 })), c = [...pick('a', r.int(3, 4)), ...pick('u', r.int(3, 4)), ...pick('f', r.int(2, 3))], q = 1 - tot(c, 'f') / (tot(c, 'a') + tot(c, 'u'));
    if (c.length <= 10 && q > 0.1 && q < 0.75) l = shuffle(r, c);
  }
  const A = tot(l, 'a'), U = tot(l, 'u'), F = tot(l, 'f'), B = A + U, E = B - F, line = (g) => l.filter((x) => x.g === g), show = (g) => `${line(g).map((x) => x.t).join(', ')}:\n${line(g).map((x) => z(x.v)).join(' + ')} = ${eur(tot(l, g))}`;
  const N = r.pick(['Tischlerei Brandt GmbH', 'Nordlicht Lampen GmbH', 'Mühlen Paper GmbH', 'Velten Metall GmbH']);
  return { type: 'balance', seed, points: 5,
    prompt: `Die ${N} hat zum 31.12. diese Posten aufgenommen. Ordnen Sie alle Posten den Seiten der Bilanz zu und berechnen Sie Anlagevermögen, Umlaufvermögen, Fremdkapital, Eigenkapital und Bilanzsumme.`,
    table: { head: ['Posten', 'Wert in €'], rows: l.map((x) => [x.t, z(x.v)]) },
    fields: [num('a', 'Anlagevermögen in €', A, 2, 0.5), num('u', 'Umlaufvermögen in €', U, 2, 0.5), num('f', 'Fremdkapital in €', F, 2, 0.5), num('e', 'Eigenkapital in €', E, 2, 0.5), num('b', 'Bilanzsumme in €', B, 2, 0.5)],
    steps: [{ do: `Anlagevermögen: ${show('a')}`, why: 'Alles, was dem Betrieb dauerhaft dient.' }, { do: `Umlaufvermögen: ${show('u')}`, why: 'Alles, was verbraucht, verkauft oder bald zu Geld wird.' },
      { do: `Fremdkapital: ${show('f')}`, why: 'Alles, was der Betrieb anderen schuldet, auch wenn die Höhe noch nicht ganz sicher ist (Rückstellung).' }, { do: `Bilanzsumme = ${eur(A)} + ${eur(U)} = ${eur(B)}`, why: 'Summe der Aktivseite. Die Passivseite muss genauso groß sein.' },
      { do: `Eigenkapital = ${eur(B)} − ${eur(F)} = ${eur(E)}`, why: 'Vermögen minus Schulden. Das Eigenkapital steht nie in der Liste, es ist der Rest.' }],
    trap: 'Forderungen und Verbindlichkeiten verwechselt. Forderung heißt: Kunden schulden uns Geld, also Vermögen.', seenIn: [] };
}

/** BWL-T04: size class, two of three criteria on two consecutive dates. No value between 200 and 250 employees: the slide says 200, the law (§ 267 HGB) says 250. */
export function sizeClass(seed, prm) {
  const r = rng(seed), K = ['Kleinstkapitalgesellschaft', 'kleine Kapitalgesellschaft', 'mittelgroße Kapitalgesellschaft', 'große Kapitalgesellschaft'], S = ['kleinst', 'klein', 'mittelgroß', 'groß'];
  const L = [[450000, 7500000, 25000000], [900000, 15000000, 50000000], [10, 50, 200]], lev = (x, i) => L[i].filter((g) => x > g).length, cls = (t) => t.map(lev).sort((a, b) => a - b)[1];
  const R = [[[12, 42], [50, 720], [790, 2400], [2600, 9000]], [[25, 85], [100, 1440], [1560, 4800], [5200, 15000]], [[2, 9], [12, 48], [55, 190], [260, 900]]];
  const val = (i, k) => r.int(...R[i][k]) * (i < 2 ? 10000 : 1);
  const fine = (x, i) => x > 1 && L[i].every((g) => Math.abs(x / g - 1) > 0.03) && !(i === 2 && x >= 200 && x <= 259);
  let q = prm; const once = r.int(0, 9) < 4, c1 = r.int(0, 3), near = (c) => (c === 0 ? 1 : c === 3 ? 2 : c + r.pick([-1, 1])), c2 = once ? near(c1) : c1, s0 = once ? c1 : r.int(0, 1) ? c1 : near(c1);
  while (!q) {
    const w = r.int(0, 3), o = w === 3 && c1 > 0 && c1 < 3 ? [c1 - 1, c1, c1 + 1] : [c1, c1, w === 0 ? c1 : Math.min(3, Math.max(0, c1 + r.pick([-1, 1])))], t1 = shuffle(r, o).map((k, i) => val(i, k));
    const t2 = t1.map((x, i) => { const y = (x * (once ? r.int(55, 180) : r.int(85, 120))) / 100; return i < 2 ? Math.round(y / 10000) * 10000 : Math.round(y); }); // the second year grows from the first
    if (t1.every(fine) && t2.every(fine) && cls(t1) === c1 && cls(t2) === c2) q = { s: s0, t: [t1, t2] };
  }
  const { s, t } = q, c = t.map(cls), e = c[0] === c[1] ? c[0] : s, N = r.pick(['Falter Textil GmbH', 'Quarz Technik GmbH', 'Lorenz Möbel GmbH', 'Kieler Netz GmbH']), Y = ['31.12.2025', '31.12.2026'], show = (x, i) => (i < 2 ? eur(x) : z(x));
  return { type: 'sizeClass', seed, points: 4,
    prompt: `Die ${N} ist nicht kapitalmarktorientiert. Bis zum Abschluss 2024 galt sie als ${K[s]}. Die Tabelle zeigt die Werte der zwei folgenden Bilanzstichtage.\nWelcher Größenklasse entsprechen die Werte jedes einzelnen Stichtags nach § 267 und § 267a HGB? Welche Größenklasse gilt für den Abschluss zum 31.12.2026?`,
    table: { head: ['Kriterium', ...Y], rows: ['Bilanzsumme in €', 'Umsatzerlöse in €', 'Arbeitnehmer im Jahresdurchschnitt'].map((x, i) => [x, z(t[0][i]), z(t[1][i])]) },
    fields: [choice('a', `Werte zum ${Y[0]}`, K, K[c[0]]), choice('b', `Werte zum ${Y[1]}`, K, K[c[1]]), choice('e', 'Geltende Größenklasse zum 31.12.2026', K, K[e])],
    steps: [{ do: 'kleinst bis 450.000 € / 900.000 € / 10\nklein bis 7.500.000 € / 15.000.000 € / 50\nmittelgroß bis 25.000.000 € / 50.000.000 € / 200', why: 'Reihenfolge: Bilanzsumme, Umsatzerlöse, Arbeitnehmer. Auf der Folie stehen 200 Arbeitnehmer, im Gesetz 250. Hier ist das Ergebnis mit beiden Zahlen gleich.' },
      ...t.map((x, d) => ({ do: `${Y[d]}: ${x.map((y, i) => `${show(y, i)} ⇒ ${S[lev(y, i)]}`).join(', ')}\nZusammen: ${S[c[d]]}`, why: 'Gesucht ist die kleinste Klasse, deren Grenzen bei mindestens zwei der drei Kriterien eingehalten sind.' })),
      { do: `Geltende Klasse: ${S[e]}`, why: c[0] !== c[1] ? `Die Werte haben sich nur an einem Stichtag geändert. Ein Wechsel braucht zwei Stichtage hintereinander, also bleibt es bei ${S[s]}.` : c[0] === s ? 'Beide Stichtage bestätigen die bisherige Klasse.' : `Beide Stichtage zeigen ${S[e]}. Damit gilt der Wechsel von ${S[s]} zu ${S[e]}.` }],
    trap: 'Nach einem einzigen Stichtag schon die Klasse gewechselt oder verlangt, dass alle drei Kriterien passen.', seenIn: [] };
}

/* ---------- Marketing (English) ---------- */

/** Net profit and ROI of two campaigns */
export function roi(seed, prm) {
  const r = rng(seed), N = r.pick([['Email campaign', 'Video campaign'], ['Radio spots', 'Influencer campaign'], ['Poster campaign', 'Search ads'], ['Trade fair', 'Online banners']]), firm = r.pick(['Brightleaf Tea', 'Northway Bikes', 'Lumo Lamps', 'Pinecrest Shoes']);
  let q = prm; const m0 = r.int(0, 2) === 0, clash = r.int(0, 2) === 0, top = (a, b) => (a > b ? 0 : 1);
  while (!q) {
    const m = m0, cs = [0, 0].map(() => { const C = r.int(4, 80) * 500, R = r.pick([-40, -25, -20, -10, 10, 20, 25, 30, 40, 50, 60, 75, 80, 100, 120, 150]), g = (C * (100 + R)) / 100, k = m ? r.pick([20, 25, 30, 40, 50]) : r.int(2, 45), x = m ? (g * 100) / k : g / k; return { C, R, k, x, g }; });
    if (cs.every((c) => Number.isInteger(c.x / (m ? 100 : 5)) && c.x <= 400000) && cs[0].R !== cs[1].R && Math.max(cs[0].R, cs[1].R) > 0 && cs[0].g - cs[0].C !== cs[1].g - cs[1].C && (top(cs[0].R, cs[1].R) !== top(cs[0].g - cs[0].C, cs[1].g - cs[1].C)) === clash) q = { m, cs };
  }
  const { m, cs } = q, G = cs.map((c) => (m ? (c.x * c.k) / 100 : c.x * c.k)), n = cs.map((c, i) => G[i] - c.C), R = n.map((x, i) => (x / cs[i].C) * 100), a = R[0] > R[1] ? 0 : 1, b = n[0] > n[1] ? 0 : 1;
  return { type: 'roi', seed, points: 6,
    prompt: `${firm} compares two advertising campaigns. The table shows the results. Calculate the net profit and the ROI of each campaign (ROI in percent). Which campaign has the higher ROI, which one the higher net profit? Enter a loss with a minus sign and large numbers without a comma, for example 12500.`,
    table: { head: ['Campaign', 'Cost ($)', m ? 'Extra sales revenue ($)' : 'Extra units sold', m ? 'Contribution margin (%)' : 'Contribution per unit ($)'], rows: cs.map((c, i) => [N[i], en(c.C), en(c.x), c.k]) },
    fields: [...[0, 1].flatMap((i) => [num('n' + (i + 1), `${N[i]}: net profit in $`, n[i], 2, 0.5), num('r' + (i + 1), `${N[i]}: ROI in %`, R[i], 1)]), choice('a', 'Higher ROI', N, N[a]), choice('b', 'Higher net profit', N, N[b])],
    steps: [...[0, 1].flatMap((i) => [{ do: `${N[i]}: contribution = ${m ? `$${en(cs[i].x)} × ${cs[i].k}%` : `${en(cs[i].x)} × $${cs[i].k}`} = $${en(G[i])}`, why: m ? 'Only the margin share of the extra revenue is left to pay for the campaign.' : 'Extra units times the contribution of each unit.' },
      { do: `Net profit = $${en(G[i])} − $${en(cs[i].C)} = ${usd(n[i])}\nROI = ${usd(n[i])} / $${en(cs[i].C)} × 100 = ${en(R[i])}%`, why: 'Subtract the campaign cost first, then divide by that cost.' }]),
      { do: `Higher ROI: ${N[a]}. Higher net profit: ${N[b]}.`, why: a === b ? 'The same campaign wins on both measures here.' : 'ROI is relative to the money spent, net profit is the total amount. A small campaign can have a high ROI and still earn less money.' }],
    trap: 'Dividing the contribution by the cost without subtracting the cost first. That gives a value 100 percentage points too high.', seenIn: [] };
}

/* ---------- Rechnerarchitektur ---------- */

const D = '0123456789ABCDEF';
const NAME = { 2: 'Binärsystem', 8: 'Oktalsystem', 10: 'Dezimalsystem', 16: 'Hexadezimalsystem' }, NUMB = { 2: 'Binärzahl', 8: 'Oktalzahl', 16: 'Hexadezimalzahl' };
const base = (n, b) => n.toString(b).toUpperCase();
const padTo = (s, k) => s.padStart(Math.ceil(s.length / k) * k, '0'), chunks = (s, k) => padTo(s, k).match(new RegExp(`.{${k}}`, 'g'));
const all = (x) => String(x).replace('.', ','); // every decimal place, comma
const bitf = (id, label, answer) => ({ id, label, kind: 'bitsExact', answer });
const digitField = (id, label, b, answer) => ({ id, label, kind: b === 2 ? 'bits' : 'hex', answer });
const divide = (n, b) => { const l = []; while (n > 0) { const q = Math.floor(n / b), m = n % b; l.push(`${n} : ${b} = ${q} Rest ${m}${m > 9 ? ` (${D[m]})` : ''}`); n = q; } return l.join('\n'); };

/** One number in all four systems */
export function octal(seed, prm) {
  const r = rng(seed), { n, g } = prm || { n: r.int(40, 1000), g: r.pick([2, 8, 10, 16]) }, B = [10, 2, 8, 16], o = base(n, 8), h = base(n, 16), b = base(n, 2);
  const lab = { 10: 'Dezimalzahl', 2: 'Binärzahl', 8: 'Oktalzahl', 16: 'Hexadezimalzahl' }, field = (x) => (x === 10 ? int('d10', lab[10], n) : digitField('d' + x, lab[x], x, base(n, x)));
  const three = { do: `Dreiergruppen: ${chunks(b, 3).map((x) => `${x} = ${parseInt(x, 2)}`).join(', ')} ⇒ ${o}(8)`, why: 'Drei Bit ergeben genau eine Oktalziffer, weil 2³ = 8. Von rechts gruppieren.' }, four = { do: `Vierergruppen: ${chunks(b, 4).map((x) => `${x} = ${D[parseInt(x, 2)]}`).join(', ')} ⇒ ${h}(16)`, why: 'Vier Bit ergeben genau eine Hexziffer, weil 2⁴ = 16.' };
  const place = (s, k) => ({ do: `${[...s].map((c, i) => `${parseInt(c, 16)} · ${k ** (s.length - 1 - i)}`).join(' + ')} = ${n}`, why: `Stellenwerte zur Basis ${k} von rechts: 1, ${k}, ${k * k}.` });
  const steps = g === 10 ? [{ do: divide(n, 2), why: 'Immer durch 2 teilen und den Rest notieren.' }, { do: `Reste von unten nach oben: ${b}(2)`, why: 'Der letzte Rest ist die höchste Stelle.' }, three, four]
    : g === 2 ? [three, four, place(h, 16)] : [{ do: `${[...base(n, g)].map((c) => `${c} = ${parseInt(c, 16).toString(2).padStart(g === 8 ? 3 : 4, '0')}`).join(', ')} ⇒ ${b}(2)`, why: `Jede ${g === 8 ? 'Oktalziffer wird zu 3' : 'Hexziffer wird zu 4'} Bit. Führende Nullen dürfen am Anfang weg.` }, g === 8 ? four : three, place(base(n, g), g)];
  return { type: 'octal', seed, points: 6, prompt: `Die Zahl ${base(n, g)}(${g}) ist im ${NAME[g]} gegeben. Ergänzen Sie die Zeile der Umrechnungstabelle.`,
    table: { head: ['dezimal', 'binär', 'oktal', 'hexadezimal'], rows: [B.map((x) => (x === g ? base(n, x) : '?'))] }, fields: B.filter((x) => x !== g).map(field), steps,
    trap: 'Von links statt von rechts gruppiert, oder für Oktalziffern Vierergruppen verwendet.', seenIn: [] };
}

/** Numbers with a finite fraction, both directions */
export function fraction(seed, prm) {
  const r = rng(seed);
  const { b, i, k, back } = prm || (() => { const b = r.pick([2, 8, 16]); return { b, i: b === 2 ? r.int(5, 60) : b === 8 ? r.int(9, 500) : r.int(17, 1000), k: b === 2 ? r.int(1, 15) * 2 : r.int(1, 31), back: r.int(0, 1) === 1 }; })(); // fraction = k/32
  const fr = k / 32, v = i + fr, ds = [], lines = []; let x = fr;
  while (x > 0) { const y = x * b, d = Math.floor(y); lines.push(`${all(x)} · ${b} = ${all(y)} → ${D[d]}`); ds.push(d); x = y - d; }
  const I = base(i, b), S = `${I},${ds.map((d) => D[d]).join('')}`, parts = [...I].map((c, j) => [parseInt(c, 16), I.length - 1 - j]).concat(ds.map((d, j) => [d, -j - 1])).filter((p) => p[0]);
  return { type: 'fraction', seed, points: 4,
    prompt: back ? `Wandeln Sie die ${NUMB[b]} ${S}(${b}) ins Dezimalsystem um. Geben Sie alle Nachkommastellen an.` : `Wandeln Sie die Dezimalzahl ${all(v)} ins ${NAME[b]} um. Die Darstellung endet nach wenigen Nachkommastellen.`,
    fields: [back ? { id: 'x', label: 'Dezimalzahl (alle Nachkommastellen)', kind: 'num', answer: v, tol: 1e-6 } : digitField('x', NUMB[b], b, S)],
    steps: back ? [{ do: parts.map(([d, e]) => `${d} · ${b}^${e < 0 ? '−' + -e : e} = ${d} · ${all(b ** e)} = ${all(d * b ** e)}`).join('\n'), why: `Links vom Komma steigen die Stellenwerte, rechts vom Komma kommen 1/${b}, 1/${b * b} und so weiter.${b === 16 ? ' A = 10 bis F = 15.' : ''}` }, { do: `Summe: ${all(v)}`, why: 'Alle Stellenwerte addieren.' }]
      : [{ do: divide(i, b), why: `Ganzer Teil: immer durch ${b} teilen und den Rest notieren.` }, { do: `Reste von unten nach oben: ${I}`, why: 'Der letzte Rest ist die höchste Stelle.' }, { do: lines.join('\n'), why: `Nachkommateil: mit ${b} multiplizieren, die Zahl vor dem Komma ist die nächste Ziffer. Mit dem Rest geht es weiter, bis 0 bleibt.` }, { do: `Ziffern von oben nach unten, zusammen: ${S}(${b})`, why: 'Beim Nachkommateil ist die erste Ziffer auch die erste nach dem Komma.' }],
    trap: back ? `Die erste Stelle nach dem Komma mit ${b} statt mit 1/${b} multipliziert.` : 'Die Nachkommaziffern von unten nach oben gelesen. Das gilt nur für den ganzen Teil.', seenIn: [] };
}

/** Column addition without conversion */
export function addBase(seed, prm) {
  const r = rng(seed); let q = prm;
  while (!q) {
    const b = r.pick([2, 8, 16]), fr = r.int(0, 9) < 3, n = b === 2 ? r.int(5, 7) : r.int(2, 3), dig = (k, last) => Array.from({ length: k }, (_, i) => r.int((i === 0 && !last) || (last && i === k - 1) ? 1 : 0, b - 1)), m = () => { const I = dig(r.int(n - 1, n)), F = fr ? dig(r.int(1, b === 2 ? 3 : 2), true) : []; return [I, F]; };
    const x = m(), y = m(), w = Math.max(x[1].length, y[1].length), v = ([I, F]) => [...I, ...F, ...Array(w - F.length).fill(0)].reduce((s, d) => s * b + d, 0), s = v(x) + v(y);
    if (x[0].length === 1 || y[0].length === 1 || (w && s % b === 0)) continue;
    let c = 0, car = 0; const A = v(x), B = v(y); for (let p = 0; p < 9; p++) { c = (Math.floor(A / b ** p) % b) + (Math.floor(B / b ** p) % b) + c >= b ? 1 : 0; car += c; }
    if (car >= 1) q = { b, w, A, B, x: x.map((l) => l.map((d) => D[d]).join('')), y: y.map((l) => l.map((d) => D[d]).join('')) };
  }
  const { b, w, A, B, x, y } = q, str = (n) => { const s = base(n, b).padStart(w + 1, '0'); return w ? s.slice(0, -w) + ',' + s.slice(-w) : s; }, S = str(A + B), a = x.filter(Boolean).join(','), c = y.filter(Boolean).join(','), lines = [], len = base(Math.max(A, B), b).length; let u = 0;
  for (let p = 0; p < len; p++) { const e = Math.floor(A / b ** p) % b, g = Math.floor(B / b ** p) % b, t = e + g + u, o = t >= b ? 1 : 0; lines.push(`${D[e]} + ${D[g]}${u ? ' + 1' : ''} = ${t}${o ? ` = ${b} + ${t - b}` : ''} ⇒ schreibe ${D[t % b]}${o ? ', Übertrag 1' : ''}`); u = o; }
  if (u) lines.push('letzter Übertrag ⇒ schreibe 1');
  return { type: 'addBase', seed, points: 3, prompt: `Berechnen Sie ${a}(${b}) + ${c}(${b}) direkt im ${NAME[b]}, ohne die Zahlen vorher umzurechnen.`, fields: [digitField('x', `Summe als ${NUMB[b]}`, b, S)],
    steps: [{ do: `${w ? 'Komma unter Komma' : 'Rechtsbündig'} untereinander: ${str(A)} + ${str(B)}`, why: w ? 'Fehlende Nachkommastellen mit 0 auffüllen.' : 'Gleiche Stellenwerte müssen übereinander stehen.' },
      { do: `Von rechts nach links:\n${lines.join('\n')}`, why: `Ein Übertrag entsteht, sobald eine Spalte ${b} oder mehr ergibt. Die Zwischensummen stehen hier dezimal.` }, { do: `Ergebnis: ${S}(${b})`, why: 'Die geschriebenen Ziffern von links nach rechts lesen.' }],
    trap: b === 16 ? 'Den Übertrag schon ab 10 gebildet. Zur Basis 16 gibt es ihn erst ab 16, davor kommen A bis F.' : b === 8 ? 'Den Übertrag erst ab 10 gebildet. Zur Basis 8 gibt es ihn schon ab 8, die Ziffern 8 und 9 kommen nicht vor.' : '1 + 1 als 2 geschrieben. Im Binärsystem heißt das: 0 schreiben und 1 übertragen.', seenIn: [] };
}

/** Sign bit, one's and two's complement with 8 bit */
export function signedForms(seed, prm) {
  const r = rng(seed), F = ['Vorzeichenbit-Darstellung', 'Einerkomplement', 'Zweierkomplement'], { v, w } = prm || { v: r.int(2, 127) * (r.int(0, 3) ? -1 : 1), w: r.int(0, 2) };
  const p = Math.abs(v).toString(2).padStart(8, '0'), inv = [...p].map((c) => 1 - c).join(''), neg = v < 0, s = neg ? '1' + p.slice(1) : p, e = neg ? inv : p, t = neg ? (256 + v).toString(2).padStart(8, '0') : p, lo = w === 2 ? -128 : -127, V = (neg ? '−' : '') + Math.abs(v);
  return { type: 'signedForms', seed, points: 5, prompt: `Stellen Sie die Dezimalzahl ${V} mit 8 Bit in Vorzeichenbit-Darstellung, im Einerkomplement und im Zweierkomplement dar. Geben Sie außerdem den Wertebereich für 8 Bit an: ${F[w]}.`,
    fields: [bitf('s', 'Vorzeichenbit-Darstellung (8 Bit)', s), bitf('e', 'Einerkomplement (8 Bit)', e), bitf('t', 'Zweierkomplement (8 Bit)', t), int('lo', `Kleinste Zahl, ${F[w]}`, lo), int('hi', `Größte Zahl, ${F[w]}`, 127)],
    steps: [{ do: `${Math.abs(v)} = ${p}(2)`, why: 'Zuerst den Betrag mit genau 8 Bit schreiben.' },
      ...(neg ? [{ do: `Vorzeichenbit: ${s}`, why: 'Nur das erste Bit wird 1, der Betrag bleibt.' }, { do: `Einerkomplement: ${e}`, why: 'Alle Bits umdrehen.' }, { do: `Zweierkomplement: ${e} + 1 = ${t}`, why: `Einerkomplement plus 1. Probe: −128 + ${parseInt(t.slice(1), 2)} = ${V}.` }]
        : [{ do: `Alle drei Darstellungen: ${p}`, why: 'Eine positive Zahl sieht in allen drei Formen gleich aus. Umgedreht wird nur bei negativen Zahlen.' }]),
      { do: `${F[w]}: ${lo === -128 ? '−128' : '−127'} bis 127`, why: w === 2 ? 'Es gibt nur eine Null, deshalb ist im Negativen Platz für eine Zahl mehr.' : 'Es gibt zwei Muster für die Null, deshalb fehlt die −128.' }],
    trap: neg ? 'Vor dem Umdrehen nicht auf 8 Bit aufgefüllt.' : 'Auch die positive Zahl umgedreht.', seenIn: [] };
}

/** 32-bit pattern in hex to decimal value */
export function ieeeDecode(seed, prm) {
  const r = rng(seed), { v } = prm || (() => { const a = r.int(0, 3) === 0 ? r.pick([1, 2, 3, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15]) / 16 : r.int(1, r.pick([15, 60, 300])) + r.pick([0, 0.5, 0.25, 0.75, 0.125, 0.375, 0.625]); return { v: r.int(0, 1) ? -a : a }; })();
  const a = Math.abs(v), e = Math.floor(Math.log2(a)), C = e + 127, m = Math.round((a / 2 ** e - 1) * 2 ** 23), M = m.toString(2).padStart(23, '0'), c = C.toString(2).padStart(8, '0'), s = v < 0 ? '1' : '0', H = parseInt(s + c + M, 2).toString(16).toUpperCase().padStart(8, '0').match(/../g).join(' ');
  const short = M.replace(/0+$/, '') || '0', all1 = '1' + M, bin = e >= 0 ? (all1.slice(0, e + 1) + ',' + all1.slice(e + 1)).replace(/0+$/, '').replace(/,$/, '') : '0,' + '0'.repeat(-e - 1) + all1.replace(/0+$/, ''), E = (e < 0 ? '−' : '') + Math.abs(e), w = (v < 0 ? '−' : '') + all(a);
  return { type: 'ieeeDecode', seed, points: 6, prompt: `Im Speicher stehen die vier Byte ${H} (hexadezimal). Sie sind eine IEEE-754-Gleitkommazahl mit einfacher Genauigkeit. Welche Dezimalzahl ist das? Geben Sie auch die Zwischenergebnisse an.`,
    fields: [bitf('s', 'Vorzeichenbit VZ (1 Bit)', s), int('c', 'Charakteristik C (dezimal)', C), int('e', 'Exponent (dezimal)', e), { id: 'v', label: 'Dezimalzahl (exakt)', kind: 'num', answer: v, tol: 1e-6 }],
    steps: [{ do: `${H} = ${s} | ${c} | ${M}`, why: 'Jede Hexziffer wird zu 4 Bit. Dann aufteilen: 1 Bit Vorzeichen, 8 Bit Charakteristik, 23 Bit Mantisse.' }, { do: `VZ = ${s} ⇒ ${v < 0 ? 'negativ' : 'positiv'}`, why: '1 bedeutet negativ, 0 bedeutet positiv.' },
      { do: `C = ${c}(2) = ${C}, Exponent = ${C} − 127 = ${E}`, why: 'Die Charakteristik ist der Exponent plus 127, also hier wieder 127 abziehen.' }, { do: `1,${short}(2) · 2^${E} = ${bin}(2)`, why: `Die 1 vor dem Komma ist nicht gespeichert und muss ergänzt werden. Das Komma wandert um ${Math.abs(e)} ${Math.abs(e) === 1 ? 'Stelle' : 'Stellen'}${e ? ` nach ${e > 0 ? 'rechts' : 'links'}` : ''}.` },
      { do: `Wert: ${w}`, why: 'Stellenwerte addieren und das Vorzeichen davor setzen.' }],
    trap: 'Die 1 vor dem Komma vergessen oder 127 addiert statt abgezogen.', seenIn: [] };
}

/** One non-ASCII character per word: UTF-8 bytes and comparison with ISO 8859-1 */
const UTF = ['Öl', 'grün', 'Käse', 'Tür', 'Bär', 'Maß', 'Fuß', 'Löwe', 'Übung', 'Äpfel', 'Höhe', 'Gruß', 'Spaß', 'Müll', 'Nähe', 'Köln', 'Bäcker', 'Straße', 'Möwe', 'Flöte', 'Hütte', 'Zähler', 'Ähre', 'Öfen', 'heiß', '5€', '20€', '99€', '€uro', '3€', '10€', 'nur1€', '€50'];
export function utf8Encode(seed, prm) {
  const r = rng(seed), w = prm ? prm.w : r.pick(r.int(0, 2) ? UTF.filter((x) => !x.includes('€')) : UTF.filter((x) => x.includes('€')));
  const hx = (n, k = 2) => n.toString(16).toUpperCase().padStart(k, '0'), b8 = (n, k = 8) => n.toString(2).padStart(k, '0'), enc = (c) => { const n = c.codePointAt(0); return n < 128 ? [n] : n < 2048 ? [192 | (n >> 6), 128 | (n & 63)] : [224 | (n >> 12), 128 | ((n >> 6) & 63), 128 | (n & 63)]; };
  const cs = [...w], by = cs.map(enc), out = by.flat(), i = cs.findIndex((c) => c.codePointAt(0) > 127), n = cs[i].codePointAt(0), iso = n < 256, hex = out.map((x) => hx(x)).join(' '), O = [`ja, mit ${cs.length} Byte`, `ja, mit ${out.length} Byte`, 'nein, ein Zeichen fehlt dort'], pat = by[i].length === 2 ? '110xxxxx 10xxxxxx' : '1110xxxx 10xxxxxx 10xxxxxx', bits = b8(n, by[i].length === 2 ? 11 : 16), cut = by[i].length === 2 ? [5] : [4, 10], pieces = [bits.slice(0, cut[0]), ...cut.map((c, j) => bits.slice(c, cut[j + 1]))].join(' ');
  return { type: 'utf8Encode', seed, points: 5, prompt: `Kodieren Sie die Zeichenkette „${w}“ (ohne Anführungszeichen) in UTF-8. Die Codepunkte stehen in der Tabelle. Geben Sie die Bytes hexadezimal an. Kann man dieselbe Zeichenkette auch in ISO 8859-1 speichern?`,
    table: { head: ['Zeichen', 'Codepunkt'], rows: cs.map((c) => [c, 'U+' + hx(c.codePointAt(0), 4)]) },
    fields: [{ id: 'h', label: 'UTF-8-Bytes (hexadezimal)', kind: 'hex', answer: hex }, int('n', 'Länge in UTF-8 in Byte', out.length), choice('i', 'In ISO 8859-1 möglich?', O, O[iso ? 0 : 2])],
    steps: [{ do: cs.map((c, j) => (j === i ? '' : `${c} = ${hx(by[j][0])}`)).filter(Boolean).join(', '), why: 'Zeichen bis U+007F brauchen 1 Byte. Der Wert ist derselbe wie in ASCII.' },
      { do: `${cs[i]} = U+${hx(n, 4)} ⇒ ${by[i].length} Byte: ${pat}`, why: by[i].length === 2 ? 'Der Codepunkt liegt zwischen U+0080 und U+07FF.' : 'Der Codepunkt liegt zwischen U+0800 und U+FFFF.' },
      { do: `Bits: ${pieces}\n${by[i].map((x) => b8(x)).join(' ')} = ${by[i].map((x) => hx(x)).join(' ')}`, why: 'Die Bits des Codepunkts von rechts auf die x-Plätze verteilen, vorne mit Nullen auffüllen.' }, { do: `Zusammen: ${hex}, also ${out.length} Byte`, why: 'Die Bytes in der Reihenfolge der Zeichen schreiben.' },
      { do: iso ? `ISO 8859-1: ${cs.length} Zeichen = ${cs.length} Byte, ${cs[i]} = ${hx(n)}` : 'ISO 8859-1: nicht möglich', why: iso ? 'Dort hat jedes Zeichen genau 1 Byte. Umlaute und ß sind enthalten.' : 'ISO 8859-1 kennt nur Zeichen bis 0xFF. Das €-Zeichen (U+20AC) gibt es dort nicht.' }],
    trap: iso ? `Den Codepunkt ${hx(n)} direkt als Byte geschrieben. Das wäre ISO 8859-1, nicht UTF-8.` : 'Für das €-Zeichen nur 2 Byte gerechnet. Es braucht 3.', seenIn: [] };
}

/** Run one strategy. p: [{n, a, b}] sorted by name. Returns the segments on the CPU, end times and the number of preemptions. */
function run(p, st, T) {
  const rest = p.map((x) => x.b), end = [], seg = [], q = []; let t = 0, pre = 0, tie = false, next = [...p.keys()].sort((i, j) => p[i].a - p[j].a || i - j);
  const come = () => { while (next.length && p[next[0]].a <= t) q.push(next.shift()); };
  come();
  while (q.length) {
    if (st === 'SJF' || st === 'SRT') { q.sort((i, j) => rest[i] - rest[j] || p[i].a - p[j].a || i - j); if (q.length > 1 && rest[q[0]] === rest[q[1]]) tie = true; }
    const i = q.shift(); let d = rest[i];
    if (st === 'RR') d = Math.min(d, T); if (st === 'SRT') { const m = next.find((j) => p[j].a < t + d && p[j].b <= rest[i] - (p[j].a - t)); if (m !== undefined) { if (p[m].b === rest[i] - (p[m].a - t)) tie = true; d = p[m].a - t; } }
    const s = t; t += d; rest[i] -= d; come();
    if (rest[i]) { if (q.length) pre++; q.push(i); } else end[i] = t;
    const l = seg[seg.length - 1]; if (l && l.i === i && st === 'SRT') { l.e = t; l.q = [...q]; } else seg.push({ i, s, e: t, q: [...q], left: 0 });
    seg[seg.length - 1].left = rest[i];
    if (!q.length && next.length) return null; // idle CPU: not used
  }
  return { seg, end, pre, tie };
}
/** Three processes under FIFO, SJF, SRT or Round Robin */
export function schedule(seed, prm) {
  const r = rng(seed), N = ['A', 'B', 'C']; let q = prm; const st = prm ? prm.st : r.pick(['FIFO', 'SJF', 'SRT', 'RR', 'RR']);
  while (!q) {
    const T = r.int(2, 4), a = shuffle(r, [0, r.int(0, 4), r.int(1, 7)]), p = N.map((n, i) => ({ n, a: a[i], b: r.int(1, 9) })), o = run(p, st, T); if (!o || o.tie || Math.max(...o.end) > 24) continue;
    const w = p.map((x, i) => o.end[i] - x.a - x.b), f = run(p, 'FIFO', T), ord = (e) => [0, 1, 2].sort((i, j) => e[i] - e[j]).join();
    if (sum(w) < 3 || w.filter((x) => x > 0).length < 2 || (st === 'SJF' && ord(o.end) === ord(f.end)) || (st === 'SRT' && !o.pre) || (st === 'RR' && o.pre < 2)) continue;
    q = { st, T, p, k: r.pick([0, 1, 2].filter((i) => w[i] > 0)) };
  }
  const { T, p, k } = q, o = run(p, st, T), w = p.map((x, i) => o.end[i] - x.a - x.b), ord = [0, 1, 2].sort((i, j) => o.end[i] - o.end[j]).map((i) => N[i]), avg = sum(w) / 3;
  const R = { FIFO: 'FIFO (First-In-First-Out)', SJF: 'SJF (Shortest Job First, nicht verdrängend)', SRT: 'SRT (Shortest Remaining Time, verdrängend)', RR: `Round Robin mit einer Zeitscheibe von ${T} ms` }[st];
  const rule = { FIFO: 'Bei gleicher Ankunftszeit gilt die Reihenfolge A, B, C.', SJF: 'Entschieden wird nur, wenn die CPU frei wird. Bei gleicher Rechenzeit läuft der Prozess zuerst, der früher angekommen ist.', SRT: 'Bei jeder Ankunft wird neu verglichen. Verdrängt wird nur, wenn der neue Prozess eine kleinere Restzeit hat als der laufende.', RR: 'Neu angekommene Prozesse kommen hinten in die Bereitliste. Endet im selben Moment eine Zeitscheibe, steht der neue Prozess vor dem gerade verdrängten Prozess. Ein fertiger Prozess gibt die CPU sofort ab, dann beginnt eine neue Zeitscheibe. Bei gleicher Ankunftszeit gilt die Reihenfolge A, B, C.' }[st];
  const how = { FIFO: 'Wer zuerst bereit war, läuft zuerst und behält die CPU bis zum Ende.', SJF: 'Sobald die CPU frei wird, läuft der bereite Prozess mit der kürzesten Rechenzeit bis zum Ende.', SRT: 'Bei jeder Ankunft und bei jedem Ende die Restzeiten vergleichen. Die kleinste läuft.', RR: `Höchstens ${T} ms am Stück, dann hinten anstellen. Die Bereitliste nach jedem Abschnitt notieren.` }[st];
  return { type: 'schedule', seed, points: 6, prompt: `Drei Prozesse teilen sich eine CPU. Die Strategie ist ${R}. ${rule} Prozesswechsel kosten keine Zeit.\nBestimmen Sie den Ablauf. In welcher Reihenfolge werden die Prozesse fertig, und wie lange warten sie? Runden Sie die mittlere Wartezeit auf 2 Nachkommastellen.`,
    table: { head: ['Prozess', 'Ankunft in ms', 'Rechenzeit in ms'], rows: p.map((x) => [x.n, x.a, x.b]) },
    fields: [{ id: 'o', label: 'Reihenfolge der Fertigstellung', kind: 'sequence', answer: ord }, int('e', `Endzeit von Prozess ${N[k]} in ms`, o.end[k]), int('w', `Wartezeit von Prozess ${N[k]} in ms`, w[k]), num('m', 'Mittlere Wartezeit in ms', avg)],
    steps: [{ do: o.seg.map((x) => `${x.s} bis ${x.e} ms: ${N[x.i]}${x.left ? ` (Rest ${x.left} ms)` : ' fertig'}${x.q.length ? `, bereit: ${x.q.map((i) => N[i]).join(', ')}` : ''}`).join('\n'), why: how }, { do: `Fertig: ${ord.map((n) => `${n} bei ${o.end[N.indexOf(n)]} ms`).join(', ')}`, why: 'Die Endzeiten am Zeitstrahl ablesen.' },
      { do: p.map((x, i) => `${x.n}: ${o.end[i]} − ${x.a} − ${x.b} = ${w[i]} ms`).join('\n'), why: 'Wartezeit = Ende minus Ankunft minus Rechenzeit.' }, { do: `Mittel = (${w.join(' + ')}) / 3 = ${z(avg)} ms`, why: 'Durch die Zahl der Prozesse teilen, auch wenn einer gar nicht gewartet hat.' }],
    trap: st === 'RR' ? 'Bei einer Ankunft am Ende der Zeitscheibe die Reihenfolge in der Bereitliste vertauscht.' : st === 'SRT' ? 'Mit der ganzen Rechenzeit statt mit der Restzeit verglichen.' : st === 'SJF' ? 'Einen laufenden Prozess unterbrochen, weil ein kürzerer ankommt. SJF verdrängt nicht.' : 'Die Ankunftszeit bei der Wartezeit nicht abgezogen.', seenIn: [] };
}

/** Effective access time with page faults, slide 08: T_eff = (1 - p) * T_M + p * T_PF */
export function teff(seed, prm) {
  const r = rng(seed); let q = prm;
  while (!q) { const c = { M: r.pick([10, 20, 50, 60, 80, 100, 120]), us: r.int(0, 3) === 0, n: r.pick([10000, 20000, 50000, 100000, 200000, 500000, 1000000]), pct: r.int(0, 2) === 0 }; c.f = c.us ? r.pick([100, 200, 250, 400, 500]) : r.pick([2, 4, 5, 8, 10, 12]); const x = (c.f * (c.us ? 1e3 : 1e6)) / c.n / c.M; if (x >= 0.05 && x <= 30) q = c; }
  const { M, f, us, n, pct } = q, F = f * (us ? 1e3 : 1e6), t = M * (1 - 1 / n) + F / n, u = us ? 'µs' : 'ms', p = 1 / n, dec = (x) => { let s = x.toFixed(12).replace(/0+$/, ''); return s.replace('.', ','); }, P = pct ? `${dec(p * 100)} %` : `1 zu ${z(n)}`;
  return { type: 'teff', seed, points: 5, prompt: `Ein Zugriff auf den Hauptspeicher dauert ${M} ns. Bei einem Seitenfehler dauert der Seitenwechsel ${f} ${u}. Die Wahrscheinlichkeit für einen Seitenfehler beträgt ${P}.\nBerechnen Sie die effektive Zugriffszeit nach der Formel aus der Vorlesung (1 Nachkommastelle) und wie viel mal so lange das dauert wie ein Zugriff ohne Seitenfehler (2 Nachkommastellen).`,
    fields: [int('f', 'Dauer des Seitenwechsels in ns', F), num('t', 'Effektive Zugriffszeit in ns', t, 1), num('x', 'Faktor gegenüber dem reinen Hauptspeicherzugriff', t / M)],
    steps: [{ do: `${f} ${u} = ${z(F)} ns`, why: us ? '1 µs = 1.000 ns.' : '1 ms = 1.000.000 ns. Erst alles in dieselbe Einheit bringen.' }, { do: `p = ${pct ? P : `1 / ${z(n)}`} = ${dec(p)}`, why: pct ? 'Prozent heißt geteilt durch 100.' : 'Wahrscheinlichkeit als Dezimalzahl.' },
      { do: `T_eff = (1 − p) · T_M + p · T_PF = ${dec(1 - p)} · ${M} + ${dec(p)} · ${z(F)}`, why: 'Mittelwert aus Zugriffen ohne und mit Seitenfehler, gewichtet mit ihrer Häufigkeit.' }, { do: `T_eff = ${dec(M * (1 - p))} + ${z(F / n, 4)} ≈ ${z(t, 1)} ns`, why: 'Der erste Teil bleibt fast gleich, der zweite Teil kommt nur von den seltenen Seitenfehlern.' },
      { do: `${z(t, 1)} / ${M} ≈ ${z(t / M)}`, why: 'Schon sehr seltene Seitenfehler bremsen spürbar, weil der Seitenwechsel so lange dauert.' }],
    trap: `${us ? 'Mikrosekunden' : 'Millisekunden'} und Nanosekunden gemischt.${pct ? ' Oder die Prozentzahl nicht durch 100 geteilt.' : ''}`, seenIn: [] };
}

/* ---------- Wirtschaftsinformatik ---------- */

/** e: three entities [name, table, key]; one: n side, 1 side; nm: the n:m pair; a/b: sentences */
const ER = [
  { d: 'Eine Firma', e: [['Mitarbeiter', 'Mitarbeiter', 'Personal-Nr'], ['Abteilung', 'Abteilungen', 'Abteilungs-Nr'], ['Projekt', 'Projekte', 'Projekt-Nr']], one: [0, 1], nm: [0, 2], a: ['Jeder Mitarbeiter gehört zu genau einer Abteilung.', 'In einer Abteilung arbeiten mehrere Mitarbeiter.'], b: ['Ein Mitarbeiter arbeitet an mehreren Projekten.', 'An einem Projekt arbeiten mehrere Mitarbeiter.'] },
  { d: 'Eine Bibliothek', e: [['Buch', 'Bücher', 'ISBN'], ['Verlag', 'Verlage', 'Verlags-Nr'], ['Autor', 'Autoren', 'Autoren-Nr']], one: [0, 1], nm: [0, 2], a: ['Jedes Buch erscheint in genau einem Verlag.', 'Ein Verlag gibt mehrere Bücher heraus.'], b: ['Ein Buch kann mehrere Autoren haben.', 'Ein Autor schreibt mehrere Bücher.'] },
  { d: 'Ein Krankenhaus', e: [['Patient', 'Patienten', 'Patienten-Nr'], ['Station', 'Stationen', 'Stations-Nr'], ['Arzt', 'Ärzte', 'Arzt-Nr']], one: [0, 1], nm: [0, 2], a: ['Jeder Patient liegt auf genau einer Station.', 'Auf einer Station liegen mehrere Patienten.'], b: ['Ein Patient wird von mehreren Ärzten behandelt.', 'Ein Arzt behandelt mehrere Patienten.'] },
  { d: 'Ein Onlineshop', e: [['Bestellung', 'Bestellungen', 'Bestell-Nr'], ['Kunde', 'Kunden', 'Kunden-Nr'], ['Artikel', 'Artikel', 'Artikel-Nr']], one: [0, 1], nm: [0, 2], a: ['Jede Bestellung stammt von genau einem Kunden.', 'Ein Kunde kann mehrere Bestellungen aufgeben.'], b: ['Eine Bestellung enthält mehrere Artikel.', 'Ein Artikel kommt in mehreren Bestellungen vor.'] },
  { d: 'Ein Fitnessstudio', e: [['Kurs', 'Kurse', 'Kurs-Nr'], ['Trainer', 'Trainer', 'Trainer-Nr'], ['Mitglied', 'Mitglieder', 'Mitglieds-Nr']], one: [0, 1], nm: [0, 2], a: ['Jeder Kurs wird von genau einem Trainer geleitet.', 'Ein Trainer leitet mehrere Kurse.'], b: ['Ein Mitglied besucht mehrere Kurse.', 'An einem Kurs nehmen mehrere Mitglieder teil.'] },
  { d: 'Ein Restaurant', e: [['Gericht', 'Gerichte', 'Gericht-Nr'], ['Speisekarte', 'Speisekarten', 'Karten-Nr'], ['Zutat', 'Zutaten', 'Zutaten-Nr']], one: [0, 1], nm: [0, 2], a: ['Jedes Gericht steht auf genau einer Speisekarte.', 'Auf einer Speisekarte stehen mehrere Gerichte.'], b: ['Ein Gericht besteht aus mehreren Zutaten.', 'Eine Zutat wird für mehrere Gerichte verwendet.'] },
  { d: 'Ein Musikdienst', e: [['Album', 'Alben', 'Album-Nr'], ['Label', 'Labels', 'Label-Nr'], ['Musiker', 'Musiker', 'Musiker-Nr']], one: [0, 1], nm: [0, 2], a: ['Jedes Album erscheint bei genau einem Label.', 'Ein Label veröffentlicht mehrere Alben.'], b: ['An einem Album wirken mehrere Musiker mit.', 'Ein Musiker spielt auf mehreren Alben.'] },
  { d: 'Eine Spedition', e: [['Fahrer', 'Fahrer', 'Fahrer-Nr'], ['Standort', 'Standorte', 'Standort-Nr'], ['Tour', 'Touren', 'Tour-Nr']], one: [0, 1], nm: [0, 2], a: ['Jeder Fahrer gehört zu genau einem Standort.', 'Zu einem Standort gehören mehrere Fahrer.'], b: ['Ein Fahrer übernimmt mehrere Touren.', 'Eine Tour teilen sich mehrere Fahrer.'] },
  { d: 'Eine Softwarefirma', e: [['Ticket', 'Tickets', 'Ticket-Nr'], ['Produkt', 'Produkte', 'Produkt-Nr'], ['Entwickler', 'Entwickler', 'Entwickler-Nr']], one: [0, 1], nm: [0, 2], a: ['Jedes Ticket betrifft genau ein Produkt.', 'Zu einem Produkt gibt es mehrere Tickets.'], b: ['Ein Ticket wird von mehreren Entwicklern bearbeitet.', 'Ein Entwickler bearbeitet mehrere Tickets.'] },
  { d: 'Eine Hundeschule', e: [['Hund', 'Hunde', 'Chip-Nr'], ['Halter', 'Halter', 'Halter-Nr'], ['Kurs', 'Kurse', 'Kurs-Nr']], one: [0, 1], nm: [1, 2], a: ['Jeder Hund hat genau einen Halter.', 'Ein Halter kann mehrere Hunde haben.'], b: ['Ein Halter bucht mehrere Kurse.', 'Einen Kurs buchen mehrere Halter.'] },
  { d: 'Eine Autovermietung', e: [['Fahrzeug', 'Fahrzeuge', 'Kennzeichen'], ['Filiale', 'Filialen', 'Filial-Nr'], ['Werkstatt', 'Werkstätten', 'Werkstatt-Nr']], one: [0, 1], nm: [1, 2], a: ['Jedes Fahrzeug steht in genau einer Filiale.', 'In einer Filiale stehen mehrere Fahrzeuge.'], b: ['Eine Filiale arbeitet mit mehreren Werkstätten zusammen.', 'Eine Werkstatt betreut mehrere Filialen.'] },
  { d: 'Ein Verlagshaus', e: [['Zeitschrift', 'Zeitschriften', 'ISSN'], ['Redaktion', 'Redaktionen', 'Redaktions-Nr'], ['Fotograf', 'Fotografen', 'Fotografen-Nr']], one: [0, 1], nm: [1, 2], a: ['Jede Zeitschrift gehört zu genau einer Redaktion.', 'Eine Redaktion betreut mehrere Zeitschriften.'], b: ['Eine Redaktion beauftragt mehrere Fotografen.', 'Ein Fotograf arbeitet für mehrere Redaktionen.'] },
  { d: 'Ein Sportverband', e: [['Mannschaft', 'Mannschaften', 'Team-Nr'], ['Verein', 'Vereine', 'Vereins-Nr'], ['Sponsor', 'Sponsoren', 'Sponsor-Nr']], one: [0, 1], nm: [1, 2], a: ['Jede Mannschaft gehört zu genau einem Verein.', 'Ein Verein hat mehrere Mannschaften.'], b: ['Ein Verein hat mehrere Sponsoren.', 'Ein Sponsor unterstützt mehrere Vereine.'] },
  { d: 'Eine Hochschule', e: [['Dozent', 'Dozenten', 'Personal-Nr'], ['Fakultät', 'Fakultäten', 'Fakultäts-Nr'], ['Modul', 'Module', 'Modul-Nr']], one: [0, 1], nm: [0, 2], a: ['Jeder Dozent gehört zu genau einer Fakultät.', 'An einer Fakultät arbeiten mehrere Dozenten.'], b: ['Ein Dozent unterrichtet mehrere Module.', 'Ein Modul wird von mehreren Dozenten unterrichtet.'] }];

/** rel-schema: from sentences to tables, foreign key and join table */
export function erTables(seed, prm) {
  const r = rng(seed), S = ER[prm ? prm.i : r.int(0, ER.length - 1)], { e, one, nm } = S, txt = shuffle(r, [shuffle(r, S.a), shuffle(r, S.b)]).flat().join(' '), ord = shuffle(r, [0, 1, 2]), key = (i) => `${e[i][2]} (${e[i][1]})`, pair = (i, j) => `${key(Math.min(i, j))} und ${key(Math.max(i, j))}`;
  const F = [...ord.map((i) => e[i][1]), 'neue Verknüpfungstabelle'], J = shuffle(r, [pair(0, 1), pair(0, 2), pair(1, 2), 'alle drei Primärschlüssel']), o = e[one[1]], m = e[one[0]];
  return { type: 'erTables', seed, points: 5, prompt: `${S.d} will eine relationale Datenbank aufbauen. ${txt}\nDie Entitäten stehen in der Tabelle. Überführen Sie das Modell in ein Datenbankschema.`,
    table: { head: ['Entität', 'Tabelle', 'Primärschlüssel'], rows: ord.map((i) => e[i]) },
    fields: [int('t', 'Anzahl Tabellen insgesamt', 4), choice('f', 'Tabelle mit dem Fremdschlüssel der 1:n-Beziehung', F, m[1]), choice('j', 'Fremdschlüssel-Spalten der Verknüpfungstabelle', J, pair(...nm)), int('k', 'Anzahl Fremdschlüssel insgesamt', 3)],
    steps: [{ do: `Drei Entitäten ⇒ drei Tabellen: ${ord.map((i) => e[i][1]).join(', ')}`, why: 'Jede Entität wird eine eigene Tabelle.' }, { do: `${o[0]} (1) zu ${m[0]} (n) ⇒ ${o[2]} kommt als Fremdschlüssel in die Tabelle ${m[1]}`, why: '„Genau ein“ steht für die 1. Der Schlüssel der 1-Seite wandert auf die n-Seite, denn dort passt pro Zeile genau ein Wert hinein.' },
      { do: `${e[nm[0]][0]} (n) zu ${e[nm[1]][0]} (m) ⇒ Verknüpfungstabelle mit ${pair(...nm)}`, why: 'In beide Richtungen steht „mehrere“. Dafür reicht keine einzelne Spalte, es braucht eine eigene Tabelle.' }, { do: 'Tabellen: 3 + 1 = 4, Fremdschlüssel: 1 + 2 = 3', why: 'Kontrolle: Zahl der Entitäten plus Zahl der n:m-Beziehungen.' }],
    trap: `Den Fremdschlüssel auf die 1-Seite gesetzt, also in die Tabelle ${o[1]}. Dann müssten mehrere Werte in ein Feld.`, seenIn: [] };
}

/** s: start event, first function, its result; d: decision; x: branches event, function, event; u: two parallel functions with results; p: last function and end event */
const EPK = [
  { s: ['Reklamation eingegangen', 'Reklamation erfassen', 'Reklamation erfasst'], d: 'Ware prüfen', x: [['Fehler bestätigt', 'Ersatz verschicken', 'Ersatz verschickt'], ['Kein Fehler gefunden', 'Absage schreiben', 'Absage geschrieben']], u: [['Kunden informieren', 'Kunde informiert'], ['Lager informieren', 'Lager informiert']], p: ['Vorgang ablegen', 'Vorgang abgelegt'] },
  { s: ['Urlaubsantrag eingegangen', 'Antrag erfassen', 'Antrag erfasst'], d: 'Resturlaub prüfen', x: [['Urlaub reicht aus', 'Zusage verschicken', 'Zusage verschickt'], ['Urlaub reicht nicht aus', 'Ablehnung verschicken', 'Ablehnung verschickt']], u: [['Vertretung einteilen', 'Vertretung eingeteilt'], ['Kalender anpassen', 'Kalender angepasst']], p: ['Antrag archivieren', 'Antrag archiviert'] },
  { s: ['Bestellung eingegangen', 'Bestellung erfassen', 'Bestellung erfasst'], d: 'Bestand prüfen', x: [['Ware vorrätig', 'Ware entnehmen', 'Ware entnommen'], ['Ware nicht vorrätig', 'Ware nachbestellen', 'Ware eingetroffen']], u: [['Ware verpacken', 'Ware verpackt'], ['Rechnung erstellen', 'Rechnung erstellt']], p: ['Paket verschicken', 'Paket verschickt'] },
  { s: ['Bewerbung eingegangen', 'Unterlagen erfassen', 'Unterlagen erfasst'], d: 'Eignung prüfen', x: [['Bewerber geeignet', 'Einladung verschicken', 'Einladung verschickt'], ['Bewerber nicht geeignet', 'Absage verschicken', 'Absage verschickt']], u: [['Fachabteilung informieren', 'Fachabteilung informiert'], ['Betriebsrat informieren', 'Betriebsrat informiert']], p: ['Akte ablegen', 'Akte abgelegt'] },
  { s: ['Rechnung eingegangen', 'Rechnung einscannen', 'Rechnung eingescannt'], d: 'Rechnung prüfen', x: [['Rechnung korrekt', 'Betrag überweisen', 'Betrag überwiesen'], ['Rechnung fehlerhaft', 'Rechnung zurückschicken', 'Rechnung zurückgeschickt']], u: [['Rechnung buchen', 'Rechnung gebucht'], ['Betrag freigeben', 'Betrag freigegeben']], p: ['Beleg archivieren', 'Beleg archiviert'] },
  { s: ['Störung gemeldet', 'Ticket anlegen', 'Ticket angelegt'], d: 'Störung untersuchen', x: [['Lösung bekannt', 'Lösung einspielen', 'Lösung eingespielt'], ['Lösung unbekannt', 'Experten beauftragen', 'Störung durch Experten behoben']], u: [['Server neu starten', 'Server neu gestartet'], ['Nutzer benachrichtigen', 'Nutzer benachrichtigt']], p: ['Ticket schließen', 'Ticket geschlossen'] },
  { s: ['Schaden gemeldet', 'Schaden aufnehmen', 'Schaden aufgenommen'], d: 'Vertrag prüfen', x: [['Schaden versichert', 'Geld auszahlen', 'Geld ausgezahlt'], ['Schaden nicht versichert', 'Ablehnung begründen', 'Ablehnung begründet']], u: [['Fotos anfordern', 'Fotos angefordert'], ['Gutachter beauftragen', 'Gutachter beauftragt']], p: ['Akte schließen', 'Akte geschlossen'] },
  { s: ['Anmeldung eingegangen', 'Daten eingeben', 'Daten eingegeben'], d: 'Freie Plätze prüfen', x: [['Platz frei', 'Platz zuteilen', 'Platz zugeteilt'], ['Kurs voll', 'Warteliste ergänzen', 'Warteliste ergänzt']], u: [['Rechnung verschicken', 'Rechnung verschickt'], ['Ausweis drucken', 'Ausweis gedruckt']], p: ['Bestätigung senden', 'Bestätigung gesendet'] }];

/** epk: at most one broken rule, choose which */
export function epkCheck(seed, prm) {
  const r = rng(seed), O = ['Die EPK beginnt nicht mit einem Ereignis', 'Die EPK endet nicht mit einem Ereignis', 'Ereignisse und Funktionen wechseln sich nicht ab', 'Eine Entscheidung (XOR) folgt direkt auf ein Ereignis', 'Split und Join haben verschiedene Konnektoren', 'Kein Fehler'];
  const { i, k, form, cut, short } = prm || (() => { const k = r.int(0, 5); return { i: r.int(0, EPK.length - 1), k, form: k === 3 ? 'XOR' : k === 4 ? r.pick(['XOR', 'UND']) : r.pick(['XOR', 'UND', 'linear']), cut: r.int(0, 3), short: r.int(0, 1) === 1 }; })();
  const S = EPK[i], E = (t) => `[${t}]`, F = (t) => `(${t})`, A = ' → '; let pre = [E(S.s[0]), F(S.s[1]), E(S.s[2])], post = [F(S.p[0]), E(S.p[1])], br = [], bad = '', c2 = form;
  if (form === 'XOR') { br = S.x.map((x) => [E(x[0]), F(x[1]), E(x[2])]); if (k === 3) br = br.map((b) => b.slice(1)); else { pre.push(F(S.d)); if (short) br[0] = br[0].slice(0, 1); } }
  if (form === 'UND') br = S.u.map((x) => [F(x[0]), E(x[1])]);
  if (form === 'linear') pre.push(...(short ? [F(S.u[0][0]), E(S.u[0][1])] : [F(S.u[0][0]), E(S.u[0][1]), F(S.u[1][0]), E(S.u[1][1])]));
  if (k === 0) pre.shift();
  if (k === 1) post.pop();
  if (k === 2) { // drop one inner node, so that two equal kinds follow each other
    const spots = [[pre, 1], [pre, 2], ...(form === 'XOR' ? [[br[1], 1], [br[1], 2]] : form === 'UND' ? [[br[0], 1], [br[1], 1]] : [[pre, 3], [pre, pre.length - 1]])], [l, p] = spots[cut];
    l.splice(p, 1);
  }
  if (k === 4) c2 = form === 'XOR' ? 'UND' : 'XOR';
  const lines = br.length ? [`${pre.join(A)}${A}${form}-Split`, ...br.map((b, j) => `Zweig ${j + 1}: ${b.join(A)}`), `${c2}-Join${A}${post.join(A)}`] : [[...pre, ...post].join(A)];
  if (k === 2) { // describe the first pair of equal kinds, also across connectors
    const pairs = [], chain = (l) => l.slice(1).forEach((x, j) => pairs.push([l[j], x])); if (br.length) { chain(pre); br.forEach((b) => { pairs.push([pre[pre.length - 1], b[0]]); chain(b); pairs.push([b[b.length - 1], post[0]]); }); chain(post); } else chain([...pre, ...post]);
    const p = pairs.find(([a, b]) => a[0] === b[0]); bad = `Auf ${p[0]} folgt ${p[1]}: zwei ${p[0][0] === '[' ? 'Ereignisse' : 'Funktionen'} hintereinander`;
  }
  const first = pre[0], last = post[post.length - 1], say = (t, n) => `${n === k ? 'verletzt: ' : 'in Ordnung: '}${t}`;
  return { type: 'epkCheck', seed, points: 3, prompt: `Prüfen Sie diese EPK. Eckige Klammern stehen für Ereignisse, runde Klammern für Funktionen. Höchstens eine Regel ist verletzt. Welche?\n\n${lines.join('\n')}`,
    fields: [choice('x', 'Ergebnis der Prüfung', O, O[k])],
    steps: [{ do: say(`Anfang mit ${first}`, 0), why: 'Eine EPK beginnt mit mindestens einem Ereignis, denn etwas muss den Prozess auslösen.' }, { do: say(`Ende mit ${last}`, 1), why: 'Eine EPK endet mit mindestens einem Ereignis, also mit einem erreichten Zustand.' },
      { do: say(k === 2 ? bad : 'Ereignis und Funktion im Wechsel', 2), why: 'Der Wechsel gilt auch über Konnektoren hinweg.' },
      ...(br.length ? [{ do: say(form === 'XOR' ? `XOR-Split nach ${pre[pre.length - 1]}` : `UND-Split nach ${pre[pre.length - 1]}`, 3), why: form === 'XOR' ? 'Entscheiden kann nur eine Funktion. Ein Ereignis ist passiv, nach ihm darf kein XOR und kein ODER kommen.' : 'Ein UND trifft keine Entscheidung, beide Zweige laufen. Deshalb darf es auch nach einem Ereignis stehen.' }, { do: say(`Split ${form}, Join ${c2}`, 4), why: 'Was mit einem Konnektor getrennt wird, führt derselbe Konnektor wieder zusammen. ' + (form === 'XOR' ? 'Ein UND-Join würde ewig auf den zweiten Zweig warten.' : 'Ein XOR-Join würde nicht auf beide Zweige warten.') }] : [{ do: 'Kein Konnektor vorhanden', why: 'Bei einer geraden Kette entfallen die Regeln für Split und Join.' }]),
      { do: O[k], why: k === 5 ? 'Alle Regeln sind eingehalten.' : ['Ein Startereignis ergänzen.', 'Ein Endereignis ergänzen.', 'Das fehlende Element dazwischen ergänzen.', 'Vor den Konnektor gehört eine Funktion, zum Beispiel eine Prüfung.', `Der Join muss ${form} heißen.`][k] }],
    trap: ['Den Anfang nicht geprüft, weil der Ablauf inhaltlich logisch klingt.', 'Das Ende nicht geprüft. Nach der letzten Funktion fehlt noch der erreichte Zustand.', 'Nur auf den Text geschaut und nicht auf die Klammern. Über Konnektoren hinweg wird der Wechsel leicht übersehen.', 'Übersehen, dass die prüfende Funktion vor dem XOR fehlt, weil der Wechsel sonst stimmt.', 'Split und Join nicht miteinander verglichen.', 'Einen Fehler erfunden, weil einer erwartet wird. Prüfen Sie alle Regeln der Reihe nach.'][k], seenIn: [] };
}

/** IPv4: 32 bits to dotted decimal, and spot the impossible address */
export function ipv4(seed, prm) {
  const r = rng(seed), quad = () => [r.int(1, 223), r.int(1, 254), r.int(1, 254), r.int(1, 254)], A = prm?.a || quad(), bits = A.map((n) => base(n, 2).padStart(8, '0'));
  const wrong = quad(), at = r.int(0, 3); wrong[at] = r.int(256, 299); const bad = wrong.join('.'), options = shuffle(r, [bad, quad().join('.'), quad().join('.')]);
  return { type: 'ipv4', seed, points: 5, prompt: `Eine IPv4-Adresse lautet binär:\n${bits.join(' ')}\nGeben Sie die vier Blöcke der Dezimalpunktschreibweise an. Welche der drei Adressen in der Auswahl kann es außerdem nicht geben?`,
    fields: [...A.map((n, i) => int('b' + (i + 1), `${i + 1}. Block`, n)), choice('bad', 'Diese Adresse ist ungültig', options, bad)],
    steps: [...A.map((n, i) => ({ do: `${bits[i]}: ${[...bits[i]].map((c, j) => (c === '1' ? 2 ** (7 - j) : 0)).filter(Boolean).join(' + ')} = ${n}`, why: i ? 'Wieder die Werte addieren, bei denen eine 1 steht.' : 'Über die 8 Bit gehören die Werte 128, 64, 32, 16, 8, 4, 2, 1.' })), { do: `Adresse: ${A.join('.')}`, why: 'Die vier Blöcke mit Punkten trennen.' }, { do: `Ungültig: ${bad}, weil ${wrong[at]} größer als 255 ist`, why: 'Acht Bit reichen nur für die Werte 0 bis 255.' }],
    trap: 'Von links mit 1, 2, 4 gezählt. Ganz links steht aber die 128.', seenIn: [] };
}

export const GENERATORS = { ipv4, productivity, serviceLevel, orderTimePct, relativeShare, progress, location, payback, balance, sizeClass, roi, octal, fraction, addBase, signedForms, ieeeDecode, utf8Encode, schedule, teff, erTables, epkCheck };

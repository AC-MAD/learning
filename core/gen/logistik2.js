/** Task generators: Logistik (Gissel), second set. Notation follows the lecture script. Pure functions. */
import { rng } from './rechner.js';
import { f } from './mathe.js';

const num = (id, label, v, tol) => ({ id, label, kind: 'num', answer: Math.round(v * 1e4) / 1e4, tol: tol ?? Math.max(0.02, Math.abs(v) * 0.005) });
const choice = (id, label, answer, options) => ({ id, label, kind: 'choice', answer, options });
const c2 = (x) => Math.round(x * 100) / 100;

/** Andler lot size, storage cost with k_var + k_fix/x as in the script */
export function andler(seed, prm) {
  const r = rng(seed);
  let q = prm;
  while (!q) {
    const B = r.int(10, 200) * 100, kf = r.int(2, 60) * 10, kv = r.pick([2, 3, 4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24, 25, 30, 40]), j = r.pick([5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 25]);
    const x = Math.sqrt((200 * B * kf) / (j * kv));
    if (Number.isInteger(x) && x >= 50 && B / x >= 2 && B / x <= 60) q = { B, kf, kv, j };
  }
  const { B, kf, kv, j } = q, x = Math.sqrt((200 * B * kf) / (j * kv)), n = B / x, Kr = n * kf, Kl = (x / 2) * (kv + kf / x) * (j / 100);
  return { type: 'andler', seed, points: 6,
    prompt: `Ein Hersteller benötigt pro Jahr ${B} Stück eines Bauteils (konstanter Bedarf). Jeder Rüstvorgang kostet ${f(kf)} €, die variablen Produktionskosten betragen ${f(kv)} € je Stück. Für das im Lager gebundene Kapital einschließlich sonstiger Lagerkosten wird ein Zinssatz von j = ${j} % pro Jahr angesetzt.\nBerechnen Sie die optimale Losgröße nach Andler, die Anzahl der Lose, die Rüstkosten und die Lagerkosten pro Jahr. Bewerten Sie ein Stück im Lager mit k_var + k_fix/x. Runden Sie auf 2 Nachkommastellen.`,
    fields: [num('x', 'Optimale Losgröße in Stück', x, Math.max(1, x * 0.003)), num('n', 'Anzahl Lose pro Jahr', n, Math.max(0.02, n * 0.006)), num('Kr', 'Rüstkosten in €/Jahr', Kr, Math.max(1, Kr * 0.006)), num('Kl', 'Lagerkosten in €/Jahr', Kl, Math.max(1, Kl * 0.006))],
    steps: [
      { do: `x* = √( 200 · B · k_fix / (j · k_var) ) = √( 200 · ${B} · ${f(kf)} / (${j} · ${f(kv)}) )`, why: 'Die Formel folgt aus der ersten Ableitung der Gesamtkosten. 200 steht dort, weil j als Prozentzahl eingesetzt wird.' },
      { do: `x* = √${f(x * x)} = ${f(x, 2)} Stück`, why: 'Erst den Bruch ausrechnen, dann die Wurzel ziehen.' },
      { do: `n = B / x = ${B} / ${f(x, 2)} = ${f(n, 2)} Lose`, why: 'So oft wird im Durchschnitt pro Jahr gerüstet.' },
      { do: `K_fix = n · k_fix = ${f(n, 2)} · ${f(kf)} = ${f(Kr, 2)} €`, why: 'Jedes Los löst einmal Rüstkosten aus.' },
      { do: `K_Lager = x/2 · (k_var + k_fix/x) · j/100 = ${f(x / 2, 2)} · (${f(kv)} + ${f(kf / x)}) · ${f(j / 100)} = ${f(Kl, 2)} €`, why: 'Im Durchschnitt liegt das halbe Los im Lager. Der Rest zu K_fix ist genau k_fix · j/200, weil das Rüsten mit verzinst wird.' }],
    trap: 'j = 10 % als 0,10 eingesetzt und trotzdem mit 200 gerechnet. Mit 0,10 gehört eine 2 in den Zähler.', seenIn: [] };
}

/** Exponential smoothing, first order, three periods */
export function smoothing(seed, prm) {
  const r = rng(seed), b = r.int(6, 40) * 10;
  const { a, v1, x } = prm || { a: r.pick([0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]), v1: b + r.int(-5, 5), x: [0, 0, 0].map(() => b + r.int(-25, 25)) };
  const v = [v1]; x.forEach((z, i) => v.push(a * z + (1 - a) * v[i]));
  return { type: 'smoothing', seed, points: 5,
    prompt: `Für ein Bauteil soll der Bedarf mit exponentieller Glättung 1. Ordnung prognostiziert werden (α = ${f(a)}). Für Periode 1 lautete die Prognose ${v1} Stück. Die tatsächlichen Bedarfe stehen in der Tabelle.\nBerechnen Sie die Prognosewerte für die Perioden 2, 3 und 4 (2 Nachkommastellen).`,
    table: { head: ['Periode', 'Tatsächlicher Bedarf in Stück'], rows: x.map((z, i) => [i + 1, z]) },
    fields: [2, 3, 4].map((p) => num('v' + p, `Prognose Periode ${p} in Stück`, v[p - 1], 0.06)),
    steps: [{ do: 'v*(t+1) = α · x(t) + (1 − α) · v*(t)', why: 'Neue Prognose = Mischung aus letztem echten Bedarf und letzter Prognose.' },
      ...x.map((z, i) => ({ do: `v*(${i + 2}) = ${f(a)} · ${z} + ${f(1 - a)} · ${f(v[i], 2)} = ${f(v[i + 1], 2)}`, why: ['Echter Bedarf und Prognose derselben Periode einsetzen.', 'Jetzt die eben berechnete Prognose als alten Wert verwenden.', 'Gleiches Muster. Das Ergebnis liegt immer zwischen Bedarf und alter Prognose, das ist eine gute Kontrolle.'][i] }))],
    trap: 'α mit der alten Prognose statt mit dem echten Bedarf multipliziert. Großes α heißt: aktuelle Daten zählen viel.', seenIn: [] };
}

/** Arithmetic, moving and weighted moving average */
export function movingAverage(seed, prm) {
  const r = rng(seed), b = r.int(6, 40) * 10;
  const { x, k } = prm || { x: Array.from({ length: 6 }, () => b + r.int(-20, 20)), k: r.pick([[0.5, 0.3, 0.2], [0.6, 0.3, 0.1], [0.7, 0.2, 0.1], [0.5, 0.4, 0.1]]) };
  const s = x.reduce((m, z) => m + z, 0), l = x.slice(-3).reverse();
  const am = s / 6, gm = (l[0] + l[1] + l[2]) / 3, wm = l[0] * k[0] + l[1] * k[1] + l[2] * k[2];
  return { type: 'movingAverage', seed, points: 4,
    prompt: `Prognostizieren Sie den Bedarf für Periode 7 mit drei Verfahren: arithmetisches Mittel über alle Perioden, gleitendes Mittel über die letzten 3 Perioden, gewichtetes gleitendes Mittel über die letzten 3 Perioden mit den Gewichten ${k.map((z) => f(z)).join(' / ')} (jüngste Periode zuerst). Runden Sie auf 2 Nachkommastellen.`,
    table: { head: ['Periode', 'Bedarf in Stück'], rows: x.map((z, i) => [i + 1, z]) },
    fields: [num('am', 'Arithmetisches Mittel', am, 0.06), num('gm', 'Gleitendes Mittel (n = 3)', gm, 0.06), num('wm', 'Gewichtetes gleitendes Mittel', wm, 0.06)],
    steps: [{ do: `(${x.join(' + ')}) / 6 = ${f(am, 2)}`, why: 'Alle Perioden zählen gleich viel.' },
      { do: `(${l.join(' + ')}) / 3 = ${f(gm, 2)}`, why: 'Nur die letzten drei Perioden, alte Werte fallen heraus.' },
      { do: l.map((z, i) => `${f(k[i])} · ${z}`).join(' + ') + ` = ${f(wm, 2)}`, why: 'Die Gewichte ergeben zusammen 1, deshalb wird nicht mehr geteilt.' }],
    trap: 'Das größte Gewicht auf die älteste statt auf die jüngste Periode gelegt.', seenIn: [] };
}

/** Order time T = t_r + n_L * t_e with surcharges in percent */
export function orderTime(seed, prm) {
  const r = rng(seed);
  const { rg, re, rv, g, e, v, n } = prm || { rg: r.int(4, 30) * 5, re: r.pick([4, 5, 6, 8, 10]), rv: r.pick([5, 8, 10, 12, 15]), g: r.int(4, 60) * 0.5, e: r.pick([4, 5, 6, 8, 10]), v: r.pick([5, 8, 10, 12, 15]), n: r.int(4, 60) * 5 };
  const tr = rg * (1 + (re + rv) / 100), te = g * (1 + (e + v) / 100), T = tr + n * te;
  return { type: 'orderTime', seed, points: 5,
    prompt: `Ein Mitarbeiter fertigt ein Los von ${n} Stück. Die Rüstgrundzeit beträgt ${rg} min, dazu kommen ${re} % Rüsterholungszeit und ${rv} % Rüstverteilzeit (jeweils bezogen auf die Rüstgrundzeit). Die Grundzeit je Stück beträgt ${f(g)} min, dazu kommen ${e} % Erholungszeit und ${v} % Verteilzeit (jeweils bezogen auf die Grundzeit).\nBerechnen Sie die Rüstzeit, die Zeit je Einheit und die Auftragszeit. Runden Sie erst das Endergebnis.`,
    fields: [num('tr', 'Rüstzeit t_r in min', tr, 0.06), num('te', 'Zeit je Einheit t_e in min', te, 0.006), num('T', 'Auftragszeit T in min', T, Math.max(0.06, n * 0.006)), num('h', 'Auftragszeit T in h (2 Nachkommastellen)', T / 60, Math.max(0.02, n * 0.0001))],
    steps: [
      { do: `t_r = t_rg + t_rer + t_rv = ${rg} + ${f(rg * re / 100)} + ${f(rg * rv / 100)} = ${f(tr)} min`, why: 'Rüsten besteht aus Grund-, Erholungs- und Verteilzeit.' },
      { do: `t_e = t_g + t_er + t_v = ${f(g)} + ${f(g * e / 100)} + ${f(g * v / 100)} = ${f(te)} min`, why: 'Gleicher Aufbau, aber je Stück.' },
      { do: `T = t_r + n_L · t_e = ${f(tr)} + ${n} · ${f(te)} = ${f(T, 2)} min`, why: 'Gerüstet wird einmal je Los, ausgeführt wird n-mal.' },
      { do: `T = ${f(T, 2)} / 60 = ${f(T / 60, 2)} h`, why: 'Für den Vergleich mit der Kapazität in Stunden umrechnen.' }],
    trap: 'Rüstzeit mit der Stückzahl multipliziert. Bei reinen Maschinenzeiten gibt es außerdem keine Erholungszeit.', seenIn: [] };
}

/** Make or buy: critical quantity (calculation is an extension, the script compares qualitatively) */
export function makeOrBuy(seed, prm) {
  const r = rng(seed);
  let q = prm;
  while (!q) {
    const kv = r.int(4, 60) * 0.5, d = r.int(2, 30) * 0.5, K = r.int(5, 120) * 500, crit = K / d, m = Math.round((crit * r.pick([0.5, 0.6, 0.75, 1.25, 1.5, 2])) / 50) * 50;
    if (crit >= 200 && crit <= 30000 && Math.abs(m - crit) > 0.1 * crit) q = { kv, p: kv + d, K, m };
  }
  const { kv, p, K, m } = q, crit = K / (p - kv), M = K + kv * m, B = p * m, O = ['Make (Eigenfertigung)', 'Buy (Fremdbezug)'];
  return { type: 'makeOrBuy', seed, points: 5,
    prompt: `Ein Unternehmen kann ein Bauteil selbst fertigen oder zukaufen. Bei Eigenfertigung entstehen Fixkosten von ${K} € pro Jahr und variable Kosten von ${f(kv, 2)} € je Stück. Ein Lieferant bietet das Teil für ${f(p, 2)} € je Stück an. Der Jahresbedarf beträgt ${m} Stück.\nBerechnen Sie die kritische Menge (2 Nachkommastellen) und die Jahreskosten beider Alternativen. Entscheiden Sie nach Kosten.`,
    fields: [num('crit', 'Kritische Menge in Stück', crit, Math.max(0.5, crit * 0.001)), num('M', 'Jahreskosten Make in €', M, 0.5), num('B', 'Jahreskosten Buy in €', B, 0.5), choice('d', 'Günstiger ist', M < B ? O[0] : O[1], O)],
    steps: [
      { do: `K_fix + k_var · x = p · x  ⇒  x = K_fix / (p − k_var) = ${K} / (${f(p, 2)} − ${f(kv, 2)}) = ${f(crit, 2)} Stück`, why: 'An der kritischen Menge kosten beide Wege gleich viel.' },
      { do: `Make: ${K} + ${f(kv, 2)} · ${m} = ${f(M, 2)} €\nBuy: ${f(p, 2)} · ${m} = ${f(B, 2)} €`, why: 'Beide Alternativen für den tatsächlichen Bedarf ausrechnen.' },
      { do: `${m} ${m > crit ? '>' : '<'} ${f(crit, 2)}  ⇒  ${M < B ? O[0] : O[1]}`, why: 'Über der kritischen Menge verteilen sich die Fixkosten auf genug Stück, dann lohnt Make.' }],
    trap: 'Nur die Stückkosten verglichen und die Fixkosten vergessen. In der Begründung auch Qualität, Risiko und Kapitalbedarf nennen.', seenIn: [] };
}

/** XYZ analysis: variation coefficient with n-1 as in the script example */
export function xyz(seed, prm) {
  const r = rng(seed), cls = (k) => (k <= 0.1 ? 'X' : k <= 0.25 ? 'Y' : 'Z');
  const calc = (x) => { const m = x.reduce((s, z) => s + z, 0) / x.length, S = x.reduce((s, z) => s + (z - m) ** 2, 0), sd = Math.sqrt(S / (x.length - 1)); return { x, m, S, sd, k: sd / m }; };
  let arts = prm?.map(calc);
  while (!arts) {
    const c = [0, 0].map(() => { const m = r.int(4, 40) * 5, w = r.pick([0.05, 0.15, 0.2, 0.4]) * m, d = [0, 0, 0].map(() => Math.round((r.int(-100, 100) / 100) * w)); return calc([m + d[0], m + d[1], m + d[2], m - d[0] - d[1] - d[2]]); });
    if (c.every((z) => z.S > 0 && Math.min(...z.x) > 0 && Math.abs(z.k - 0.1) > 0.008 && Math.abs(z.k - 0.25) > 0.008) && cls(c[0].k) !== cls(c[1].k)) arts = c;
  }
  const N = ['Artikel 1', 'Artikel 2'];
  return { type: 'xyz', seed, points: 6,
    prompt: 'Führen Sie für zwei Artikel eine XYZ-Analyse durch. Berechnen Sie Mittelwert, Standardabweichung (mit n − 1 im Nenner) und Variationskoeffizient VK und ordnen Sie die Klassen zu: X bis 0,1, Y über 0,1 bis 0,25, Z darüber. Geben Sie den VK als Dezimalzahl mit mindestens 2 Nachkommastellen an.',
    table: { head: ['Quartal', ...N], rows: [0, 1, 2, 3].map((i) => [i + 1, arts[0].x[i], arts[1].x[i]]) },
    fields: arts.flatMap((a, i) => [num(`m${i + 1}`, `${N[i]}: Mittelwert`, a.m, 0.02), num(`s${i + 1}`, `${N[i]}: Standardabweichung`, a.sd, 0.06), num(`k${i + 1}`, `${N[i]}: VK`, a.k, 0.006), choice(`c${i + 1}`, `${N[i]}: Klasse`, cls(a.k), ['X', 'Y', 'Z'])]),
    steps: arts.flatMap((a, i) => [
      { do: `${N[i]}: Mittelwert = (${a.x.join(' + ')}) / 4 = ${f(a.m, 2)}`, why: 'Durchschnittlicher Bedarf je Periode.' },
      { do: `Summe der quadrierten Abweichungen = ${a.x.map((z) => f((z - a.m) ** 2, 2)).join(' + ')} = ${f(a.S, 2)}\ns = √(${f(a.S, 2)} / 3) = ${f(a.sd, 2)}`, why: 'Abweichung vom Mittelwert quadrieren, addieren, durch n − 1 = 3 teilen, Wurzel ziehen.' },
      { do: `VK = ${f(a.sd, 2)} / ${f(a.m, 2)} = ${f(a.k, 3)}  ⇒  ${cls(a.k)}-Gut`, why: 'Erst der VK macht Artikel mit unterschiedlich großem Bedarf vergleichbar.' }]),
    trap: 'Die Standardabweichung allein verglichen. Gleiche Streuung ist bei kleinem Bedarf viel schlimmer als bei großem.', seenIn: [] };
}

/** Capacity balance for three work stations: delta = supply - demand */
export function capacityMatrix(seed, prm) {
  const r = rng(seed);
  let w = prm;
  while (!w) {
    const c = [1, 2, 3].map(() => ({ ak: r.pick([16, 20, 37.5, 37.5, 40, 75]), bm: r.pick([16, 30, 37.5, 40, 50, 80]), tr: r.int(1, 8) * 0.5, te: r.pick([0.25, 0.5, 0.75, 1, 1.5, 2]), n: r.int(2, 16) * 5 }));
    const d = c.map((z) => Math.min(z.ak, z.bm) - z.tr - z.n * z.te);
    if (d.filter((z) => z < 0).length === 1 && d.every((z) => Math.abs(z) < 25 && z !== 0)) w = c;
  }
  const rows = w.map((z) => ({ ...z, s: Math.min(z.ak, z.bm), T: z.tr + z.n * z.te })).map((z) => ({ ...z, d: z.s - z.T })), i = rows.findIndex((z) => z.d < 0), P = ['Arbeitsplatz 1', 'Arbeitsplatz 2', 'Arbeitsplatz 3'];
  return { type: 'capacityMatrix', seed, points: 7,
    prompt: 'Stellen Sie für drei Arbeitsplätze die Kapazitätsbilanz einer Woche auf. Mitarbeiter und Maschine werden gleichzeitig gebraucht. Berechnen Sie je Arbeitsplatz die Differenz Δ = Kapazitätsangebot − Kapazitätsbedarf (Vorzeichen angeben) und benennen Sie den Engpass.',
    table: { head: ['Arbeitsplatz', 'Arbeitskraft in h', 'Betriebsmittel in h', 'Rüstzeit in h', 'Zeit je Einheit in h', 'Losgröße in Stück'], rows: rows.map((z, k) => [P[k], f(z.ak), f(z.bm), f(z.tr), f(z.te), z.n]) },
    fields: [...rows.map((z, k) => num(`d${k + 1}`, `${P[k]}: Δ in h`, z.d, 0.02)), choice('e', 'Engpass', P[i], P)],
    steps: [
      { do: rows.map((z, k) => `${P[k]}: min(${f(z.ak)}; ${f(z.bm)}) = ${f(z.s)} h`).join('\n'), why: 'Konsolidiertes Angebot: der knappere Faktor begrenzt, deshalb das Minimum.' },
      { do: rows.map((z, k) => `${P[k]}: T = ${f(z.tr)} + ${z.n} · ${f(z.te)} = ${f(z.T)} h`).join('\n'), why: 'Bedarf mit T = t_r + n_L · t_e.' },
      { do: rows.map((z, k) => `${P[k]}: Δ = ${f(z.s)} − ${f(z.T)} = ${f(z.d)} h`).join('\n'), why: 'Plus bedeutet Überhang, minus bedeutet Engpass, null bedeutet exakte Deckung.' },
      { do: `Engpass: ${P[i]}`, why: 'Hier fehlt Kapazität. Mögliche Maßnahmen: Überstunden, zusätzliche Schicht, Auftrag verschieben oder fremd vergeben.' }],
    trap: 'Arbeitskraft und Maschine addiert. Sie arbeiten gleichzeitig, also zählt das Minimum.', seenIn: [] };
}

/** Deterministic planning: gross and net requirements over a bill of materials */
export function mrp(seed, prm) {
  const r = rng(seed);
  const { D, LE, a, LA, b1, b2, LB } = prm || { D: r.int(10, 60) * 10, LE: r.int(1, 8) * 5, a: r.int(2, 4), LA: r.int(1, 12) * 5, b1: r.int(2, 8), b2: r.int(2, 6), LB: r.int(2, 40) * 10 };
  const nE = D - LE, gA = a * nE, nA = gA - LA, gB = b1 * nE + b2 * nA, nB = gB - LB;
  return { type: 'mrp', seed, points: 6,
    prompt: `Ein Möbelhersteller plant ${D} Regale (Bruttoprimärbedarf). Ein Regal besteht aus ${a} Seitenteilen und ${b1} Schrauben. Ein Seitenteil enthält zusätzlich ${b2} Schrauben. Die Lagerbestände stehen in der Tabelle.\nErmitteln Sie mit deterministischer Disposition die Netto- und Bruttobedarfe.`,
    table: { head: ['Teil', 'Lagerbestand in Stück'], rows: [['Regal', LE], ['Seitenteil', LA], ['Schraube', LB]] },
    fields: [['nE', 'Nettoprimärbedarf Regal', nE], ['gA', 'Bruttosekundärbedarf Seitenteil', gA], ['nA', 'Nettosekundärbedarf Seitenteil', nA], ['gB', 'Bruttosekundärbedarf Schraube', gB], ['nB', 'Nettosekundärbedarf Schraube', nB]].map(([id, l, v]) => ({ id, label: l + ' in Stück', kind: 'int', answer: String(v) })),
    steps: [
      { do: `Regal netto = ${D} − ${LE} = ${nE}`, why: 'Was fertig im Lager liegt, muss nicht produziert werden.' },
      { do: `Seitenteil brutto = ${a} · ${nE} = ${gA}`, why: 'Stückliste auflösen, immer mit dem Nettobedarf der Stufe darüber.' },
      { do: `Seitenteil netto = ${gA} − ${LA} = ${nA}`, why: 'Wieder den Lagerbestand abziehen.' },
      { do: `Schraube brutto = ${b1} · ${nE} + ${b2} · ${nA} = ${gB}`, why: 'Die Schraube kommt an zwei Stellen vor: direkt im Regal und im Seitenteil. Beide Bedarfe addieren.' },
      { do: `Schraube netto = ${gB} − ${LB} = ${nB}`, why: 'Diese Menge wird bestellt.' }],
    trap: 'Mit dem Bruttobedarf der oberen Stufe weitergerechnet. Dann werden schon vorhandene Teile noch einmal beschafft.', seenIn: [] };
}

/** Linear regression over five periods */
export function regression(seed, prm) {
  const r = rng(seed), b0 = r.int(8, 30) * 10, s = r.pick([-12, -8, -5, 4, 6, 9, 12, 15]);
  const y = prm || [1, 2, 3, 4, 5].map((t) => b0 + s * t + r.int(-4, 4));
  const my = y.reduce((m, z) => m + z, 0) / 5, S = y.reduce((m, z, i) => m + (i - 2) * (z - my), 0), b = S / 10, a = my - b * 3, v = a + b * 6;
  return { type: 'regression', seed, points: 6,
    prompt: 'Der Bedarf eines Artikels zeigt einen Trend. Bestimmen Sie mit linearer Regression die Trendgerade v(t) = a + b · t und prognostizieren Sie den Bedarf für Periode 6. Runden Sie auf 2 Nachkommastellen.',
    table: { head: ['Periode t', 'Bedarf in Stück'], rows: y.map((z, i) => [i + 1, z]) },
    fields: [num('b', 'Steigung b', b, 0.011), num('a', 'Achsenabschnitt a', a, 0.06), num('v', 'Prognose Periode 6 in Stück', v, 0.1)],
    steps: [
      { do: `Mittelwerte: t̄ = 3, x̄ = (${y.join(' + ')}) / 5 = ${f(my, 2)}`, why: 'Die Gerade läuft immer durch den Punkt aus beiden Mittelwerten.' },
      { do: `Σ (t − t̄) · (x − x̄) = ${f(S, 2)}\nΣ (t − t̄)² = 4 + 1 + 0 + 1 + 4 = 10`, why: 'Für jede Periode beide Abweichungen multiplizieren, dann addieren.' },
      { do: `b = ${f(S, 2)} / 10 = ${f(b, 2)}`, why: 'Veränderung des Bedarfs pro Periode.' },
      { do: `a = ${f(my, 2)} − (${f(b, 2)}) · 3 = ${f(a, 2)}`, why: 'Aus a = x̄ − b · t̄.' },
      { do: `v(6) = ${f(a, 2)} + (${f(b, 2)}) · 6 = ${f(v, 2)}`, why: 'Die Periode in die Gerade einsetzen.' }],
    trap: 'Bei fallendem Bedarf das Minus der Steigung verloren.', seenIn: [] };
}

/** Learning curve with any multiple alpha instead of a doubling */
export function learningGeneral(seed, prm) {
  const r = rng(seed);
  const { n, al, t1, t2, k } = prm || (() => { const t1 = r.int(8, 60); return { n: r.pick([50, 100, 150, 200, 300]), al: r.pick([3, 4, 5]), t1, t2: Math.round(t1 * r.pick([0.7, 0.75, 0.8, 0.85, 0.9]) * 10) / 10, k: r.pick([2, 6, 8, 10, 12]) }; })();
  const L = t2 / t1, p = -Math.log(L) / Math.log(al), m = n * k, t = t1 * k ** -p;
  return { type: 'learningGeneral', seed, points: 6,
    prompt: `In einer Montage dauert das ${n}. Stück ${f(t1)} Minuten und das ${n * al}. Stück ${f(t2)} Minuten. Berechnen Sie die relative Aufwandsreduzierung, die Lernrate (als Dezimalzahl), den Exponenten p und die Zeit für das ${m}. Stück. Rechnen Sie mit mindestens 4 Nachkommastellen weiter.`,
    fields: [num('R', 'Relative Aufwandsreduzierung in %', (1 - L) * 100, 0.06), num('L', 'Lernrate', L, 0.006), num('p', 'Exponent p', p, 0.006), num('t', `Zeit für das ${m}. Stück in min`, t, Math.max(0.02, t * 0.012))],
    steps: [
      { do: `RA = (1 − ${f(t2)} / ${f(t1)}) · 100 = ${f((1 - L) * 100, 2)} %`, why: 'Anteil der Zeit, der weggefallen ist.' },
      { do: `LR = 1 − RA/100 = ${f(L)}`, why: `Diese Lernrate gilt hier pro Ver-${al}-fachung, nicht pro Verdopplung.` },
      { do: `α = ${n * al} / ${n} = ${al}\np = −log(${f(L)}) / log(${al}) = ${f(p)}`, why: 'α ist das Vielfache der Menge zwischen den beiden Messungen. Die Basis des Logarithmus ist egal, sie muss nur oben und unten gleich sein.' },
      { do: `t(${m}) = ${f(t1)} · (${m} / ${n})^(−${f(p)}) = ${f(t, 2)} min`, why: 'Basiszeit mal Mengenverhältnis hoch minus p.' }],
    trap: `Durch log(2) geteilt, obwohl sich die Menge ver-${al}-facht hat.`, seenIn: [] };
}

/** Planning effort with and without ABC classes */
export function planningEffort(seed, prm) {
  const r = rng(seed);
  const { N, m, a, b, mb, mc } = prm || { N: r.int(4, 60) * 1000, m: r.pick([10, 12, 15, 18, 20, 24]), a: r.pick([10, 15, 20]), b: r.pick([20, 25, 30]), mb: r.pick([4, 5, 6, 8]), mc: r.pick([1, 2, 3]) };
  const h0 = (N * m) / 60, w0 = Math.ceil(Math.round(N * m) / 9600), M1 = Math.round((N * (a * m + b * mb + (100 - a - b) * mc)) / 100), h1 = M1 / 60, w1 = Math.ceil(M1 / 9600);
  return { type: 'planningEffort', seed, points: 5,
    prompt: `Ein Händler disponiert ${N} Beschaffungspositionen. Bisher wird jede Position mit ${m} min pro Monat geplant. Ein Disponent arbeitet 160 h pro Monat. Nach einer ABC-Analyse sind ${a} % der Positionen A-Teile (weiter ${m} min), ${b} % B-Teile (${mb} min) und der Rest C-Teile (${mc} min).\nBerechnen Sie den Planungsaufwand pro Monat und die Zahl der Disponenten (aufrunden) vorher und nachher.`,
    fields: [num('h0', 'Aufwand vorher in h', h0, Math.max(0.1, h0 * 0.001)), { id: 'w0', label: 'Disponenten vorher', kind: 'int', answer: String(w0) }, num('h1', 'Aufwand nachher in h', h1, Math.max(0.1, h1 * 0.001)), { id: 'w1', label: 'Disponenten nachher', kind: 'int', answer: String(w1) }],
    steps: [
      { do: `Vorher: ${N} · ${m} / 60 = ${f(h0, 2)} h  ⇒  ${f(h0, 2)} / 160 = ${f(h0 / 160, 2)}  ⇒  ${w0} Disponenten`, why: 'Alle Positionen werden gleich behandelt.' },
      { do: `A: ${f(N * a / 100)} · ${m} min, B: ${f(N * b / 100)} · ${mb} min, C: ${f(N * (100 - a - b) / 100)} · ${mc} min`, why: 'Jede Klasse bekommt ihren eigenen Aufwand.' },
      { do: `Nachher: ${M1} min / 60 = ${f(h1, 2)} h  ⇒  ${f(h1 / 160, 2)}  ⇒  ${w1} Disponenten`, why: 'Genau das ist das Ziel der ABC-Analyse: viel Wert genau planen, mit wenig Aufwand.' }],
    trap: 'Minuten und Stunden gemischt oder die Zahl der Disponenten abgerundet.', seenIn: [] };
}

/** Simple bull-whip model: surcharge per stage and shrinking lead time */
export function bullwhip(seed, prm) {
  const r = rng(seed);
  const { q, s, k, L } = prm || (() => { const k = r.int(3, 6); return { q: r.int(4, 40) * 10, s: r.pick([5, 8, 10, 12, 15, 20]), k, L: r.int(k + 2, 14) }; })();
  const Q = q * (1 + s / 100) ** (k - 1), d = L - k + 1, p1 = q / L, pk = Q / d;
  return { type: 'bullwhip', seed, points: 6,
    prompt: `Der Endkunde bestellt ${q} Stück. In einer Lieferkette mit ${k} Stufen schlägt jede vorgelagerte Stufe ${s} % Sicherheit auf die erhaltene Bestellung auf und hat jeweils einen Tag weniger Zeit. Stufe 1 (kundennah) produziert genau ${q} Stück und hat ${L} Tage Zeit.\nBerechnen Sie für Stufe ${k} die Produktionsmenge und die verfügbaren Tage sowie die nötige Tagesproduktion von Stufe 1 und Stufe ${k}. Runden Sie auf 2 Nachkommastellen, aber erst am Ende.`,
    fields: [num('Q', `Menge Stufe ${k} in Stück`, Q, Math.max(0.06, Q * 0.002)), { id: 'd', label: `Verfügbare Tage Stufe ${k}`, kind: 'int', answer: String(d) }, num('p1', 'Tagesproduktion Stufe 1 in Stück', p1, 0.02), num('pk', `Tagesproduktion Stufe ${k} in Stück`, pk, Math.max(0.03, pk * 0.003))],
    steps: [
      { do: `Menge = ${q} · ${f(1 + s / 100)}^${k - 1} = ${f(Q, 2)} Stück`, why: `Bis Stufe ${k} wird ${k - 1}-mal aufgeschlagen, jeweils auf die schon erhöhte Menge.` },
      { do: `Tage = ${L} − ${k - 1} = ${d}`, why: 'Jede Stufe verliert einen Tag.' },
      { do: `Stufe 1: ${q} / ${L} = ${f(p1, 2)} Stück/Tag\nStufe ${k}: ${f(Q, 2)} / ${d} = ${f(pk, 2)} Stück/Tag`, why: `Die Tageslast ist am Anfang der Kette ${f(pk / p1, 2)}-mal so hoch, obwohl der Kunde nichts geändert hat. Das ist der Bull-Whip-Effekt.` }],
    trap: `Den Aufschlag ${k}-mal statt ${k - 1}-mal gerechnet. Stufe 1 schlägt nichts auf.`, seenIn: [] };
}

export const GENERATORS = { andler, smoothing, movingAverage, orderTime, makeOrBuy, xyz, capacityMatrix, mrp, regression, learningGeneral, planningEffort, bullwhip };

/** BWL 1 (Tettenborn): short calculation and classification tasks. Own numbers, same skills as in the lecture exercises. */
import { rng } from './rechner.js';
import { f } from './mathe.js';
const eur = (v) => (v < 0 ? '−' : '') + String(Math.round(Math.abs(v))).replace(/\B(?=(\d{3})+$)/g, '.') + ' €';
const dot = (v) => String(v).replace(/\B(?=(\d{3})+$)/g, '.');
const r2 = (v) => Math.round(v * 100) / 100;
const num = (id, label, answer, tol = 0.011) => ({ id, label, kind: 'num', answer: r2(answer), tol });
const choice = (id, label, options, answer) => ({ id, label, kind: 'choice', options, answer });

export function productivity(seed) {
  const r = rng(seed), kg = r.pick([5, 8, 10, 20, 25, 40]), per = r.pick([20, 40, 50, 80, 100]), out = kg * per, pk = r.int(2, 12);
  const unit = pk / per, pv = r2(unit * r.pick([0.8, 1.25, 1.5, 2]) + 0.004) || 0.05, inV = kg * pk, outV = out * pv, w = outV / inV;
  const [mat, prod] = r.pick([['Stahl', 'Klammern'], ['Teig', 'Kekse'], ['Kunststoff', 'Dübel'], ['Papier', 'Karten']]);
  return { type: 'productivity', seed, points: 3,
    prompt: `Aus ${kg} kg ${mat} werden ${dot(out)} ${prod} hergestellt. ${mat} kostet ${f(pk, 2)} € pro kg, ein Stück wird für ${f(pv, 2)} € verkauft. Berechnen Sie die Produktivität und die Wirtschaftlichkeit (auf zwei Nachkommastellen).`,
    fields: [num('p', 'Produktivität in Stück pro kg', per), num('w', 'Wirtschaftlichkeit', w, 0.006), choice('u', 'Urteil', ['wirtschaftlich', 'unwirtschaftlich', 'kostendeckend'], Math.abs(outV - inV) < 1e-9 ? 'kostendeckend' : outV > inV ? 'wirtschaftlich' : 'unwirtschaftlich')],
    steps: [{ do: `Produktivität = ${dot(out)} Stück / ${kg} kg = ${per} Stück pro kg`, why: 'Menge durch Menge: Output geteilt durch Input.' },
      { do: `Ertrag = ${dot(out)} · ${f(pv, 2)} € = ${f(outV, 2)} €; Aufwand = ${kg} · ${f(pk, 2)} € = ${f(inV, 2)} €`, why: 'Für die Wirtschaftlichkeit werden die Mengen mit Preisen bewertet.' },
      { do: `Wirtschaftlichkeit = ${f(outV, 2)} / ${f(inV, 2)} = ${f(w, 2)}`, why: 'Größer als 1 heißt: Der Ertrag ist höher als der Aufwand.' }],
    trap: 'Produktivität vergleicht Mengen, Wirtschaftlichkeit vergleicht Werte. Nur die Wirtschaftlichkeit hat keine Einheit.', seenIn: ['Kapitel 1'] };
}

export function profitability(seed) {
  const r = rng(seed), ek = r.int(10, 80) * 5000, fk = r.int(8, 120) * 5000, i = r.pick([3, 4, 5, 6]), z = fk * i / 100, g = r.int(1, 14) * ek / 100, gk = ek + fk, e = g / ek * 100, t = (g + z) / gk * 100;
  return { type: 'profitability', seed, points: 4,
    prompt: `Ein Unternehmen arbeitet mit ${eur(ek)} Eigenkapital und ${eur(fk)} Fremdkapital. Der Gewinn beträgt ${eur(g)}, die gezahlten Fremdkapitalzinsen ${eur(z)}. Berechnen Sie Eigenkapital- und Gesamtkapitalrentabilität in Prozent (auf zwei Nachkommastellen).`,
    fields: [num('e', 'Eigenkapitalrentabilität in %', e), num('g', 'Gesamtkapitalrentabilität in %', t)],
    steps: [{ do: `EKR = ${eur(g)} / ${eur(ek)} · 100 = ${f(e, 2)} %`, why: 'So hat sich das Geld der Eigentümer verzinst.' },
      { do: `Gesamtkapital = ${eur(ek)} + ${eur(fk)} = ${eur(gk)}`, why: 'Eigen- und Fremdkapital zusammen.' },
      { do: `GKR = (${eur(g)} + ${eur(z)}) / ${eur(gk)} · 100 = ${f(t, 2)} %`, why: 'Die Zinsen kommen dazu, weil sie der Ertrag der Fremdkapitalgeber sind.' }],
    trap: 'Bei der Gesamtkapitalrentabilität die Fremdkapitalzinsen nicht vergessen.', seenIn: ['Kapitel 1'] };
}

export function liquidityPlan(seed) {
  const r = rng(seed), k = (a, b) => r.int(a, b) * 10, start = k(2, 20), inn = [['Umsatzerlöse', k(40, 90)], ['Zuschuss des Staates', k(1, 8)]], out = [['Löhne und Gehälter', k(8, 25)], ['Kauf einer Maschine', k(10, 50)], ['Werkstoffe', k(8, 25)], ['Steuern', k(2, 8)], ['Tilgung eines Darlehens', k(1, 8)]];
  const sum = (l) => l.reduce((s, x) => s + x[1], 0), I = sum(inn), O = sum(out), end = start + I - O;
  return { type: 'liquidityPlan', seed, points: 4,
    prompt: `Ein Unternehmen beginnt das Jahr mit ${start} Tsd. € flüssigen Mitteln und plant die folgenden Zahlungen (in Tsd. €). Bleibt es nach diesem Plan zahlungsfähig?`,
    table: { head: ['Zahlung', 'Art', 'Tsd. €'], rows: [...inn.map(([n, v]) => [n, 'Einzahlung', v]), ...out.map(([n, v]) => [n, 'Auszahlung', v])] },
    fields: [num('i', 'Summe Einzahlungen in Tsd. €', I), num('o', 'Summe Auszahlungen in Tsd. €', O), num('e', 'Bestand am Jahresende in Tsd. €', end), choice('u', 'Zahlungsfähig am Jahresende?', ['ja', 'nein'], end >= 0 ? 'ja' : 'nein')],
    steps: [{ do: `Einzahlungen: ${inn.map((x) => x[1]).join(' + ')} = ${I}`, why: 'Alles, was Geld ins Unternehmen bringt.' }, { do: `Auszahlungen: ${out.map((x) => x[1]).join(' + ')} = ${O}`, why: 'Auch die Tilgung und der Maschinenkauf kosten flüssige Mittel.' },
      { do: `Endbestand: ${start} + ${I} − ${O} = ${String(end).replace('-', '−')}`, why: 'Anfangsbestand plus Einzahlungen minus Auszahlungen.' },
      { do: end >= 0 ? 'Der Bestand reicht. Trotzdem prüfen, wann im Jahr das Geld kommt.' : 'Es fehlt Geld. Möglich sind zum Beispiel ein Kredit, neues Eigenkapital, Leasing statt Kauf oder schnelleres Eintreiben von Forderungen.', why: 'Ein Jahresplan zeigt keine Engpässe innerhalb des Jahres.' }],
    trap: 'Es zählen Ein- und Auszahlungen, nicht Erträge und Aufwendungen. Den Anfangsbestand nicht vergessen.', seenIn: ['Kapitel 1'] };
}

export function experienceCurve(seed) {
  const r = rng(seed), x = r.pick([1000, 2000, 2500, 4000]), k = r.int(10, 90) * 10, q = r.pick([75, 80, 85, 90]), n = r.int(1, 3), k1 = k * (q / 100) ** n, X = x * 2 ** n;
  return { type: 'experienceCurve', seed, points: 4,
    prompt: `Bei einer kumulierten Menge von ${dot(x)} Stück betragen die Stückkosten ${eur(k)}. Bei jeder Verdopplung der kumulierten Menge sinken sie auf ${q} % des vorherigen Werts. Wie hoch sind die Stückkosten bei einer kumulierten Menge von ${dot(X)} Stück (auf zwei Nachkommastellen)?`,
    fields: [{ id: 'n', label: 'Anzahl Verdopplungen', kind: 'int', answer: n }, num('k', 'Stückkosten in €', k1)],
    steps: [{ do: `${dot(x)} → ${dot(X)}: ${n} ${n === 1 ? 'Verdopplung' : 'Verdopplungen'}`, why: `${dot(x)} · 2${'¹²³'[n - 1]} = ${dot(X)}` }, { do: `${k} € · 0,${q}${'¹²³'[n - 1].replace('¹', '')} = ${f(k1, 2)} €`, why: 'Für jede Verdopplung einmal mit der Erfahrungsrate multiplizieren.' }],
    trap: `Nicht ${q} % abziehen, sondern auf ${q} % senken.`, seenIn: ['Kapitel 3'] };
}

export function expectedValue(seed) {
  const r = rng(seed); let p, a, b, ea, eb;
  do { const p1 = r.pick([0.2, 0.3, 0.4]), p2 = r.pick([0.3, 0.4, 0.5]); p = [p1, p2, r2(1 - p1 - p2)]; a = [r.int(10, 30), r.int(4, 12), -r.int(2, 18)].map((v) => v * 10); b = [r.int(8, 14), r.int(6, 10), r.int(1, 5)].map((v) => v * 10); const E = (l) => r2(l.reduce((s, v, i) => s + v * p[i], 0)); ea = E(a); eb = E(b); } while (Math.abs(ea - eb) < 2);
  const m = (v) => String(v).replace('-', '−'), calc = (l) => l.map((v, i) => `${f(p[i], 1)} · ${v < 0 ? `(${m(v)})` : v}`).join(' + ');
  return { type: 'expectedValue', seed, points: 4,
    prompt: 'Ein Unternehmen vergleicht zwei Projekte. Die Tabelle zeigt den Gewinn in Tsd. € je Marktlage. Berechnen Sie die Erwartungswerte und entscheiden Sie.',
    table: { head: ['', `gut (${p[0] * 100} %)`, `normal (${p[1] * 100} %)`, `schlecht (${Math.round(p[2] * 100)} %)`], rows: [['Projekt A', ...a.map(m)], ['Projekt B', ...b.map(m)]] },
    fields: [num('a', 'Erwartungswert A in Tsd. €', ea), num('b', 'Erwartungswert B in Tsd. €', eb), choice('n', 'Wahl bei risikoneutraler Einstellung', ['Projekt A', 'Projekt B'], ea > eb ? 'Projekt A' : 'Projekt B'), choice('s', 'Welches Projekt vermeidet Verluste in jeder Marktlage?', ['Projekt A', 'Projekt B'], 'Projekt B')],
    steps: [{ do: `A: ${calc(a)} = ${m(f(ea, 2))}`, why: 'Jeden Gewinn mit seiner Wahrscheinlichkeit gewichten und addieren.' }, { do: `B: ${calc(b)} = ${m(f(eb, 2))}`, why: 'Gleiche Rechnung.' },
      { do: `Risikoneutral: ${ea > eb ? 'Projekt A' : 'Projekt B'}`, why: 'Wer risikoneutral ist, schaut nur auf den Erwartungswert.' }, { do: 'Risikoscheu: eher Projekt B', why: 'B macht auch bei schlechter Marktlage keinen Verlust.' }],
    trap: 'Der Erwartungswert ist ein Durchschnitt, kein Ergebnis, das wirklich eintreten muss.', seenIn: ['Kapitel 3'] };
}

export function shares(seed) {
  const r = rng(seed), q = r.pick([r.int(5, 24), r.int(26, 29), r.int(31, 49), r.int(51, 74), r.int(76, 94), r.int(95, 99)]);
  const O = ['Minderheitsbeteiligung', 'Sperrminorität', 'Kontrollbeteiligung', 'einfache Mehrheit', 'qualifizierte Mehrheit', 'Squeeze-out möglich'], i = q >= 95 ? 5 : q >= 75 ? 4 : q > 50 ? 3 : q >= 30 ? 2 : q > 25 ? 1 : 0;
  const W = ['geringer Einfluss', 'kann satzungsändernde Beschlüsse verhindern', 'übt Kontrolle aus, börsennotiert ist dann ein Übernahmeangebot nötig', 'kann die Gesellschaft beherrschen', 'kann die Satzung ändern, das Kapital erhöhen oder die Gesellschaft auflösen', 'kann die übrigen Aktionäre gegen eine angemessene Barabfindung ausschließen'];
  return { type: 'shares', seed, points: 2, prompt: `Ein Investor hält ${q} % der Aktien einer Aktiengesellschaft. Welche höchste Stufe der Beteiligung hat er erreicht?`,
    fields: [choice('x', 'Höchste erreichte Stufe', O, O[i])], steps: [{ do: 'Grenzen: über 25 %, 30 %, über 50 %, 75 %, 95 %', why: 'Diese Schwellen auswendig lernen, sie passen gut auf den Spickzettel.' }, { do: `${q} % ⇒ ${O[i]}`, why: `Der Investor ${W[i].startsWith('geringer') ? 'hat nur geringen Einfluss' : W[i]}.` }],
    trap: 'Mit mehr als 25 % kann man nur blockieren. Zum Ändern der Satzung braucht man 75 %.', seenIn: ['Kapitel 2'] };
}
export const GENERATORS = { productivity, profitability, liquidityPlan, experienceCurve, expectedValue, shares };

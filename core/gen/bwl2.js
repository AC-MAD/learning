/** Task generators for BWL chapters 5 and 8: staff planning, net pay, purchase cost and depreciation, overhead calculation. Pure functions, same seed = same task. */
import { rng } from './rechner.js';

const rd = (v, d = 2) => { const k = 10 ** d; return Math.round(v * k + Math.sign(v) * 1e-7) / k; };
const z = (v, d = 2, fix = false) => { const a = Math.abs(rd(v, d)), [i, k] = (fix ? a.toFixed(d) : String(a)).split('.'); return (rd(v, d) < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+$)/g, '.') + (k ? ',' + k : ''); };
const eur = (v) => (Number.isInteger(rd(v)) ? z(v) : z(v, 2, true)) + ' €';
const num = (id, label, v, d = 2, tol = 0.011) => ({ id, label, kind: 'num', answer: rd(v, d), tol });
const choice = (id, label, options, answer) => ({ id, label, kind: 'choice', options, answer });
const Q = { 2: 'April', 3: 'Juli', 4: 'Oktober' }, part = (k) => (5 - k) / 4;

/** BWL-T29: need, leavers, joiners, expected staff, gap (six steps of the lecture) */
export function staffPlan(seed, prm) {
  const r = rng(seed), W = r.pick([['Velotraum GmbH', 'Lastenräder', 'der Montage'], ['Holzklang GmbH', 'Gitarren', 'der Werkstatt'], ['Nordlicht GmbH', 'Stehlampen', 'der Fertigung'], ['Zeltwerk GmbH', 'Familienzelte', 'der Näherei'], ['Paddelfreund GmbH', 'Kajaks', 'der Produktion']]);
  let q = prm;
  while (!q) {
    const c = { P: r.pick([80, 100, 120, 160, 200, 240]), N: r.int(5, 14), k1: r.pick([2, 3, 4]), k2: r.pick([2, 3, 4]), pct: r.pick([40, 50, 60, 80]), k3: r.int(0, 1) ? r.pick([2, 3, 4]) : 0, x: 0 };
    c.x = c.N + r.int(-6, 4) / 2; const d = c.N - part(c.k1) - part(c.k2) * (1 - c.pct / 100) + (c.k3 ? part(c.k3) : 0) - c.x;
    if (Math.abs(d) >= 0.2 && c.x > 2) q = c;
  }
  const { P, N, k1, k2, pct, k3, x } = q, S = P * x, o1 = part(k1), o2 = part(k2) * (1 - pct / 100), out = o1 + o2, inn = k3 ? part(k3) : 0, have = N - out + inn, d = have - x, O = ['Personalbeschaffung', 'Personalabbau'];
  return { type: 'staffPlan', seed, points: 6,
    prompt: `Die ${W[0]} will im nächsten Jahr ${z(S)} ${W[1]} herstellen und verkaufen. Eine Vollzeitkraft schafft ${P} Stück pro Jahr. Zu Jahresbeginn arbeiten ${N} Vollzeitkräfte in ${W[2]}.\n- Eine Person geht ab Anfang ${Q[k1]} für zwei Jahre in Elternzeit.\n- Eine Person beginnt ein Studium und arbeitet ab Anfang ${Q[k2]} nur noch zu ${pct} %.${k3 ? `\n- Eine Auszubildende besteht die Prüfung und arbeitet ab Anfang ${Q[k3]} als Vollzeitkraft mit.` : ''}\nErstellen Sie die Personalplanung in Vollzeitstellen im Jahresdurchschnitt. Wie viele Stück schafft das Team ohne weitere Maßnahmen?`,
    fields: [num('need', 'Personalbedarf in Stellen', x), num('out', 'Abgänge in Stellen', out), ...(k3 ? [num('inn', 'Zugänge in Stellen', inn)] : []), num('have', 'Voraussichtlicher Bestand in Stellen', have), num('gap', 'Abweichung vom Bedarf in Stellen (ohne Vorzeichen)', Math.abs(d)), choice('act', 'Was ist nötig?', O, d < 0 ? O[0] : O[1]), num('units', 'Mögliche Stückzahl im Jahr', have * P, 2, 0.5)],
    steps: [{ do: `Bedarf = ${z(S)} / ${P} = ${z(x)} Stellen`, why: 'Geplante Menge geteilt durch das, was eine Person im Jahr schafft.' }, { do: `Bestand zu Jahresbeginn: ${N} Stellen`, why: 'So viele Vollzeitkräfte sind da.' },
      { do: `Elternzeit ab ${Q[k1]}: ${z(o1)} Stellen\nStudium ab ${Q[k2]}: ${z(part(k2))} · ${100 - pct} % = ${z(o2)} Stellen\nAbgänge zusammen = ${z(out)}`, why: `Von ${Q[k1]} bis Dezember sind es ${(5 - k1) * 3} von 12 Monaten. Beim Studium fehlen nur ${100 - pct} % der Arbeitszeit, und auch das erst ab ${Q[k2]}.` },
      ...(k3 ? [{ do: `Zugang ab ${Q[k3]}: ${z(inn)} Stellen`, why: `${(5 - k3) * 3} von 12 Monaten.` }] : []),
      { do: `Voraussichtlicher Bestand = ${N} − ${z(out)}${k3 ? ` + ${z(inn)}` : ''} = ${z(have)} Stellen`, why: 'Bestand minus Abgänge plus Zugänge.' },
      { do: `${z(have)} − ${z(x)} = ${z(d)} ⇒ ${d < 0 ? O[0] : O[1]}`, why: d < 0 ? 'Der Bestand ist kleiner als der Bedarf, es fehlen Leute.' : 'Der Bestand ist größer als der Bedarf, es sind zu viele Leute da.' }, { do: `Mögliche Menge = ${z(have)} · ${P} = ${z(have * P)} Stück`, why: 'So viel schafft das Team im Jahr, wenn nichts passiert.' }],
    trap: 'Die Elternzeit als ganze Stelle abgezogen, obwohl die Person einen Teil des Jahres noch da ist.', seenIn: [] };
}

/** BWL-T32: from gross to net pay and the cost for the employer. All rates are given in the task. */
export function netPay(seed, prm) {
  const r = rng(seed), q = prm || { B: r.int(24, 50) * 100, zb: r.pick([2.4, 2.6, 2.8, 3, 3.2]), kid: r.int(0, 1) === 1, ch: r.int(0, 1) === 1, t: r.int(8, 15) }, { B, zb, kid, ch } = q, L = Math.round((B * q.t) / 1000) * 10;
  const c = (p) => rd((B * p) / 100), kv = 7.3 + zb / 2, pv = kid ? 1.8 : 2.4, K = c(kv), R = c(9.3), A = c(1.3), P = c(pv), sv = rd(K + R + A + P), ki = ch ? rd(L * 0.09) : 0, tax = rd(L + ki), net = rd(B - sv - tax), ag = rd(K + R + A + c(1.8)), cost = rd(B + ag);
  const who = r.pick(['Mira Vogt', 'Jonas Adler', 'Selin Kaya', 'Paul Brenner', 'Lea Winter']);
  return { type: 'netPay', seed, points: 6,
    prompt: `${who} ist 31 Jahre alt, hat ${kid ? 'ein Kind' : 'keine Kinder'} und verdient ${eur(B)} brutto im Monat. Die Lohnsteuer beträgt ${eur(L)}, ein Solidaritätszuschlag fällt nicht an. ${ch ? 'Es wird Kirchensteuer von 9 % der Lohnsteuer gezahlt.' : 'Es wird keine Kirchensteuer gezahlt.'}\nBerechnen Sie die Beiträge der Person zur Sozialversicherung, die Steuern, das Nettoentgelt und die gesamten Kosten für den Arbeitgeber (ohne Unfallversicherung und Umlagen). Runden Sie jeden Beitrag auf Cent.`,
    table: { head: ['Versicherung', 'Anteil Arbeitnehmer', 'Anteil Arbeitgeber'], rows: [['Krankenversicherung', `7,3 % + ${z(zb / 2)} % (halber Zusatzbeitrag)`, `7,3 % + ${z(zb / 2)} %`], ['Rentenversicherung', '9,3 %', '9,3 %'], ['Arbeitslosenversicherung', '1,3 %', '1,3 %'], ['Pflegeversicherung', '1,8 %, ohne Kinder + 0,6 %', '1,8 %']] },
    fields: [num('sv', 'Sozialversicherung Arbeitnehmer in €', sv, 2, 0.021), num('tax', 'Steuern in €', tax), num('net', 'Nettoentgelt in €', net, 2, 0.021), num('cost', 'Gesamtkosten des Arbeitgebers in €', cost, 2, 0.021)],
    steps: [{ do: `Krankenversicherung: ${eur(B)} · ${z(kv)} % = ${eur(K)}\nRentenversicherung: ${eur(B)} · 9,3 % = ${eur(R)}\nArbeitslosenversicherung: ${eur(B)} · 1,3 % = ${eur(A)}\nPflegeversicherung: ${eur(B)} · ${z(pv)} % = ${eur(P)}`, why: kid ? 'Mit Kind fällt der Zuschlag von 0,6 % in der Pflegeversicherung weg.' : 'Ohne Kinder kommen in der Pflegeversicherung 0,6 % dazu.' }, { do: `Sozialversicherung = ${eur(sv)}`, why: 'Die Summe der vier Beiträge.' },
      { do: ch ? `Steuern = ${eur(L)} + 9 % · ${eur(L)} = ${eur(L)} + ${eur(ki)} = ${eur(tax)}` : `Steuern = ${eur(L)}`, why: ch ? 'Die Kirchensteuer rechnet man von der Lohnsteuer, nicht vom Bruttolohn.' : 'Hier fällt nur die Lohnsteuer an.' }, { do: `Netto = ${eur(B)} − ${eur(sv)} − ${eur(tax)} = ${eur(net)}`, why: 'Brutto minus Sozialversicherung minus Steuern.' },
      { do: `Arbeitgeberanteil = ${eur(K)} + ${eur(R)} + ${eur(A)} + ${eur(c(1.8))} = ${eur(ag)}\nGesamtkosten = ${eur(B)} + ${eur(ag)} = ${eur(cost)}`, why: 'Der Arbeitgeber zahlt seinen Anteil zusätzlich zum Brutto. Den Zuschlag für Kinderlose trägt die Person allein.' }],
    trap: 'Die Kirchensteuer vom Bruttolohn gerechnet oder den Arbeitgeberanteil vom Lohn abgezogen.', seenIn: [] };
}

/** BWL-T35: purchase cost, straight-line depreciation, book value, lower fair value */
export function assetCost(seed, prm) {
  const r = rng(seed), W = r.pick([['Druckerei Moor GmbH', 'eine Druckmaschine'], ['Bäckerei Lind GmbH', 'einen Backofen'], ['Metallbau Stern GmbH', 'eine Laserschneidanlage'], ['Kelterei Rebhang GmbH', 'eine Abfüllanlage'], ['Wäscherei Klar GmbH', 'eine Waschstraße']]);
  let q = prm;
  while (!q) {
    const c = { L: r.int(20, 160) * 1000, ra: r.pick([5, 8, 10, 15, 20]), tr: r.int(4, 30) * 100, mo: r.int(6, 50) * 100, wa: r.int(5, 30) * 100, n: r.pick([4, 5, 8, 10]), t: 0, lost: r.int(0, 1) === 1, f: r.int(50, 85) }; c.t = r.int(1, c.n - 2);
    const ak = c.L * (1 - c.ra / 100) + c.tr + c.mo; if (Number.isInteger(ak / c.n) && ak % 100 === 0) q = c;
  }
  const { L, ra, tr, mo, wa, n, t, lost, f } = q, D = (L * ra) / 100, ak = L - D + tr + mo, dep = ak / n, bv = ak - t * dep, fv = Math.round((bv * f) / 10000) * 100, end = lost ? fv : bv;
  return { type: 'assetCost', seed, points: 6,
    prompt: `Die ${W[0]} kauft Anfang Januar ${W[1]}. Alle Beträge sind ohne Umsatzsteuer.\n- Listenpreis ${eur(L)}, darauf ${ra} % Rabatt\n- Transport ${eur(tr)}\n- Aufbau und Anschluss ${eur(mo)}\n- Wartungsvertrag ${eur(wa)} pro Jahr\nDie Nutzungsdauer beträgt ${n} Jahre, abgeschrieben wird linear. Am Ende des ${t}. Jahres ist die Anlage am Markt nur noch ${eur(fv)} wert. ${lost ? 'Der Wert wird sich voraussichtlich nicht mehr erholen.' : 'Das liegt an einer kurzen Schwäche des Marktes, der Wert wird sich voraussichtlich bald erholen.'}\nBerechnen Sie die Anschaffungskosten, die jährliche Abschreibung und den Buchwert nach ${t} ${t === 1 ? 'Jahr' : 'Jahren'}. Mit welchem Wert steht die Sachanlage dann in der Bilanz?`,
    fields: [num('ak', 'Anschaffungskosten in €', ak, 2, 0.5), num('dep', 'Abschreibung pro Jahr in €', dep, 2, 0.5), num('bv', `Buchwert nach ${t} ${t === 1 ? 'Jahr' : 'Jahren'} in €`, bv, 2, 0.5), num('end', 'Wert in der Bilanz in €', end, 2, 0.5)],
    steps: [{ do: `Rabatt = ${eur(L)} · ${ra} % = ${eur(D)}`, why: 'Ein Nachlass senkt die Anschaffungskosten.' }, { do: `Anschaffungskosten = ${eur(L)} − ${eur(D)} + ${eur(tr)} + ${eur(mo)} = ${eur(ak)}`, why: 'Transport und Aufbau gehören dazu, weil die Anlage erst dadurch betriebsbereit ist. Die Wartung ist laufender Aufwand und gehört nicht dazu.' },
      { do: `Abschreibung = ${eur(ak)} / ${n} = ${eur(dep)} pro Jahr`, why: 'Linear heißt: jedes Jahr der gleiche Betrag.' }, { do: `Buchwert = ${eur(ak)} − ${t} · ${eur(dep)} = ${eur(bv)}`, why: 'Das sind die fortgeführten Anschaffungskosten.' },
      { do: `Bilanzwert = ${eur(end)}`, why: lost ? 'Bei einer dauerhaften Wertminderung muss auch Anlagevermögen zusätzlich abgeschrieben werden.' : 'Bei Sachanlagen zählt nur eine dauerhafte Wertminderung. Diese ist vorübergehend, also bleibt der Buchwert.' }],
    trap: 'Den Wartungsvertrag zu den Anschaffungskosten gezählt oder Transport und Aufbau vergessen.', seenIn: [] };
}

/** BWL-T37: overhead rates and full cost per unit for two products */
export function surcharge(seed, prm) {
  const r = rng(seed), W = r.pick([['Kerzenmanufaktur Lohe', 'Stumpenkerzen', 'Duftkerzen'], ['Taschenwerk Falk', 'Rucksäcke', 'Reisetaschen'], ['Tonstudio Keramik', 'Schalen', 'Vasen'], ['Spielholz GmbH', 'Holzautos', 'Puppenhäuser'], ['Rahmen Voss GmbH', 'Bilderrahmen', 'Spiegel']]);
  const calc = (c) => { const MGK = ((c.m[0] + c.m[1]) * c.mg) / 100, FGK = ((c.f[0] + c.f[1]) * c.fg) / 100, H = [0, 1].map((i) => c.m[i] * (1 + c.mg / 100) + c.f[i] * (1 + c.fg / 100)), T = H[0] + H[1]; return { MGK, FGK, H, T, Vw: (T * c.vw) / 100, Vt: (T * c.vt) / 100 }; };
  let q = prm;
  while (!q) {
    const c = { n: [r.pick([500, 1000, 2000]), r.pick([400, 800, 1500, 2500])], m: [r.int(4, 40) * 1000, r.int(4, 40) * 1000], f: [r.int(4, 40) * 1000, r.int(4, 40) * 1000], mg: r.pick([5, 8, 10, 12, 15, 20]), fg: r.pick([20, 25, 40, 50, 60, 80, 100, 120]), vw: r.pick([5, 6, 8, 10, 12]), vt: r.pick([4, 5, 7, 9]), at: r.int(0, 1), pr: r.int(4, 30) * 100 }, k = calc(c);
    if ([k.MGK, k.FGK, k.Vw, k.Vt].every(Number.isInteger) && c.n[0] !== c.n[1]) q = c;
  }
  const { n, m, f, mg, fg, vw, vt, at, pr } = q, { MGK, FGK, H, T, Vw, Vt } = calc(q), X = [W[1], W[2]], SK = [0, 1].map((i) => H[i] * (1 + (vw + vt) / 100) + (i === at ? pr : 0)), u = SK.map((s, i) => s / n[i]), M = m[0] + m[1], F = f[0] + f[1];
  return { type: 'surcharge', seed, points: 8,
    prompt: `Die ${W[0]} stellt zwei Produkte her: ${X[0]} (${z(n[0])} Stück) und ${X[1]} (${z(n[1])} Stück). Dazu kommen diese Kosten für beide Produkte zusammen:\n- Gehälter im Materiallager: ${eur(MGK)}\n- Abschreibungen auf Fertigungsmaschinen: ${eur(FGK)}\n- Gehälter der Verwaltung: ${eur(Vw)}\n- Gehälter im Vertrieb: ${eur(Vt)}\nBerechnen Sie mit der Zuschlagskalkulation die vier Zuschlagssätze, die Herstellkosten und die Selbstkosten pro Stück.`,
    table: { head: ['Einzelkosten in €', ...X], rows: [['Material', ...m.map((v) => z(v))], ['Fertigungslöhne', ...f.map((v) => z(v))], ['Verkaufsprovision', ...[0, 1].map((i) => (i === at ? z(pr) : '0'))]] },
    fields: [num('mg', 'Materialgemeinkostenzuschlag in %', mg), num('fg', 'Fertigungsgemeinkostenzuschlag in %', fg), num('h1', `${X[0]}: Herstellkosten gesamt in €`, H[0], 2, 0.5), num('h2', `${X[1]}: Herstellkosten gesamt in €`, H[1], 2, 0.5), num('vw', 'Verwaltungsgemeinkostenzuschlag in %', vw), num('vt', 'Vertriebsgemeinkostenzuschlag in %', vt), num('s1', `${X[0]}: Selbstkosten pro Stück in €`, u[0]), num('s2', `${X[1]}: Selbstkosten pro Stück in €`, u[1])],
    steps: [{ do: `Materialzuschlag = ${eur(MGK)} / (${eur(m[0])} + ${eur(m[1])}) = ${eur(MGK)} / ${eur(M)} = ${mg} %`, why: 'Das Lager arbeitet für das Material. Deshalb verteilt man seine Kosten nach den Materialeinzelkosten.' }, { do: `Fertigungszuschlag = ${eur(FGK)} / ${eur(F)} = ${fg} %`, why: 'Maschinenkosten verteilt man nach den Fertigungslöhnen.' },
      ...[0, 1].map((i) => ({ do: `${X[i]}: ${eur(m[i])} + ${mg} % (${eur((m[i] * mg) / 100)}) + ${eur(f[i])} + ${fg} % (${eur((f[i] * fg) / 100)}) = ${eur(H[i])} Herstellkosten`, why: 'Material mit Zuschlag plus Fertigung mit Zuschlag.' })),
      { do: `Herstellkosten zusammen = ${eur(T)}\nVerwaltungszuschlag = ${eur(Vw)} / ${eur(T)} = ${vw} %\nVertriebszuschlag = ${eur(Vt)} / ${eur(T)} = ${vt} %`, why: 'Verwaltung und Vertrieb hängen weder am Material noch am Lohn allein. Bezugsgröße sind die gesamten Herstellkosten.' },
      ...[0, 1].map((i) => ({ do: `${X[i]}: ${eur(H[i])} · ${z(1 + (vw + vt) / 100)}${i === at ? ` + ${eur(pr)}` : ''} = ${eur(SK[i])}\npro Stück: ${eur(SK[i])} / ${z(n[i])} = ${eur(u[i])}`, why: i === at ? 'Die Provision gehört nur zu diesem Produkt. Sie ist Sondereinzelkosten des Vertriebs und kommt ohne Zuschlag dazu.' : 'Herstellkosten plus Verwaltungs- und Vertriebszuschlag, dann durch die Menge.' }))],
    trap: 'Verwaltung und Vertrieb auf die Materialkosten statt auf die Herstellkosten bezogen oder die Provision auf beide Produkte verteilt.', seenIn: [] };
}

export const GENERATORS = { staffPlan, netPay, assetCost, surcharge };

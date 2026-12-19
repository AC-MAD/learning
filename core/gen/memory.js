/** Rechnerarchitektur: virtual memory and cache tasks (paging as in 2020 and 2021-22, replacement and cache as in lecture 08). */
import { rng } from './rechner.js';
const dot = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const de = (v) => String(Math.round(v * 1000) / 1000).replace('.', ',');
const hex = (n, w) => n.toString(16).toUpperCase().padStart(w, '0');
const size = (bits) => { const [u, e] = bits >= 30 ? ['GiB', 30] : bits >= 20 ? ['MiB', 20] : ['KiB', 10]; return [2 ** (bits - e), u, e]; };

/** 2020 / 2021-22 task 6 a-f */
export function pagingSizes(seed, prm) {
  const r = rng(seed);
  const { v, p, o } = prm || (() => { const v = r.pick([24, 28, 32, 36]), p = v - r.pick([2, 4, 6, 8]); return { v, p, o: r.pick([10, 11, 12, 13, 14, 16].filter((x) => x <= p - 4 && v - x <= 22)) }; })();
  const [vs, vu, ve] = size(v), [ps, pu, pe] = size(p), [os] = size(o);
  return { type: 'pagingSizes', seed, points: 9,
    prompt: `Virtueller Speicher mit seitenbasierter Adressumsetzung: virtuelle Adressen ${v} Bit, Hauptspeicher-Adressen ${p} Bit, eine Speicherstelle umfasst 1 Byte, Seitengröße ${os} KiB. Geben Sie die Ergebnisse als ausgerechnete Zahlen an, nicht als Zweierpotenzen.`,
    fields: [{ id: 'a', label: `a) Größe virtueller Speicher in ${vu}`, kind: 'int', answer: vs }, { id: 'b', label: `b) Größe Hauptspeicher in ${pu}`, kind: 'int', answer: ps },
      { id: 'c', label: 'c) Speicherstellen pro Seite', kind: 'int', answer: 2 ** o }, { id: 'd', label: 'd) Seiten im virtuellen Speicher', kind: 'int', answer: 2 ** (v - o) },
      { id: 'e', label: 'e) Seitenrahmen im Hauptspeicher', kind: 'int', answer: 2 ** (p - o) }, { id: 'f', label: 'f) Einträge in der Umsetzungstabelle', kind: 'int', answer: 2 ** (v - o) }],
    steps: [{ do: `a) 2^${v} B = 2^${v - ve} · 2^${ve} B = ${vs} ${vu}`, why: 'Mit n Adressbits erreicht man 2ⁿ Speicherstellen zu je 1 Byte.' },
      { do: `b) 2^${p} B = 2^${p - pe} · 2^${pe} B = ${ps} ${pu}`, why: 'Gleiche Rechnung mit der Hauptspeicher-Adresse.' },
      { do: `c) ${os} KiB = 2^${o} B, also ${dot(2 ** o)} Speicherstellen`, why: `Die untersten ${o} Bit sind damit die Relativadresse.` },
      { do: `d) 2^${v} : 2^${o} = 2^${v - o} = ${dot(2 ** (v - o))}`, why: 'Virtueller Speicher geteilt durch Seitengröße.' },
      { do: `e) 2^${p} : 2^${o} = 2^${p - o} = ${dot(2 ** (p - o))}`, why: 'Ein Rahmen ist genauso groß wie eine Seite.' },
      { do: `f) ${dot(2 ** (v - o))}`, why: 'Die Tabelle hat einen Eintrag pro virtueller Seite.' }],
    trap: 'Die Tabelle hat so viele Einträge wie virtuelle Seiten, nicht wie Seitenrahmen.', seenIn: ['2020', '2021-22'] };
}

/** 2020 / 2021-22 task 6 g */
export function pagingTranslate(seed, prm) {
  const r = rng(seed);
  const t = prm || (() => {
    const o = r.pick([3, 4]), vd = r.pick([2, 3, 4]), fd = vd - 1, page = r.int(16 ** (vd - 1), 16 ** vd - 4), first = page - r.int(1, 3), used = new Set();
    const frames = [0, 1, 2, 3, 4].map(() => { let x; do x = r.int(1, 16 ** fd - 1); while (used.has(x)); used.add(x); return x; });
    return { o, vd, fd, page, first, frames, off: r.int(1, 16 ** o - 1) };
  })();
  const frame = t.frames[t.page - t.first], vP = hex(t.page, t.vd), vO = hex(t.off, t.o), fr = hex(frame, t.fd), kib = 16 ** t.o / 1024;
  return { type: 'pagingTranslate', seed, points: 4,
    prompt: `Seitenbasierte Adressumsetzung mit ${kib} KiB großen Seiten und 1 Byte pro Speicherstelle. Auf welche Hauptspeicher-Adresse wird die virtuelle Adresse ${vP}${vO}(16) abgebildet? Auszug aus der Umsetzungstabelle, alle Werte hexadezimal:`,
    table: { head: ['Virtuelle Seite', 'Seitenrahmen'], rows: t.frames.map((x, i) => [hex(t.first + i, t.vd), hex(x, t.fd)]) },
    fields: [{ id: 'p', label: 'Virtuelle Seitennummer (hex)', kind: 'hex', answer: vP }, { id: 'o', label: 'Relativadresse (hex)', kind: 'hex', answer: vO }, { id: 'x', label: 'Hauptspeicher-Adresse (hex)', kind: 'hex', answer: fr + vO }],
    steps: [{ do: `${kib} KiB = 2^${4 * t.o} B ⇒ die letzten ${t.o} Hexziffern sind die Relativadresse`, why: 'Eine Hexziffer steht für 4 Bit.' },
      { do: `${vP}${vO} = Seite ${vP} | Relativadresse ${vO}`, why: 'Vorne Seitennummer, hinten Position in der Seite.' },
      { do: `Tabelle: Seite ${vP} → Rahmen ${fr}`, why: 'Die Seitennummer ist der Index in der Tabelle.' },
      { do: `Adresse = ${fr}${vO}(16)`, why: 'Nur die Seitennummer wird ersetzt, die Relativadresse bleibt unverändert.' }],
    trap: 'Die Relativadresse wird unverändert übernommen, nicht addiert oder umgerechnet.', seenIn: ['2020', '2021-22'] };
}

/** Independent of the generator text: simulate FIFO or LRU. */
export function simulate(refs, n, lru) {
  let mem = []; let faults = 0; const out = [], log = []; // mem[0] is replaced next
  for (const p of refs) {
    const hit = mem.includes(p); let gone = null;
    if (hit) { if (lru) mem = [...mem.filter((x) => x !== p), p]; } else { faults++; if (mem.length === n) { gone = mem[0]; mem = mem.slice(1); out.push(gone); } mem = [...mem, p]; }
    log.push({ p, hit, gone, mem: [...mem] });
  }
  return { faults, out, log, mem };
}
/** Lecture 08: reference strings with 3 frames */
export function pageReplacement(seed, prm) {
  const r = rng(seed);
  const t = prm || (() => { const lru = r.int(0, 2) > 0, refs = [r.int(1, 7)]; while (refs.length < 10) { const x = r.int(0, 3) === 0 ? refs[Math.max(0, refs.length - 2)] : r.int(1, 7); if (x !== refs[refs.length - 1]) refs.push(x); } return { lru, refs, n: 3 }; })();
  const s = simulate(t.refs, t.n, t.lru), name = t.lru ? 'LRU' : 'FIFO';
  return { type: 'pageReplacement', seed, points: 6,
    prompt: `Ein Prozess hat ${t.n} anfangs leere Seitenrahmen und greift nacheinander auf diese Seiten zu: ${t.refs.join(', ')}. Wenden Sie die ${name}-Strategie an. Zählen Sie alle Seitenfehler, auch die beim ersten Füllen der leeren Rahmen.`,
    fields: [{ id: 'f', label: 'Anzahl Seitenfehler', kind: 'int', answer: s.faults }, { id: 'm', label: 'Seiten im Hauptspeicher am Ende (beliebige Reihenfolge)', kind: 'numSet', answer: [...s.mem].sort((a, b) => a - b) }],
    steps: s.log.map((l) => ({ do: `Zugriff ${l.p}: ${l.hit ? 'Treffer' : `Seitenfehler${l.gone === null ? '' : `, Seite ${l.gone} wird verdrängt`}`} ⇒ [${l.mem.join(', ')}]`,
      why: l.hit ? (t.lru ? `Seite ${l.p} gilt jetzt als zuletzt benutzt.` : 'Bei FIFO ändert ein Treffer die Reihenfolge nicht.') : l.gone === null ? 'Es ist noch ein Rahmen frei.' : t.lru ? `Auf Seite ${l.gone} wurde am längsten nicht zugegriffen.` : `Seite ${l.gone} ist am längsten geladen.` })),
    trap: t.lru ? 'Auch ein Treffer aktualisiert die Reihenfolge bei LRU.' : 'FIFO schaut nur auf den Ladezeitpunkt, nicht auf die letzte Nutzung.', seenIn: ['Vorlesung 08'] };
}

/** Lecture 08: T_eff = h*Tc + (1-h)*Tm */
export function cacheTime(seed, prm) {
  const r = rng(seed);
  const { h, c, m } = prm || { h: r.pick([80, 90, 92, 95, 96, 98, 99]), c: r.pick([1, 2, 4, 5]), m: r.pick([40, 50, 60, 80, 100]) };
  const t = (h * c + (100 - h) * m) / 100, f = m / t;
  return { type: 'cacheTime', seed, points: 4,
    prompt: `Ein Zugriff auf den Cache dauert ${c} ns, ein Zugriff auf den Hauptspeicher ${m} ns. Die Trefferrate beträgt ${h} %. Berechnen Sie die effektive Zugriffszeit nach der Formel aus der Vorlesung und wie viel mal schneller das im Mittel ist als ohne Cache.`,
    fields: [{ id: 't', label: 'Effektive Zugriffszeit in ns', kind: 'num', answer: Math.round(t * 1000) / 1000, tol: 0.006 }, { id: 'f', label: 'Faktor gegenüber reinem Hauptspeicher', kind: 'num', answer: Math.round(f * 100) / 100, tol: 0.051 }],
    steps: [{ do: 'T_eff = h · T_c + (1 − h) · T_m', why: 'Mittelwert aus Treffern und Fehlzugriffen, gewichtet mit ihrer Häufigkeit.' },
      { do: `T_eff = ${de(h / 100)} · ${c} + ${de(1 - h / 100)} · ${m} = ${de(t)} ns`, why: 'Trefferrate als Dezimalzahl einsetzen.' },
      { do: `${m} : ${de(t)} ≈ ${de(Math.round(f * 100) / 100)}`, why: 'Zeit ohne Cache geteilt durch Zeit mit Cache.' }],
    trap: 'Schon wenige Prozent Fehlzugriffe bestimmen den Mittelwert, weil der Hauptspeicher viel langsamer ist.', seenIn: ['Vorlesung 08'] };
}
export const GENERATORS = { pagingSizes, pagingTranslate, pageReplacement, cacheTime };

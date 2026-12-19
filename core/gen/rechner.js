/**
 * Task generators: Rechnerarchitektur und Betriebssysteme.
 * gen(seed) -> { type, seed, points, prompt, fields:[{id,label,kind,answer}], steps:[{do,why}], trap, seenIn }
 * Pure functions: no DOM, the same seed gives the same task. Solutions are computed per instance.
 */
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)), pick: (l) => l[Math.floor(next() * l.length)] };
}

const de = (x) => String(x).replace('.', ',');
export const group4 = (b) => b.replace(/(?=(?:.{4})+$)/g, ' ').trim();
const pad = (s, n) => s.padStart(n, '0');
const HEX = '0123456789ABCDEF';

/** Division by 2 with all remainders. */
function divSteps(n) {
  const lines = [];
  let bits = '';
  if (n === 0) return { bits: '0', lines: ['0 : 2 = 0 Rest 0'] };
  while (n > 0) {
    lines.push(`${n} : 2 = ${n >> 1} Rest ${n & 1}`);
    bits = (n & 1) + bits;
    n >>= 1;
  }
  return { bits, lines };
}

/** Repeated multiplication by 2 for a finite binary fraction. */
function mulSteps(f) {
  const lines = [];
  let bits = '';
  while (f > 0) {
    const d = f * 2;
    const b = d >= 1 ? 1 : 0;
    lines.push(`${de(f)} · 2 = ${de(d)} → ${b}`);
    bits += b;
    f = d - b;
  }
  return { bits, lines };
}

export function dec2bin(seed) {
  const r = rng(seed);
  const int = r.int(33, 250);
  const frac = r.pick([0, 0, 0.5, 0.25, 0.75, 0.125, 0.375, 0.625]);
  const a = divSteps(int);
  const b = mulSteps(frac);
  const answer = a.bits + (frac ? ',' + b.bits : '');
  const steps = [{ do: a.lines.join('\n'), why: 'Vorkommateil: immer durch 2 teilen und den Rest notieren, bis 0 übrig bleibt.' },
    { do: `Reste von unten nach oben: ${a.bits}`, why: 'Der letzte Rest ist die höchstwertige Stelle.' }];
  if (frac) {
    steps.push({ do: b.lines.join('\n'), why: 'Nachkommateil: mit 2 multiplizieren, die Vorkommastelle notieren und mit dem Rest weiterrechnen.' },
      { do: `Ziffern von oben nach unten: ${b.bits}`, why: 'Hier ist die erste Ziffer die höchstwertige, also umgekehrt zum Vorkommateil.' });
  }
  return { type: 'dec2bin', seed, points: 3, prompt: `Stellen Sie die Dezimalzahl ${de(int + frac)} im Binärsystem dar!`,
    fields: [{ id: 'x', label: 'Binärzahl', kind: 'bits', answer }], steps,
    trap: 'Reste in der falschen Richtung gelesen: beim Vorkommateil von unten nach oben.', seenIn: [2024, 2025] };
}

export function bin2hex(seed) {
  const r = rng(seed);
  const n = r.pick([2, 4, 4]);
  const digits = Array.from({ length: n }, (_, i) => r.int(i ? 0 : 1, 15));
  const answer = digits.map((d) => HEX[d]).join('');
  return { type: 'bin2hex', seed, points: 3,
    prompt: `Stellen Sie die Binärzahl ${digits.map((d) => pad(d.toString(2), 4)).join(' ')} im Hexadezimalsystem dar!`,
    fields: [{ id: 'x', label: 'Hexadezimalzahl', kind: 'hex', answer }],
    steps: [{ do: digits.map((d) => `${pad(d.toString(2), 4)} = ${d} = ${HEX[d]}`).join('\n'), why: 'Je 4 Bit (von rechts gruppiert) ergeben genau eine Hexziffer, weil 2⁴ = 16.' },
      { do: `Ergebnis: ${answer}`, why: 'Reihenfolge der Gruppen beibehalten.' }],
    trap: 'A=10, B=11, C=12, D=13, E=14, F=15.', seenIn: [2024, 2025] };
}

export function hex2bin(seed) {
  const r = rng(seed);
  const n = r.int(3, 4);
  const hex = Array.from({ length: n }, (_, i) => HEX[r.int(i ? 0 : 1, 15)]).join('');
  const groups = [...hex].map((c) => pad(parseInt(c, 16).toString(2), 4));
  return { type: 'hex2bin', seed, points: 3, prompt: `Stellen Sie die Hexadezimalzahl ${hex} im Binärsystem dar!`,
    fields: [{ id: 'x', label: 'Binärzahl', kind: 'bits', answer: groups.join('') }],
    steps: [{ do: [...hex].map((c, i) => `${c} = ${parseInt(c, 16)} = ${groups[i]}`).join('\n'), why: 'Jede Hexziffer wird zu genau 4 Bit.' },
      { do: `Ergebnis: ${groups.join(' ')}`, why: 'Führende Nullen der ersten Gruppe dürfen wegfallen, innerhalb der Zahl nie.' }],
    trap: 'Innere Nullen vergessen: 4 ist 0100, nicht 100.', seenIn: [2024, 2025] };
}

export function hex2dec(seed) {
  const r = rng(seed);
  const n = r.int(2, 3);
  const hex = Array.from({ length: n }, (_, i) => HEX[r.int(i ? 0 : 1, 15)]).join('');
  const parts = [...hex].map((c, i) => ({ c, v: parseInt(c, 16), e: n - 1 - i }));
  const sum = parts.reduce((s, p) => s + p.v * 16 ** p.e, 0);
  return { type: 'hex2dec', seed, points: 3, prompt: `Stellen Sie die Hexadezimalzahl ${hex} im Dezimalsystem dar!`,
    fields: [{ id: 'x', label: 'Dezimalzahl', kind: 'int', answer: String(sum) }],
    steps: [{ do: parts.map((p) => `${p.c}: ${p.v} · 16^${p.e} = ${p.v} · ${16 ** p.e} = ${p.v * 16 ** p.e}`).join('\n'), why: 'Stellenwerte von rechts: 16⁰ = 1, 16¹ = 16, 16² = 256.' },
      { do: `${parts.map((p) => p.v * 16 ** p.e).join(' + ')} = ${sum}`, why: 'Alle Stellenwerte addieren.' }],
    trap: 'Die rechte Ziffer hat den Stellenwert 1, nicht 16.', seenIn: [2024, 2025] };
}

export function twosRange(seed) {
  const r = rng(seed);
  const n = r.int(5, 12);
  const max = 2 ** (n - 1) - 1;
  return { type: 'twosRange', seed, points: 4,
    prompt: `Was ist die größte und was die kleinste Zahl, die bei Zweierkomplement-Darstellung mit ${n} Bit Länge darstellbar ist? Wie lauten die entsprechenden Bitfolgen?`,
    fields: [{ id: 'max', label: 'Größte Zahl', kind: 'int', answer: String(max) }, { id: 'maxb', label: 'Bitfolge', kind: 'bitsExact', answer: '0' + '1'.repeat(n - 1) },
      { id: 'min', label: 'Kleinste Zahl', kind: 'int', answer: String(-max - 1) }, { id: 'minb', label: 'Bitfolge', kind: 'bitsExact', answer: '1' + '0'.repeat(n - 1) }],
    steps: [{ do: `Größte: 2^${n - 1} − 1 = ${max} → 0${'1'.repeat(n - 1)}`, why: 'Das erste Bit muss 0 sein (positiv), alle anderen Bits sind 1.' },
      { do: `Kleinste: −2^${n - 1} = ${-max - 1} → 1${'0'.repeat(n - 1)}`, why: `Das erste Bit hat den Stellenwert −2^${n - 1}, alle anderen addieren nur etwas dazu.` }],
    trap: 'Die kleinste Zahl ist betragsmäßig um 1 größer, weil die 0 zu den „positiven“ Bitfolgen zählt.', seenIn: [2024, 2025] };
}

export function twosEncode(seed) {
  const r = rng(seed);
  const n = r.pick([6, 7, 8]);
  const v = r.int(2, 2 ** (n - 1) - 1);
  const pos = pad(v.toString(2), n);
  const inv = [...pos].map((b) => (b === '0' ? '1' : '0')).join('');
  const answer = pad((2 ** n - v).toString(2), n);
  return { type: 'twosEncode', seed, points: 3, prompt: `Stellen Sie die Dezimalzahl −${v} im Zweierkomplement mit ${n} Bit dar!`,
    fields: [{ id: 'x', label: 'Bitfolge', kind: 'bitsExact', answer }],
    steps: [{ do: `+${v} = ${pos}`, why: `Erst den Betrag mit genau ${n} Bit schreiben.` }, { do: `invertieren: ${inv}`, why: 'Jedes Bit umdrehen (Einerkomplement).' },
      { do: `+ 1: ${answer}`, why: 'Eins addieren ergibt das Zweierkomplement.' },
      { do: `Probe: −${2 ** (n - 1)} + ${parseInt(answer.slice(1), 2)} = −${v}`, why: `Das erste Bit zählt −2^${n - 1}.` }],
    trap: 'Vor dem Invertieren auf die volle Bitlänge auffüllen.', seenIn: [] };
}

export function ieee754(seed) {
  const r = rng(seed);
  const neg = r.int(0, 1) === 1;
  const abs = r.pick([() => r.pick([0.125, 0.25, 0.5, 0.375, 0.75, 0.625, 0.0625, 0.1875]),
    () => r.int(1, 60) + r.pick([0, 0.5, 0.25, 0.75, 0.125, 0.625])])();
  const ip = Math.floor(abs);
  const bin = (ip ? divSteps(ip).bits : '0') + (abs > ip ? ',' + mulSteps(abs - ip).bits : '');
  const e = Math.floor(Math.log2(abs));
  const C = e + 127;
  const mant = mulSteps(abs / 2 ** e - 1).bits;
  const M = mant.padEnd(23, '0');
  const Cb = pad(C.toString(2), 8);
  const shift = e === 0 ? 'nicht verschoben' : `um ${Math.abs(e)} Stelle${Math.abs(e) > 1 ? 'n' : ''} nach ${e > 0 ? 'links' : 'rechts'} verschoben`;
  return { type: 'ieee754', seed, points: 6,
    prompt: `Die Dezimalzahl ${neg ? '−' : ''}${de(abs)} soll als IEEE-754-Gleitkommazahl mit einfacher Genauigkeit gespeichert werden. Wie lautet die entsprechende Bitfolge?`,
    fields: [{ id: 'vz', label: 'VZ (1 Bit)', kind: 'bitsExact', answer: neg ? '1' : '0' }, { id: 'c', label: 'Charakteristik C (8 Bit)', kind: 'bitsExact', answer: Cb },
      { id: 'm', label: 'Mantisse M (23 Bit)', kind: 'bitsExact', answer: M }],
    steps: [{ do: `Vorzeichen: VZ = ${neg ? 1 : 0}`, why: 'Negativ = 1, positiv = 0. Danach nur noch mit dem Betrag rechnen.' },
      { do: `${de(abs)} = ${bin} (binär)`, why: 'Vorkommateil durch 2 teilen, Nachkommateil mal 2.' },
      { do: `Normalisieren: 1,${mant || '0'} · 2^${e}`, why: `Genau eine 1 vor dem Komma; das Komma wird ${shift}.` },
      { do: `C = ${e} + 127 = ${C} = ${Cb}`, why: 'Aus 2^(C−127) folgt C = Exponent + 127.' },
      { do: `M = ${M}`, why: 'Nur die Stellen nach dem Komma, rechts mit Nullen auf 23 Bit auffüllen. Die führende 1 wird nicht gespeichert.' }],
    trap: 'Die 1 vor dem Komma gehört nicht in die Mantisse.', seenIn: [2024, 2025] };
}

const WORDS = ['Dach', 'Zopf', 'Haus', 'Baum', 'Wald', 'Text', 'Byte', 'Java', 'Code', 'Brot', 'Hund', 'Igel', 'Maus', 'Wort', 'Rest'];
const UML = ['hält', 'Käse', 'Tür', 'Öl', 'grün', 'Bär', 'Füße', 'Löwe', 'süß', 'Mühe', 'Äpfel', 'Größe'];

function charLines(word, w) {
  return [...word].map((c) => {
    const v = c.charCodeAt(0);
    return `${c} → ${v} = 0x${v.toString(16).toUpperCase()} → ${w === 8 ? group4(pad(v.toString(2), 8)) : pad(v.toString(2), 7)}`;
  }).join('\n');
}

export function asciiDecode(seed) {
  const r = rng(seed);
  const word = r.pick(WORDS);
  const w = r.pick([7, 8]);
  const raw = [...word].map((c) => pad(c.charCodeAt(0).toString(2), w)).join('');
  return { type: 'asciiDecode', seed, points: 4, prompt: `Welche Zeichenkette kodiert die Bitfolge ${raw.match(/.{4}/g).join(' ')} gemäß ASCII-Standard?`,
    fields: [{ id: 'x', label: 'Zeichenkette', kind: 'textExact', answer: word }],
    steps: [{ do: `${raw.length} Bit : 4 Zeichen = ${w} Bit je Zeichen`, why: w === 7 ? 'ASCII ist ein 7-Bit-Code. Die Vierergruppen im Aufgabentext sind hier nur Lesehilfe und passen nicht zu den Zeichen.' : 'Hier steht jedes Zeichen in einem Byte mit führender 0.' },
      { do: charLines(word, w), why: 'A = 65 (0x41), a = 97 (0x61): vom Anfang des Alphabets weiterzählen.' }],
    trap: 'Zuerst die Gesamtlänge prüfen: durch 7 oder durch 8 teilbar?', seenIn: [2024, 2025] };
}

export function isoEncode(seed) {
  const r = rng(seed);
  const word = r.pick(UML);
  const bits = [...word].map((c) => pad(c.charCodeAt(0).toString(2), 8)).join('');
  return { type: 'isoEncode', seed, points: 4,
    prompt: `Wie lautet die Bitfolge, wenn die Zeichenkette „${word}“ (ohne Anführungszeichen) gemäß Standard ISO-8859-1 kodiert wird?`,
    fields: [{ id: 'x', label: 'Bitfolge', kind: 'bitsExact', answer: bits }],
    steps: [{ do: charLines(word, 8), why: 'ISO-8859-1 nutzt genau 8 Bit je Zeichen; Codes 0–127 sind gleich wie in ASCII, Umlaute liegen darüber.' },
      { do: group4(bits), why: 'Alle Bytes hintereinander schreiben.' }],
    trap: 'ä und Ä haben verschiedene Codes (0xE4 und 0xC4); kein UTF-8 verwenden.', seenIn: [2024, 2025] };
}

export function addressLength(seed) {
  const r = rng(seed);
  const [unit, ue] = r.pick([['KiB', 10], ['MiB', 20], ['GiB', 30]]);
  const k = r.int(1, 9);
  const cell = r.pick([0, 0, 0, 1, 2, 3]);
  const bits = ue + k - cell;
  return { type: 'addressLength', seed, points: 4,
    prompt: `Ein Rechner hat einen Arbeitsspeicher mit ${2 ** k} ${unit} Speichergröße. Eine Speicherstelle umfasst ${2 ** cell} B. Welche Länge haben die Adressen? Begründen Sie Ihre Antwort!`,
    fields: [{ id: 'x', label: 'Adresslänge in Bit', kind: 'int', answer: String(bits) }],
    steps: [{ do: `${2 ** k} ${unit} = 2^${k} · 2^${ue} B = 2^${ue + k} B`, why: 'Ki = 2¹⁰, Mi = 2²⁰, Gi = 2³⁰.' },
      { do: `Anzahl Speicherstellen: 2^${ue + k} B : 2^${cell} B = 2^${bits}`, why: 'Adressiert werden Speicherstellen, nicht Bytes.' },
      { do: `Adresslänge = ${bits} Bit`, why: `Mit n Bit lassen sich 2ⁿ Stellen unterscheiden, also n = ${bits}.` }],
    trap: 'Bei Speicherstellen größer als 1 B erst durch die Größe der Stelle teilen.', seenIn: [2024, 2025] };
}

export const GENERATORS = { dec2bin, bin2hex, hex2bin, hex2dec, twosRange, twosEncode, ieee754, asciiDecode, isoEncode, addressLength };

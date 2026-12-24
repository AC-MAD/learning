/**
 * Printed material of the real exam (code tables, IEEE overview, page table) and the drawing of a business.
 * Figure kinds for figs.js; everything uses the theme colours.
 */
import { h, sv } from './ui.js';

const HEX = '0123456789ABCDEF';
const CTRL = 'NUL SOH STX ETX EOT ENQ ACK BEL BS HT LF VT FF CR SO SI DLE DC1 DC2 DC3 DC4 NAK SYN ETB CAN EM SUB ESC FS GS RS US'.split(' ');
const glyph = (c, iso) => (c < 32 || c === 127 || (c > 127 && c < 160) ? (iso ? '' : c === 127 ? 'DEL' : CTRL[c]) : c === 32 ? 'SP' : c === 160 ? 'NBSP' : c === 173 ? 'SHY' : String.fromCharCode(c));
const table = (cls, head, rows) => h('div', { class: 'tbl-scroll' }, h('table', { class: 'code-t ' + cls }, h('tr', {}, head.map((c) => h('th', {}, c))), rows.map((r) => h('tr', {}, r.map((c, i) => h(i ? 'td' : 'th', { class: String(c).length > 1 && i ? 'ctl' : null }, c))))));
const codes = (rows, iso) => table('codes', ['', ...[...HEX].map((x) => '…' + x)], rows.map((r) => [HEX[r] + '…', ...[...HEX].map((_, c) => glyph(r * 16 + c, iso))]));

/* ---------- drawing: how a business is built ---------- */
const T = (x, y, s, c = 'sm', a = 'middle') => sv('text', { x, y, class: c, 'text-anchor': a }, s);
const box = (x, y, w, hh, a, b, t) => [sv('rect', { x, y, width: w, height: hh, rx: 10, class: 'nd', style: t ? `stroke:var(--${t})` : null }), ...[].concat(a).map((s, i, l) => T(x + w / 2, y + hh / 2 + 5 + (i - (l.length - 1 + (b ? [].concat(b).length : 0)) / 2) * 17, s, 'lb')), ...[].concat(b || []).map((s, i, l) => T(x + w / 2, y + hh / 2 + 5 + ([].concat(a).length + i - (l.length - 1 + [].concat(a).length) / 2) * 17, s))];
function betrieb() {
  const go = (a, b, c, d, money) => sv('line', { x1: a, y1: b, x2: c, y2: d, class: 'ln' + (money ? ' money' : ''), 'marker-end': 'url(#btr)' });
  const el = sv('svg', { viewBox: '0 0 540 452', class: 'dia', role: 'img', style: 'max-width:680px;min-width:440px', 'aria-label': 'Aufbau des Betriebs: links Beschaffungsmarkt, in der Mitte der Betrieb mit Beschaffung, Produktion und Absatz sowie Finanzierung und Investition, rechts Absatzmarkt, unten Kapitalmarkt und Staat. Güter laufen nach rechts, Geld läuft nach links.' },
    sv('defs', {}, sv('marker', { id: 'btr', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, sv('path', { d: 'M0 0 L10 5 L0 10 z', class: 'ah' }))),
    go(92, 16, 134, 16), T(142, 21, 'Güter und Leistungen', 'sm', 'start'), go(330, 16, 372, 16, 1), T(380, 21, 'Geld', 'sm', 'start'),
    sv('rect', { x: 149, y: 40, width: 242, height: 268, rx: 16, class: 'nd', style: 'stroke:var(--st);stroke-width:2.5' }), T(270, 64, 'Betrieb', 'lb'),
    T(270, 92, 'leistungswirtschaftlicher Bereich'), box(155, 104, 72, 54, ['Beschaf-', 'fung'], null, 'bl'), box(237, 104, 68, 54, ['Produk-', 'tion'], null, 'bl'), box(315, 104, 70, 54, 'Absatz', null, 'bl'), go(227, 131, 236, 131), go(305, 131, 314, 131),
    T(270, 204, 'finanzwirtschaftlicher Bereich'), box(155, 218, 104, 52, 'Finanzierung', null, 'or'), box(289, 218, 96, 52, 'Investition', null, 'or'), go(259, 244, 287, 244, 1),
    box(2, 84, 100, 118, ['Beschaf-', 'fungsmarkt'], ['Lieferanten,', 'Mitarbeiter']), box(438, 84, 100, 118, ['Absatz-', 'markt'], 'Kunden'),
    go(103, 116, 147, 116), T(125, 108, 'Güter'), go(148, 172, 104, 172, 1), T(126, 191, 'Geld'), go(392, 116, 436, 116), T(414, 108, 'Güter'), go(437, 172, 393, 172, 1), T(415, 191, 'Geld'),
    box(84, 388, 178, 58, 'Kapitalmarkt', 'Banken, Eigentümer'), box(278, 388, 178, 58, 'Staat', null),
    go(170, 387, 170, 310, 1), T(163, 352, 'Kapital', 'sm', 'end'), go(194, 309, 194, 386, 1), T(201, 340, 'Zinsen,', 'sm', 'start'), T(201, 357, 'Tilgung', 'sm', 'start'),
    go(346, 387, 346, 310, 1), T(339, 340, 'Zuschüsse', 'sm', 'end'), go(370, 309, 370, 386, 1), T(377, 352, 'Steuern', 'sm', 'start'));
  return h('div', { class: 'tbl-scroll' }, el);
}

export const SHEETS = {
  ascii: () => codes([0, 1, 2, 3, 4, 5, 6, 7]),
  iso: () => codes([2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15], true),
  ieee: () => h('div', {}, h('div', { class: 'f-bits' }, [['1 Bit', 'Vorzeichen VZ', 'rd'], ['8 Bit', 'Charakteristik C', 'bl'], ['23 Bit', 'Mantisse M', 'or']].map(([b, l, c]) => h('div', { style: `--t:var(--${c})` }, h('code', {}, b), h('span', {}, l)))),
    table('', ['C', 'M', 'Wert'], [['00000000', 'beliebig', '(−1)^VZ · 0,M · 2^(−126)'], ['0 < C < 255', 'beliebig', '(−1)^VZ · 1,M · 2^(C − 127)'], ['11111111', 'nur Nullen', '(−1)^VZ · ∞'], ['11111111', 'nicht nur Nullen', 'keine Zahl']])),
  pages: (f) => table('', ['Seitennummer', 'Seitenrahmen'], f.rows),
  betrieb,
};
/** Which printed sheet lies next to the tasks of a topic (Rechnerarchitektur). */
export const SHEET = { ieee754: ['ieee', 'IEEE-754-Übersicht'], 'ieee-back': ['ieee', 'IEEE-754-Übersicht'], 'ascii-decode': ['ascii', 'ASCII-Tabelle'], 'iso8859-encode': ['iso', 'ISO-8859-1-Tabelle'] };

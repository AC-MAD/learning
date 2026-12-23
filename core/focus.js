/**
 * Focus mode: slim top bar with close, title and progress, a side sheet for reading up, and keys.
 * The shell hides the navigation as long as a page contains .fx-top.
 */
import { h } from './ui.js';
import { icon } from './icons.js';

/**
 * Top bar. close: hash or function; sure: text shown when closing needs a second tap; extra: nodes on the right;
 * row: second line (steps or task list). The returned element has set(i, n): screen i of n is open.
 */
export function focusTop({ close = '#home', closeLabel = 'Schließen', sure, title, sub, extra, row, bar = !row, cls = '' }) {
  const count = h('span', { class: 'fx-n' }), track = h('div', { class: 'pl-bar', 'aria-hidden': 'true' }), name = h('h1', {}, title); let t = 0;
  const leave = () => { if (typeof close === 'function') close(); else location.hash = close; }, plain = typeof close === 'string' && !sure;
  const tap = () => {
    if (!sure || Date.now() - t < 4000) return leave();
    t = Date.now(); name.textContent = sure; el.classList.add('asks'); setTimeout(() => { name.textContent = title; el.classList.remove('asks'); }, 4000);
  };
  const x = h(plain ? 'a' : 'button', { class: 'icon-btn fx-x', 'aria-label': closeLabel, title: closeLabel, ...(plain ? { href: close } : { type: 'button', onclick: tap }) }, icon('cross'));
  const el = h('header', { class: 'fx-top ' + cls }, h('div', { class: 'fx-in' }, x, h('div', { class: 'fx-t', 'aria-live': sure ? 'polite' : null }, name, sub ? h('p', {}, sub) : null), h('div', { class: 'fx-e' }, count, extra), row || null, bar ? track : null));
  el.set = (i, n) => {
    count.replaceChildren(h('span', { 'aria-hidden': 'true' }, `${i} / ${n}`), h('span', { class: 'vh' }, `${i} von ${n}`));
    if (bar) track.replaceChildren(...Array.from({ length: n }, (_, k) => h('i', { class: k < i - 1 ? 'on' : k === i - 1 ? 'now' : '' })));
    row?.querySelector('.on')?.style.setProperty('--p', `${Math.round((i / n) * 100)}%`);
  };
  return el;
}

/** Panel for reading up: from below on the phone, from the right on wide screens. */
export function openSheet(title, ...kids) {
  const d = h('dialog', { class: 'sheet', 'aria-label': title }), shut = () => (d.close ? d.close() : d.remove());
  d.append(h('div', { class: 'sheet-h' }, h('h2', {}, title), h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Schließen', onclick: shut }, icon('cross'))), h('div', { class: 'sheet-b' }, kids));
  d.addEventListener('click', (e) => { if (e.target === d) shut(); });
  d.addEventListener('close', () => { removeEventListener('hashchange', shut); d.remove(); });
  addEventListener('hashchange', shut); document.body.append(d);
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  return d;
}

/** Keys for one screen: 1 to 9 or a to i choose an option, Enter goes on. Stops when the screen is gone. */
export function keys(root, { options, next }) {
  const on = (e) => {
    if (!root.isConnected) return removeEventListener('keydown', on);
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || document.querySelector('dialog[open]') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : /^[a-i]$/i.test(e.key) ? e.key.toLowerCase().charCodeAt(0) - 97 : -1, list = options?.() || [];
    if (k >= 0 && list[k] && !list[k].disabled) { e.preventDefault(); list[k].click(); } else if (e.key === 'Enter' && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)) { const b = next?.(); if (b) { e.preventDefault(); b.click(); } }
  };
  addEventListener('keydown', on);
}

/** Smooth scrolling, unless the device asks for less motion. */
export const glide = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
/** Bottom bar with the main button, always in reach. */
export const foot = (...kids) => h('div', { class: 'row pl-foot' }, kids);
/** Button with an icon; a leading ">" puts the icon behind the label. */
export function ibtn(name, label, fn, cls = '') {
  const after = name[0] === '>', i = icon(after ? name.slice(1) : name, 20, 2.2);
  return h('button', { class: 'btn ' + cls, type: 'button', onclick: fn }, after ? [label, i] : [i, label]);
}

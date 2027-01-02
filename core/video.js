/**
 * Explaining videos from YouTube, played inside the page: no feed, no Shorts, nothing starts by itself afterwards.
 * Nothing is loaded from YouTube before the tap. Data: learn.videos = { topic: [{ id, title, by, sec, why, note?, from?, to? }] }, sec 0: length not known
 */
import { h } from './ui.js';
import { icon } from './icons.js';
import { markStep } from './journey.js';

const HOST = 'https://www.youtube-nocookie.com', SEEN = '_videos'; // names with _ are no topics for plan and cards
export const seen = (store, v) => Boolean(store.state.settings.steps?.[SEEN]?.[v.id]);
const length = (v) => (v.to || v.sec ? (v.to || v.sec) - (v.from || 0) : 0);
/** Only if every length is known, otherwise the sum would be a guess. */
const together = (list) => (list.length && list.every(length) ? `etwa ${Math.max(1, Math.round(list.reduce((s, v) => s + length(v), 0) / 60))} Minuten` : '');
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const once = (list) => [...new Map(list.map((v) => [v.id, v])).values()];
export const watchUrl = (v) => `https://www.youtube.com/watch?v=${v.id}${v.from ? `&t=${v.from}s` : ''}`;
const playUrl = (v) => `${HOST}/embed/${v.id}?` + new URLSearchParams({ autoplay: 1, hl: document.body.dataset.subject === 'marketing' ? 'en' : 'de', playsinline: 1, rel: 0, enablejsapi: 1, origin: location.origin, ...(v.from ? { start: v.from } : {}), ...(v.to ? { end: v.to } : {}) });

let stop = null; // only one video at a time
/** One video: a button that turns into the player. onSeen: after the end or the tick. */
export function videoCard(v, store, onSeen) {
  const box = h('div', { class: 'vid' }), note = () => (v.note ? h('p', { class: 'vid-n' }, icon('info', 19), h('span', {}, v.note)) : '');
  let frame = null;
  const idle = () => {
    const ok = seen(store, v); frame = null; box.className = 'vid' + (ok ? ' seen' : '');
    box.replaceChildren(h('button', { class: 'vid-go', type: 'button', 'aria-label': `Video ansehen: ${v.title}${length(v) ? `, ${clock(length(v))} Minuten` : ''}${ok ? ', schon gesehen' : ''}`, onclick: run },
      h('span', { class: 'mark' }, icon(ok ? 'check' : 'play', 24, 2.8)), h('span', { class: 'vid-t' }, h('b', {}, v.title), h('span', {}, v.why), h('small', {}, [length(v) ? clock(length(v)) + ' min' : '', v.by, ok ? 'gesehen' : ''].filter(Boolean).join(' · ')))), note());
  };
  const close = () => { removeEventListener('message', hear); if (stop === close) stop = null; idle(); };
  const done = () => { markStep(store, SEEN, v.id); close(); onSeen?.(); };
  /** The player tells when the video is over. Closing it then keeps the suggestions of YouTube away. */
  function hear(e) {
    if (!frame?.isConnected) return void removeEventListener('message', hear);
    if (e.origin !== HOST || e.source !== frame.contentWindow) return;
    try { const m = JSON.parse(e.data), s = m.event === 'onStateChange' ? m.info : m.info?.playerState; if (s === 0) done(); } catch { /* not for us */ }
  }
  function run() {
    stop?.(); stop = close; addEventListener('message', hear);
    frame = h('iframe', { src: playUrl(v), title: v.title, allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin' });
    const f = frame; f.addEventListener('load', () => { for (const m of [{ event: 'listening' }, { event: 'command', func: 'addEventListener', args: ['onStateChange'] }]) f.contentWindow?.postMessage(JSON.stringify({ ...m, id: 1, channel: 'widget' }), HOST); });
    box.className = 'vid on';
    box.replaceChildren(h('div', { class: 'vid-f' }, frame), h('b', {}, v.title), note(),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', type: 'button', onclick: done }, icon('check', 20, 2.8), 'Gesehen'), h('button', { class: 'btn sm ghost', type: 'button', onclick: close }, 'Schließen'), h('a', { class: 'vid-yt', href: watchUrl(v), target: '_blank', rel: 'noopener' }, 'Läuft nicht? In YouTube öffnen')));
    box.scrollIntoView({ block: 'nearest' });
  }
  idle(); return box;
}
/** For a topic page. */
export const videosOf = (list, store) => (list?.length ? h('div', { class: 'vids' }, list.map((v) => videoCard(v, store))) : null);

/** All videos of a subject. groups: [[name, why, topics]] */
export function videosPage({ groups, videos, store, open }) {
  const all = once(groups.flatMap(([, , ts]) => ts.flatMap((t) => videos[t.id] || []))), sum = h('p', { class: 'lead', 'aria-live': 'polite' });
  const draw = () => { const left = all.filter((v) => !seen(store, v)); sum.textContent = left.length ? `Noch ${left.length} ${left.length === 1 ? 'Video' : 'Videos'}${together(left) ? ', zusammen ' + together(left) : ''}.` : 'Alle Videos gesehen.'; }; draw();
  const topic = (t) => h('div', { class: 'vid-topic' }, h('h3', {}, h('button', { type: 'button', onclick: () => open(t.id) }, t.title, icon('next', 18, 2.2))), h('div', { class: 'vids' }, videos[t.id].map((v) => videoCard(v, store, draw))));
  return [sum, h('p', { class: 'hint' }, 'Erst das Video, dann das Thema aus dem Kopf erklären. Sagt ein Video etwas anderes als die Seite, gilt die Seite. Die Videos kommen von YouTube und brauchen Internet.'),
    ...groups.filter(([, , ts]) => ts.length).map(([name, why, ts]) => {
      const has = ts.filter((t) => videos[t.id]?.length), none = ts.filter((t) => !videos[t.id]?.length), m = together(once(has.flatMap((t) => videos[t.id])));
      return h('section', { class: 'card vid-g' }, h('h2', {}, name), h('p', { class: 'hint' }, `${why}${m ? ` Zusammen ${m}.` : ''}`), has.map(topic),
        none.length ? h('p', { class: 'hint' }, `Ohne gutes Video: ${none.map((t) => t.title).join('; ')}. Hier hilft die Erklärung auf der Seite.`) : null);
    })];
}

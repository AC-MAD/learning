/**
 * Blueprint-driven mock exam simulator:
 * countdown timer, navigation bar, hand-in confirmation, per-subtask marking,
 * result breakdown, and automatic training plan recommendation.
 */
import { h } from './ui.js';
import { round1 } from './grade.js';

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

/**
 * Run a timed exam simulator inside `container`.
 * @param {HTMLElement} container
 * @param {{
 *   label: string,
 *   minutes: number,
 *   totalPts: number,
 *   tasks: Array<{ title: string, typeId: string, pts: number, widget: { el, grade(), solution() } }>,
 *   onFinish: (result) => void,
 *   onCancel: () => void,
 *   onTrainType?: (typeId: string) => void,
 * }} cfg
 * @returns {{ stop: () => void }}
 */
export function runMockExam(container, cfg) {
  const totalSec = cfg.minutes * 60;
  let left = totalSec;
  let finished = false;
  let confirmHandIn = false;
  const flagged = cfg.tasks.map(() => false);

  const timerEl = h('span', { class: 'timer', 'aria-live': 'off' }, formatTime(left));
  const navBtns = cfg.tasks.map((t, i) => h('button', {
    class: 'btn sm mock-nav-btn',
    type: 'button',
    onclick: () => {
      const target = document.getElementById(`mock-task-${i}`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
  }, `A${i + 1}`));

  const handInBtn = h('button', { class: 'btn primary', type: 'button' }, 'Abgeben & auswerten');
  const cancelBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => { stop(); cfg.onCancel(); } }, 'Abbrechen');

  const taskCards = cfg.tasks.map((t, i) => {
    const flagBtn = h('button', {
      class: 'btn sm ghost',
      type: 'button',
      onclick: () => {
        flagged[i] = !flagged[i];
        flagBtn.textContent = flagged[i] ? '⚑ Markiert' : '⚐ Markieren';
        flagBtn.classList.toggle('sel', flagged[i]);
        navBtns[i].classList.toggle('is-flagged', flagged[i]);
      },
    }, '⚐ Markieren');

    return h('section', { class: 'card mock-card', id: `mock-task-${i}` },
      h('div', { class: 'mock-card-head' },
        h('h2', { style: 'margin:0' }, `${t.title} `, h('span', { class: 'hint' }, `(${t.pts} P.)`)),
        flagBtn
      ),
      t.widget.el
    );
  });

  const bar = h('div', { class: 'mock-bar' },
    h('div', { class: 'mock-bar-left' },
      h('b', {}, cfg.label),
      timerEl
    ),
    h('div', { class: 'mock-nav' }, ...navBtns)
  );

  let interval = null;
  function stop() {
    if (interval) { clearInterval(interval); interval = null; }
  }

  function finish() {
    if (finished) return;
    finished = true;
    stop();

    const results = cfg.tasks.map(t => {
      const r = t.widget.grade();
      return { title: t.title, typeId: t.typeId, max: t.pts, ...r, widget: t.widget };
    });
    const got = round1(results.reduce((s, r) => s + r.got, 0));
    const max = cfg.totalPts || round1(results.reduce((s, r) => s + r.max, 0));
    const pct = max > 0 ? Math.round((got / max) * 100) : 0;
    const usedSec = totalSec - Math.max(0, left);

    const byType = {};
    for (const r of results) {
      byType[r.typeId] = byType[r.typeId] || { got: 0, max: 0 };
      byType[r.typeId].got = round1(byType[r.typeId].got + r.got);
      byType[r.typeId].max = round1(byType[r.typeId].max + r.max);
    }

    const summary = { label: cfg.label, got, max, pct, durationSec: usedSec, byType, results };
    if (cfg.onFinish) cfg.onFinish(summary);

    const weak = results
      .filter(r => r.got < r.max * 0.8)
      .sort((a, b) => (b.max - b.got) - (a.max - a.got));

    container.replaceChildren(
      h('h1', {}, 'Klausur-Auswertung'),
      h('div', { class: 'card ' + (got >= max * 0.5 ? 'pass' : 'fail') },
        h('div', { class: 'score' }, `${got} / ${max} Punkte (${pct}%)`),
        h('p', { class: 'hint' }, `${cfg.label} · Zeit: ${formatTime(usedSec)} von ${formatTime(totalSec)} · ${got >= max * 0.5 ? 'Bestanden (≥ 50%)' : 'Noch unter 50%'}`),
        h('div', { class: 'bar' }, h('i', { style: `width:${Math.min(100, pct)}%` }))
      ),
      weak.length ? h('div', { class: 'card' },
        h('h2', { style: 'margin-top:0' }, 'Nächster Trainingsplan (größte Punktverluste)'),
        ...weak.map(w => h('div', { class: 'plan-row' },
          h('div', {},
            h('b', {}, w.title),
            h('div', { class: 'hint' }, `Verlust: ${round1(w.max - w.got)} P.${w.firstError ? ' · Erster Fehler: ' + w.firstError : ''}`)
          ),
          cfg.onTrainType ? h('button', { class: 'btn sm primary', type: 'button', onclick: () => cfg.onTrainType(w.typeId) }, 'Üben') : null
        ))
      ) : h('div', { class: 'card pass' }, h('b', {}, 'Stark: in allen Aufgaben ≥ 80% erreicht.')),
      ...results.map(r => h('div', { class: 'card ' + (r.got >= r.max * 0.8 ? 'pass' : 'fail') },
        h('h3', {}, `${r.title}: ${r.got} / ${r.max} P.${r.estimate ? ' (Schätzung)' : ''}`),
        r.firstError ? h('p', { class: 'fb-first' }, `Erster Fehler: ${r.firstError}${r.why ? ' — ' + r.why : ''}`) : null,
        r.misconception ? h('p', { class: 'hint' }, `Typischer Denkfehler: ${r.misconception}`) : null,
        (r.detail || []).map(d => h('div', { class: 'mono small-line' }, d)),
        h('details', {}, h('summary', {}, 'Musterlösung & Schritte zeigen'), r.widget.solution())
      )),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', type: 'button', onclick: cfg.onCancel }, 'Zurück zur Probeklausur')
      )
    );
    window.scrollTo(0, 0);
  }

  handInBtn.addEventListener('click', () => {
    if (!confirmHandIn) {
      confirmHandIn = true;
      handInBtn.textContent = 'Wirklich abgeben?';
      setTimeout(() => {
        if (!finished && confirmHandIn) {
          confirmHandIn = false;
          handInBtn.textContent = 'Abgeben & auswerten';
        }
      }, 4500);
      return;
    }
    finish();
  });

  interval = setInterval(() => {
    left -= 1;
    timerEl.textContent = formatTime(left);
    timerEl.classList.toggle('is-urgent', left <= 600);
    if (left <= 0) finish();
  }, 1000);

  container.replaceChildren(
    bar,
    ...taskCards,
    h('div', { class: 'row' }, handInBtn, cancelBtn)
  );
  window.scrollTo(0, 0);

  return { stop };
}

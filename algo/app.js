/**
 * AlgoDat v2 — built on /core/ learning engine.
 * Implements: Diagnose -> Verstehen -> Geführt -> Solo -> Gemischt,
 * mastery tracking (3 distinct solo wins over >= 4 h when < 3 days to exam),
 * honest expected points estimate, Tuesday 25-min study plan, exact mocks,
 * verified protocols, weaknesses queue, and printable one-page Spickzettel.
 */
import { loadData } from '../core/vault.js';
import { createStore } from '../core/store.js';
import { createShell } from '../core/shell.js';
import { newSeed } from '../core/rng.js';
import {
  masteryProgress,
  expectedPoints,
  computePriorities,
  buildCountdownPlan,
  nextDueAfter,
} from '../core/schedule.js';
import { runMockExam } from '../core/mock.js';
import { h, formula, originBadge, treeView, graphView } from '../core/ui.js';
import { EXAM_DATE, STORAGE_KEY, DURATION_MIN, TOTAL_PTS, NAV, MODE_LABELS, REAL_EXAMS } from './config.js';
import { generate, POS_DIJKSTRA, POS_RAIL } from './generators.js';
import { createTaskWidget, createWorkedExample, createGuidedWidget, renderFeedback } from './widgets.js';

const store = createStore(STORAGE_KEY);
let BLUEPRINT = null;
let PROTO = null;
let CHEAT = null;
let activeDispose = null;

const clearActive = () => {
  if (activeDispose) { try { activeDispose(); } catch { /* ignore */ } activeDispose = null; }
};

async function loadJson(path) {
  return loadData(path, document.getElementById('app'));
}

async function ensureData() {
  if (!BLUEPRINT) BLUEPRINT = await loadJson('data/blueprint.json');
  if (!PROTO) PROTO = await loadJson('data/protocol.json');
  if (!CHEAT) CHEAT = await loadJson('data/cheat.json');
}

function getType(id) {
  return (BLUEPRINT?.types || []).find(t => t.id === id) || BLUEPRINT?.types?.[0];
}

function pageHeader(title, subtitle) {
  return h('div', { class: 'page-head' },
    h('div', {},
      h('h1', {}, title),
      subtitle ? h('p', { class: 'lead' }, subtitle) : null
    ),
    h('button', {
      class: 'btn sm ghost mobile-theme',
      type: 'button',
      onclick: () => shell.cycleTheme(),
    }, 'Theme')
  );
}

/* ==================== VIEW 1: START & TUESDAY PLAN ==================== */

function viewHome() {
  if (!BLUEPRINT) {
    shell.setPage(pageHeader('Algorithmen und Datenstrukturen', 'Lädt Prüfungsdaten …'));
    ensureData().then(() => viewHome()).catch(err => shell.setPage(pageHeader('Fehler', err.message)));
    return;
  }

  const now = Date.now();
  const daysLeft = Math.max(0, Math.ceil((new Date(EXAM_DATE).getTime() - now) / 864e5));
  const exp = expectedPoints(BLUEPRINT, store.state, EXAM_DATE, now);
  const examTypes = BLUEPRINT.types.filter(t => t.inExam !== false && t.examPts > 0);
  const masteredCount = examTypes.filter(t => masteryProgress(store.state, t.id, EXAM_DATE, now).mastered).length;
  const bestMock = store.state.mocks.length ? Math.max(...store.state.mocks.map(m => m.got)) : null;
  const plan = buildCountdownPlan(BLUEPRINT, store.state, EXAM_DATE, now);

  const openBlock = b => {
    if (b.type === '__mock__' || b.type === '__mock_rand__') {
      shell.navigate('mock');
    } else if (b.type === '__mixed__') {
      shell.navigate('loop/mixed/gemischt');
    } else if (b.type === '__cheat__') {
      shell.navigate('cheat');
    } else {
      const mode = b.mode === 'learn' ? 'verstehen' : (b.mode === 'diagnose' ? 'diagnose' : (b.mode === 'mixed' ? 'gemischt' : 'solo'));
      shell.navigate(`loop/${b.type}/${mode}`);
    }
  };

  shell.setPage(
    pageHeader('Algorithmen und Datenstrukturen', `Prof. Melcher · 60 Min · 60 P. · Klausur Di 22.12.2026 (noch ${daysLeft} Tage)`),
    h('div', { class: 'kpi-grid' },
      h('div', { class: 'kpi' },
        h('div', { class: 'kpi-lbl' }, 'Erwartete Punkte'),
        h('div', { class: 'kpi-val' }, `${exp.expected} / ${exp.max}`),
        h('div', { class: 'kpi-sub' }, exp.hasData ? 'Ehrliche Schätzung aus Versuchen' : 'Noch keine Solo-Daten')
      ),
      h('div', { class: 'kpi' },
        h('div', { class: 'kpi-lbl' }, 'Mastery (Typen)'),
        h('div', { class: 'kpi-val' }, `${masteredCount} / ${examTypes.length}`),
        h('div', { class: 'kpi-sub' }, '3× Solo, ≥ 4 h Abstand (<3 T.)')
      ),
      h('div', { class: 'kpi' },
        h('div', { class: 'kpi-lbl' }, 'Beste Probeklausur'),
        h('div', { class: 'kpi-val' }, bestMock != null ? `${bestMock} / 60` : '—'),
        h('div', { class: 'kpi-sub' }, `${store.state.mocks.length} absolviert`)
      ),
      h('div', { class: 'kpi' },
        h('div', { class: 'kpi-lbl' }, 'Countdown'),
        h('div', { class: 'kpi-val' }, `${daysLeft} d`),
        h('div', { class: 'kpi-sub' }, 'Uhrzeit unbestätigt')
      )
    ),
    h('div', { class: 'card hero' },
      h('h2', { style: 'margin-top:0' }, 'Schnellstart'),
      h('p', { class: 'hint' }, 'Jeder Aufgabentyp folgt der Lern-Schleife: Diagnose → Verstehen → Geführt → Solo → Gemischt.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => shell.navigate(`loop/${plan.priorities[0]?.id || 'dijkstra'}/diagnose`) }, 'Heute starten (Top-Priorität)'),
        h('button', { class: 'btn', type: 'button', onclick: () => shell.navigate('mock') }, 'Probeklausur (60 Min)'),
        h('button', { class: 'btn', type: 'button', onclick: () => shell.navigate('cheat') }, 'Spickzettel drucken')
      )
    ),
    h('h2', {}, 'Dienstags-Plan (25-Minuten-Blöcke: Punkte × Häufigkeit × Schwäche)'),
    ...plan.days.map(day => h('div', { class: 'card' },
      h('h3', {}, day.label),
      h('p', { class: 'hint', style: 'margin-top:0' }, day.target),
      ...day.blocks.map(b => h('div', { class: 'plan-row' + (b.done ? ' is-done' : '') },
        h('span', { class: 'plan-time' }, `${b.min} min`),
        h('div', { class: 'plan-info' },
          h('b', {}, (b.done ? '✓ ' : '') + b.title),
          h('div', { class: 'hint' }, b.action)
        ),
        h('button', { class: 'btn sm', type: 'button', onclick: () => openBlock(b) }, 'Start')
      ))
    )),
    h('h2', {}, 'Klausur-Blueprint (alle 5 Klausuren/Protokolle 2020–2025)'),
    h('div', { class: 'card' },
      h('div', { class: 'tbl-scroll' },
        h('table', { class: 'wide' },
          h('thead', {}, h('tr', {},
            h('th', {}, 'Slot'),
            h('th', {}, 'Aufgabentyp'),
            h('th', { class: 'num' }, 'P.'),
            h('th', { class: 'num' }, 'Häuf.'),
            h('th', { class: 'num' }, 'Solo'),
            h('th', { class: 'num' }, 'Erw. P.'),
            h('th', {}, '')
          )),
          h('tbody', {}, exp.byType.map(t => h('tr', {},
            h('td', { class: 'mono' }, t.slot),
            h('td', {}, h('b', {}, t.shortTitle), h('div', { class: 'hint' }, t.desc)),
            h('td', { class: 'num mono' }, String(t.examPts)),
            h('td', { class: 'num mono' }, `${t.freq}/${BLUEPRINT.examCount}`),
            h('td', { class: 'num mono' }, t.mastered ? '✓ 3/3' : `${t.soloCount}/3`),
            h('td', { class: 'num mono' }, `${t.expected}`),
            h('td', {}, h('button', { class: 'btn sm', type: 'button', onclick: () => shell.navigate(`loop/${t.id}/diagnose`) }, 'Üben'))
          )))
        )
      ),
      h('p', { class: 'hint', style: 'margin-top:8px' }, 'Quellen-Korrektur (Bildprüfung): WS 2025/26 A2 ist 5n²+4n−3 (nicht 5n³); WS 2024/25 A6 hat s→c = 100 (im DOCX wörtlich).')
    ),
    h('div', { class: 'card' },
      h('h3', {}, 'Fortschritt sichern (Export / Import)'),
      h('p', { class: 'hint' }, `Speicherschlüssel: ${STORAGE_KEY} (kompatibel mit der bisherigen Live-Version).`),
      h('div', { class: 'row' },
        h('button', { class: 'btn sm', type: 'button', onclick: () => store.exportToFile('algodat-backup.json') }, 'Als Datei exportieren'),
        h('label', { class: 'btn sm', style: 'cursor:pointer' },
          'Backup importieren',
          h('input', {
            type: 'file', accept: '.json,application/json', style: 'display:none',
            onchange: async e => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                await store.importFromFile(file);
                viewHome();
              } catch (err) {
                alert('Import fehlgeschlagen: ' + err.message);
              }
            },
          })
        ),
        h('button', {
          class: 'btn sm ghost', type: 'button',
          onclick: () => {
            if (confirm('Gesamten Fortschritt wirklich zurücksetzen? (Einstellungen bleiben erhalten.)')) {
              store.resetProgress();
              viewHome();
            }
          },
        }, 'Zurücksetzen')
      )
    )
  );
}

/* ==================== VIEW 2: LEARNING LOOP ==================== */

function pickMixedType() {
  const prios = computePriorities(BLUEPRINT, store.state, EXAM_DATE, Date.now());
  const due = prios.filter(p => p.due);
  const pool = due.length ? due.slice(0, 4) : prios.slice(0, 5);
  return pool[Math.floor(Math.random() * pool.length)]?.id || 'dijkstra';
}

function viewLoop(param) {
  if (!BLUEPRINT) {
    ensureData().then(() => viewLoop(param));
    return;
  }
  const parts = (param || '').split('/');
  const requestedType = parts[0] || '';
  const requestedMode = parts[1] || 'diagnose';

  if (!requestedType) {
    const now = Date.now();
    shell.setPage(
      pageHeader('Lern-Schleife', 'Wähle einen Aufgabentyp. Jede Schleife: Diagnose → Verstehen → Geführt → Solo → Gemischt.'),
      h('h2', {}, 'Klausurrelevante Aufgabentypen (2020–2025)'),
      h('div', { class: 'grid' },
        BLUEPRINT.types.filter(t => t.inExam !== false).map(t => {
          const mp = masteryProgress(store.state, t.id, EXAM_DATE, now);
          return h('button', { class: 'tile', type: 'button', onclick: () => shell.navigate(`loop/${t.id}/diagnose`) },
            h('b', {}, `${t.slot} · ${t.shortTitle}`),
            h('span', {}, t.desc),
            h('div', { class: 'tile-meta' },
              h('span', {}, `${t.examPts} P.`),
              h('span', {}, `${t.freq}/${BLUEPRINT.examCount}×`),
              h('span', { class: mp.mastered ? 'ok-t' : '' }, mp.mastered ? '✓ Mastered' : `Solo ${mp.soloCount}/3`)
            )
          );
        })
      ),
      h('h2', {}, 'Weitere Übungs-Generatoren (Übungsblätter 1–2)'),
      h('div', { class: 'grid' },
        BLUEPRINT.types.filter(t => t.inExam === false).map(t =>
          h('button', { class: 'tile', type: 'button', onclick: () => shell.navigate(`loop/${t.id}/verstehen`) },
            h('b', {}, `${t.slot} · ${t.shortTitle}`),
            h('span', {}, t.desc),
            h('div', { class: 'tile-meta' }, originBadge(t.origin, t.src))
          )
        )
      ),
      h('div', { class: 'row', style: 'margin-top:16px' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => shell.navigate('loop/mixed/gemischt') }, 'Gemischtes Training starten')
      )
    );
    return;
  }

  const isMixed = requestedType === 'mixed' || requestedMode === 'gemischt';
  const typeId = isMixed && requestedType === 'mixed' ? pickMixedType() : requestedType;
  const meta = getType(typeId);
  const mode = ['diagnose', 'verstehen', 'gefuehrt', 'solo', 'gemischt'].includes(requestedMode) ? requestedMode : 'solo';

  const seed = newSeed();
  let spec = {};
  if (mode === 'diagnose') {
    // Use real WS 2025/26 exam task cold when available!
    const real = REAL_EXAMS.ws2526.tasks.find(t => t.typeId === typeId) || REAL_EXAMS.ws2425.tasks.find(t => t.typeId === typeId);
    if (real) spec = { ...real.spec, pts: real.pts };
  }
  const inst = generate(typeId, seed, spec);

  const tabs = h('div', { class: 'loop-tabs' },
    Object.entries(MODE_LABELS).map(([m, lbl]) =>
      h('button', {
        class: 'loop-step' + (m === mode ? ' on' : ''),
        type: 'button',
        onclick: () => shell.navigate(m === 'gemischt' ? `loop/mixed/gemischt` : `loop/${typeId}/${m}`),
      }, lbl)
    )
  );

  const mp = masteryProgress(store.state, typeId, EXAM_DATE, Date.now());
  const masteryCard = h('div', { class: 'card' },
    h('div', { class: 'row', style: 'justify-content:space-between;margin:0' },
      h('div', {},
        h('b', {}, meta.title),
        h('div', { class: 'hint' },
          mode === 'diagnose' ? 'Kaltstart an einer echten Klausuraufgabe (ohne Hilfe).' :
          mode === 'verstehen' ? 'Schritt-für-Schritt animiertes Musterbeispiel mit „Warum“ je Schritt.' :
          mode === 'gefuehrt' ? 'Du füllst jeweils den nächsten Schritt aus — sofortiges Feedback.' :
          mode === 'solo' ? 'Neue Instanz unter Klausurbedingungen (zählt für Mastery!).' :
          'Gemischte Aufgaben aus deinen fälligen & schwächsten Typen.'
        )
      ),
      h('span', { class: `tag ${mp.mastered ? 'p' : 'a'}` }, mp.mastered ? 'Mastered ✓' : `Solo ${mp.soloCount}/3 · ${mp.spanHours}h/${mp.requiredSpanHours}h`)
    ),
    h('div', { class: 'row', style: 'margin:6px 0 0' },
      originBadge(mode === 'diagnose' ? 'protocol' : (meta.origin || 'derived'), mode === 'diagnose' ? meta.src : `Seed #${inst.seed}`)
    )
  );

  clearActive();
  let stage;
  let actions = [];
  const fbWrap = h('div');
  const solWrap = h('div');

  if (mode === 'verstehen') {
    const w = createWorkedExample(inst);
    activeDispose = w.dispose;
    stage = w.el;
    actions = [
      h('button', { class: 'btn primary', type: 'button', onclick: () => shell.navigate(`loop/${typeId}/gefuehrt`) }, 'Weiter: Geführt →'),
      h('button', { class: 'btn', type: 'button', onclick: () => viewLoop(`${typeId}/verstehen`) }, 'Anderes Beispiel'),
    ];
  } else if (mode === 'gefuehrt') {
    const w = createGuidedWidget(inst);
    activeDispose = w.dispose;
    stage = w.el;
    actions = [
      h('button', { class: 'btn primary', type: 'button', onclick: () => shell.navigate(`loop/${typeId}/solo`) }, 'Weiter: Solo →'),
      h('button', { class: 'btn', type: 'button', onclick: () => viewLoop(`${typeId}/gefuehrt`) }, 'Neue Instanz'),
    ];
  } else {
    const w = createTaskWidget(inst);
    activeDispose = w.dispose;
    stage = h('div', { class: 'card' }, w.el);
    let graded = false;
    const checkBtn = h('button', {
      class: 'btn primary', type: 'button',
      onclick: () => {
        const res = w.grade();
        fbWrap.replaceChildren(renderFeedback(res));
        if (!graded) {
          graded = true;
          const passed = store.recordAttempt({
            type: typeId,
            mode: mode === 'gemischt' ? 'mixed' : mode,
            seed: inst.seed,
            got: res.got,
            max: res.max,
            ok: res.max > 0 ? res.got >= res.max * 0.8 : res.ok,
            firstError: res.firstError,
          });
          const mNow = store.state.mastery[typeId];
          store.setNextDue(typeId, nextDueAfter(mNow?.intervalIdx || 0, passed, EXAM_DATE));
        }
      },
    }, 'Prüfen & bewerten');
    const showSolBtn = h('button', { class: 'btn', type: 'button', onclick: () => solWrap.replaceChildren(w.solution()) }, 'Lösung zeigen');
    const nextBtn = h('button', {
      class: 'btn', type: 'button',
      onclick: () => viewLoop(isMixed ? 'mixed/gemischt' : `${typeId}/${mode}`),
    }, isMixed ? 'Nächste gemischte Aufgabe' : 'Neue Instanz (neuer Seed)');
    actions = [checkBtn, showSolBtn, nextBtn];
    if (mode === 'diagnose') {
      actions.push(h('button', { class: 'btn ghost', type: 'button', onclick: () => shell.navigate(`loop/${typeId}/verstehen`) }, 'Erst verstehen →'));
    }
  }

  shell.setPage(
    pageHeader(meta.shortTitle, `${meta.title} · Seed #${inst.seed}`),
    tabs,
    masteryCard,
    stage,
    h('div', { class: 'row' }, ...actions, h('button', { class: 'btn ghost', type: 'button', onclick: () => shell.navigate('loop') }, 'Alle Typen')),
    fbWrap,
    solWrap
  );
  return clearActive;
}

/* ==================== VIEW 3: MOCK EXAM ==================== */

function viewMock() {
  if (!BLUEPRINT) {
    ensureData().then(() => viewMock());
    return;
  }
  clearActive();

  const launch = (label, taskDefs) => {
    const built = taskDefs.map(td => {
      const inst = generate(td.typeId, newSeed(), { ...td.spec, pts: td.pts });
      const widget = createTaskWidget(inst);
      return { title: td.title, typeId: td.typeId, pts: td.pts, widget };
    });
    const sim = runMockExam(shell.mainEl, {
      label,
      minutes: DURATION_MIN,
      totalPts: TOTAL_PTS,
      tasks: built,
      onFinish: summary => {
        store.recordMock({ label: summary.label, got: summary.got, max: summary.max, durationSec: summary.durationSec, byType: summary.byType });
        summary.results.forEach(r => {
          store.recordAttempt({ type: r.typeId, mode: 'mock', got: r.got, max: r.max, ok: r.got >= r.max * 0.8, firstError: r.firstError });
        });
      },
      onCancel: () => { built.forEach(b => b.widget.dispose?.()); viewMock(); },
      onTrainType: typeId => { built.forEach(b => b.widget.dispose?.()); shell.navigate(`loop/${typeId}/verstehen`); },
    });
    activeDispose = () => { sim.stop(); built.forEach(b => b.widget.dispose?.()); };
  };

  const launchRandom = () => {
    const randDefs = [
      { title: 'Aufgabe 1 · Sortier-Trace', typeId: 'sort', pts: 6, spec: { algo: Math.random() < 0.5 ? 'selection' : 'insertion', desc: Math.random() < 0.45 } },
      { title: 'Aufgabe 2 · O-Notation + Beweis', typeId: 'bigO', pts: 5, spec: {} },
      { title: 'Aufgabe 3 · Java oder ADT', typeId: Math.random() < 0.65 ? 'code' : 'adt', pts: 9, spec: {} },
      { title: 'Aufgabe 4 · Binärbaum', typeId: 'tree', pts: 10, spec: {} },
      { title: 'Aufgabe 5 · Graph', typeId: 'graph', pts: 10, spec: {} },
      { title: 'Aufgabe 6 · Dijkstra', typeId: 'dijkstra', pts: 20, spec: {} },
    ];
    launch('Zufallsklausur (60 Min, neue Zahlen)', randDefs);
  };

  shell.setPage(
    pageHeader('Probeklausur', 'Exakte Klausurstruktur: 60 Minuten, 60 Punkte, Zeitplan & direkte Auswertung nach Aufgabentyp.'),
    h('div', { class: 'card' },
      h('div', { class: 'tbl-scroll' },
        h('table', { class: 'wide' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Aufgabe'), h('th', {}, 'Typ'), h('th', { class: 'num' }, 'Punkte'), h('th', { class: 'num' }, 'Zeit-Richtwert'))),
          h('tbody', {}, [
            ['A1', 'Sortier-Trace (Selection / Insertion)', 6, '6 Min'],
            ['A2', 'O-Notation + Beweis (c, n₀)', 5, '5 Min'],
            ['A3', 'Java (Liste/BST) oder Stack/Queue', 9, '9 Min'],
            ['A4', 'Binärbaum (Begriffe + Pre/In/Post)', 10, '8 Min'],
            ['A5', 'Graph (Zeichnen + Matrix/Liste)', 10, '8 Min'],
            ['A6', 'Dijkstra (Tabelle + Pfad + Länge)', 20, '18 Min'],
            ['', 'Summe (+ 6 Min Puffer)', 60, '60 Min'],
          ].map(r => h('tr', {}, h('td', { class: 'mono' }, r[0]), h('td', {}, r[1]), h('td', { class: 'num mono' }, String(r[2])), h('td', { class: 'num mono' }, r[3]))))
        )
      )
    ),
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => launch(REAL_EXAMS.ws2526.label, REAL_EXAMS.ws2526.tasks) }, 'WS 2025/26 (Original)'),
      h('button', { class: 'btn', type: 'button', onclick: () => launch(REAL_EXAMS.ws2425.label, REAL_EXAMS.ws2425.tasks) }, 'WS 2024/25 (Original)'),
      h('button', { class: 'btn', type: 'button', onclick: launchRandom }, 'Zufallsklausur (neu)')
    ),
    store.state.mocks.length ? h('div', { class: 'card' },
      h('h3', {}, 'Bisherige Probeklausuren'),
      ...store.state.mocks.slice().reverse().map(m => h('div', { class: 'plan-row' },
        h('div', {}, h('b', {}, m.label), h('div', { class: 'hint' }, new Date(m.t).toLocaleString('de-DE'))),
        h('span', { class: `mono ${m.got >= 30 ? 'ok-t' : 'no-t'}` }, `${m.got} / ${m.max || 60} P.`)
      ))
    ) : null
  );
  return clearActive;
}

/* ==================== VIEW 4: VERIFIED PROTOCOLS ==================== */

function figNode(fig) {
  if (!fig) return null;
  if (fig.type === 'tree') return treeView(fig.root, { maxWidth: 460 });
  if (fig.type === 'array') return h('pre', {}, '(' + fig.values.join(', ') + ')');
  if (fig.type === 'graph') {
    const N = fig.nodes;
    if (N.includes('s') && N.includes('t')) return graphView(fig, POS_DIJKSTRA, { W: 420, H: 240 });
    const pos = {};
    N.forEach((n, i) => {
      const a = (i / N.length) * 2 * Math.PI - Math.PI / 2;
      pos[n] = [210 + 135 * Math.cos(a), 120 + 86 * Math.sin(a)];
    });
    return graphView(fig, pos, { W: 420, H: 240 });
  }
  return null;
}

function viewProto(sel) {
  if (!PROTO) {
    ensureData().then(() => viewProto(sel));
    return;
  }
  const exams = PROTO.exams;
  const cur = exams.find(e => e.id === sel) || exams[0];
  const all = exams.flatMap(e => e.tasks);
  const knownCount = all.filter(t => store.state.known[t.id]).length;

  shell.setPage(
    pageHeader('Protokolle & Altklausuren', `${all.length} echte Aufgaben aus ${exams.length} Klausuren · Gemerkt: ${knownCount}/${all.length}`),
    h('div', { class: 'bar' }, h('i', { style: `width:${(knownCount / all.length) * 100}%` })),
    h('div', { class: 'row' },
      exams.map(e => h('button', {
        class: 'btn sm' + (e.id === cur.id ? ' sel' : ''),
        type: 'button',
        onclick: () => viewProto(e.id),
      }, e.label.split(' (')[0]))
    ),
    h('p', { class: 'hint' }, `${cur.label} · ${cur.pts} P.${cur.verifiedFrom ? ' · Geprüft: ' + cur.verifiedFrom : ''}`),
    ...cur.tasks.map(t => {
      const solBox = h('div', {
        class: 'sol hid',
        onclick: e => e.currentTarget.classList.remove('hid'),
      },
      ...(t.solution || []).map(l => h('div', { class: 'mono small-line' }, l)),
      t.code ? h('pre', {}, t.code) : null,
      t.rule ? h('p', { class: 'hint' }, t.rule) : null);

      return h('div', { class: 'card' },
        h('div', { class: 'row', style: 'justify-content:space-between;margin-top:0' },
          h('h3', { style: 'margin:0' }, `Aufgabe ${t.no} · ${t.title}`),
          h('span', { class: 'tag a' }, `${t.pts} P.${t.ptsUncertain ? ' (?)' : ''}`)
        ),
        originBadge(t.origin, t.src),
        h('p', { class: 'q' }, t.q),
        figNode(t.fig),
        t.subPoints ? h('div', { class: 'hint mono' }, 'Teilpunkte (handschr.): ' + Object.entries(t.subPoints).map(([k, v]) => `${k}) ${v} P.`).join(' · ')) : null,
        h('p', { class: 'hint' }, 'Tippe auf den unscharfen Bereich zum Aufdecken.'),
        solBox,
        h('div', { class: 'row' },
          h('button', {
            class: 'btn sm ' + (store.state.known[t.id] ? 'good' : ''),
            type: 'button',
            onclick: () => { store.toggleKnown(t.id); viewProto(cur.id); },
          }, store.state.known[t.id] ? '✓ Kann ich' : 'Als gekonnt markieren')
        )
      );
    }),
    PROTO.open?.length ? h('div', { class: 'card' },
      h('h3', {}, 'Offene / unsichere Punkte (ehrlich dokumentiert)'),
      ...PROTO.open.map(o => h('div', { class: 'small-line hint' }, '• ' + o))
    ) : null
  );
}

/* ==================== VIEW 5: WEAKNESSES ==================== */

function viewWeak() {
  if (!BLUEPRINT) {
    ensureData().then(() => viewWeak());
    return;
  }
  const now = Date.now();
  const list = BLUEPRINT.types
    .filter(t => t.inExam !== false)
    .map(t => ({ ...t, ...masteryProgress(store.state, t.id, EXAM_DATE, now) }))
    .filter(t => t.misses > 0 || (t.attempts > 0 && !t.mastered) || t.due)
    .sort((a, b) => (b.misses * 10 + b.examPts) - (a.misses * 10 + a.examPts));

  shell.setPage(
    pageHeader('Schwächen & Wiederholung', 'Fällige und fehleranfällige Aufgabentypen (Spaced Repetition, verdichtet unter 3 Tagen vor der Klausur).'),
    list.length
      ? h('div', { class: 'grid' }, list.map(t => h('button', {
          class: 'tile', type: 'button',
          onclick: () => shell.navigate(`loop/${t.id}/${t.misses > 0 ? 'verstehen' : 'solo'}`),
        },
        h('b', {}, `${t.slot} · ${t.shortTitle}`),
        h('span', {}, t.misses > 0 ? `${t.misses} offene Fehler · erst Verstehen!` : (t.attempts === 0 ? 'Noch nicht getestet (Diagnose)' : `Solo ${t.soloCount}/3 (${t.spanHours}h/${t.requiredSpanHours}h)`)),
        h('div', { class: 'tile-meta' }, h('span', {}, `${t.examPts} P.`), h('span', {}, `${t.freq}/5×`))
      )))
      : h('div', { class: 'card pass' }, h('b', {}, 'Keine offenen Schwächen — starte eine Probeklausur!'))
  );
}

/* ==================== VIEW 6: PRINTABLE ONE-PAGE SPICKZETTEL ==================== */

function viewCheat() {
  if (!CHEAT) {
    ensureData().then(() => viewCheat());
    return;
  }
  shell.setPage(
    h('div', { class: 'page-head no-print' },
      h('div', {}, h('h1', {}, 'Spickzettel (A4-druckbar)'), h('p', { class: 'lead' }, 'Alle 6 Klausuraufgaben, Zeitplan, Java-Gerüste & Rezepte auf einer Seite.')),
      h('button', { class: 'btn primary', type: 'button', onclick: () => window.print() }, 'Drucken / PDF')
    ),
    h('h1', { style: 'display:none', class: 'print-only' }, 'AlgoDat Spickzettel — Prof. Melcher · 60 Min · 60 P.'),
    h('div', { class: 'cheat-sheet' },
      h('div', { class: 'cheat-box print-wide' },
        h('h3', {}, 'Zeitplan (60 Minuten · 60 Punkte)'),
        h('div', { class: 'mono', style: 'font-size:12px' }, 'A1 Sortieren 6P (6 Min) · A2 O-Notation 5P (5 Min) · A3 Java/ADT 9P (9 Min) · A4 Baum 10P (8 Min) · A5 Graph 10P (8 Min) · A6 Dijkstra 20P (18 Min) · 6 Min Puffer!')
      ),
      h('div', { class: 'cheat-box' },
        h('h3', {}, 'A1 · Sortieren (6 P., 5/5×) — Richtung lesen!'),
        h('ul', {},
          h('li', {}, h('b', {}, 'SelectionSort: '), 'Min (absteigend: Max) im Restfeld suchen und mit Position i tauschen. Sortierter Teil links unterstreichen.'),
          h('li', {}, h('b', {}, 'InsertionSort: '), 'Element i in den bereits sortierten linken Teil (0..i−1) einfügen (größere nach rechts schieben).'),
          h('li', {}, h('b', {}, 'BubbleSort.java: '), 'do-while mit swapped-Flag; stoppt nach erstem Durchlauf ohne Tausch.'),
          h('li', {}, h('b', {}, 'QuickSort.java: '), 'pivot = F[(l+r)/2]; i++, j-- bei i<=j; Rekursion [l,j] und [i,r].')
        )
      ),
      h('div', { class: 'cheat-box' },
        h('h3', {}, 'A2 · O-Notation Beweis (5 P., 5/5×)'),
        h('ul', {},
          h('li', {}, 'Def.: f ∈ O(g) ⇔ ∃ c > 0, n₀ ∈ ℕ ∀ n ≥ n₀: f(n) ≤ c · g(n).'),
          h('li', {}, 'Rezept: negative Terme weglassen; alle n^k durch n^d ersetzen (n ≥ 1); c = Summe positiver Koeff., n₀ = 1.'),
          h('li', {}, 'Beispiel WS 25/26 (Scan): 5n²+4n−3 ≤ 5n²+4n² = 9n² → O(n²), c=9, n₀=1.'),
          h('li', {}, 'Klassen: O(1) < O(log n) < O(n) < O(n log n) < O(n²) < O(n³) < O(2ⁿ).')
        )
      ),
      h('div', { class: 'cheat-box' },
        h('h3', {}, 'A3 · DoubleLinkedList & BST (9 P.)'),
        h('pre', {}, `// getMax() / getMin() (Liste)
if (head == null) throw new EmptyListException();
int m = head.value;
Node cur = head.next;
while (cur != null) {
  if (cur.value > m) m = cur.value; // < für Min
  cur = cur.next;
}
return m;`),
        h('pre', {}, `// BST getMax()
if (root == null) throw new EmptySearchTreeException();
TreeNode cur = root;
while (cur.rightChild != null) cur = cur.rightChild;
return cur.key;`)
      ),
      h('div', { class: 'cheat-box' },
        h('h3', {}, 'A3 alt. · Stack & Queue (7 P., 2/5×)'),
        h('ul', {},
          h('li', {}, h('b', {}, 'Stack (LIFO): '), 'push(x), pop(), top(), isEmpty() — letztes rein, erstes raus.'),
          h('li', {}, h('b', {}, 'Queue (FIFO): '), 'enter(x), leave(), front(), isEmpty() — erstes rein, erstes raus.')
        ),
        h('h3', { style: 'margin-top:6px' }, 'BinarySearch.java (Blatt 1)'),
        h('pre', {}, `int u = 0, o = a.length - 1;
while (u <= o) {
  int m = (u + o) / 2;
  if (a[m] == key) return m;
  else if (key < a[m]) o = m - 1;
  else u = m + 1;
}
return -1; // absteigend: key > a[m] -> o = m - 1`)
      ),
      h('div', { class: 'cheat-box' },
        h('h3', {}, 'A4 · Binärbaum (10 P.) & 2-3-Baum'),
        h('ul', {},
          h('li', {}, 'Wurzel = oben ohne Eltern (0,5 P.) · Blätter = 0 Kinder (2 P.) · Eltern (0,5 P.) · Kinder (1 P.).'),
          h('li', {}, h('b', {}, 'Preorder: '), 'Wurzel → links → rechts (2 P.)'),
          h('li', {}, h('b', {}, 'Inorder: '), 'links → Wurzel → rechts (2 P., im BST sortiert!)'),
          h('li', {}, h('b', {}, 'Postorder: '), 'links → rechts → Wurzel (2 P.)'),
          h('li', {}, h('b', {}, '2-3-Baum: '), 'immer in Blatt einfügen; bei 3 Schlüsseln [a|b|c] spalten → b nach oben, [a] & [c] bleiben.')
        )
      ),
      h('div', { class: 'cheat-box' },
        h('h3', {}, 'A5 · Graph (10 P.: 6 P. Zeichn. + 4 P. Darst.)'),
        h('ul', {},
          h('li', {}, h('b', {}, 'Ungerichtet (Bahnnetz): '), 'keine Pfeile, Matrix symmetrisch M[i][j] = M[j][i] = Gewicht (0 = keine Kante).'),
          h('li', {}, h('b', {}, 'Gerichtet (E-Mail): '), 'Pfeile beachten! Adjazenzliste nur ausgehende Nachfolger, Knoten alphabetisch.'),
          h('li', {}, 'Immer beide Fragen in a) beantworten: gerichtet/ungerichtet? gewichtet/ungewichtet?')
        )
      ),
      h('div', { class: 'cheat-box print-wide' },
        h('h3', {}, 'A6 · Dijkstra-Algorithmus (20 P. = 1/3 der Klausur!)'),
        h('ul', {},
          h('li', {}, 'Init: D(s) = 0, alle anderen D(v) = ∞, pred(v) = –, Q = alle Knoten.'),
          h('li', {}, 'Schleife: wähle unbesuchtes u ∈ Q mit kleinstem D(u); markiere u als fertig (✓). Für jede ausgehende Kante u→v mit v ∈ Q: falls D(u) + w(u,v) < D(v), setze D(v) = D(u) + w(u,v) und pred(v) = u.'),
          h('li', {}, 'Ergebnis: kürzesten Pfad rückwärts über pred(t) → … → s rekonstruieren und Länge = D(t) angeben!')
        )
      )
    ),
    h('div', { class: 'no-print' },
      h('h2', {}, 'Vertiefung & Fragen (Vorlesungen 0–4)'),
      (CHEAT.qa || []).map(q => h('details', {}, h('summary', {}, q.q), h('p', {}, q.a)))
    )
  );
}

/* ==================== SHELL INIT ==================== */

const shell = createShell({
  brand: 'AlgoDat',
  subtitle: 'Melcher · 60 Min · 60 P.',
  nav: NAV,
  store,
  swPath: 'sw.js',
  routes: {
    home: viewHome,
    loop: viewLoop,
    mock: viewMock,
    proto: viewProto,
    weak: viewWeak,
    cheat: viewCheat,
  },
});

ensureData().then(() => shell.renderRoute()).catch(err => {
  shell.setPage(pageHeader('Fehler beim Laden', String(err)));
});

// Expose pure API for automated checks
window.__algoV2 = { store, generate, POS_DIJKSTRA, POS_RAIL, formula };

# `/core/` — Shared Exam Trainer Engine

Vanilla ES modules, no build step, no CDN, offline-capable PWA shell shared by all Semester 1 subjects on `learning.chouifi.com`.

## Modules
| File | Exports / Purpose |
|---|---|
| `rng.js` | `createRng(seed)`, `hashSeed(seed)`, `newSeed()` — deterministic seeded mulberry32 PRNG (`int`, `bool`, `pick`, `shuffle`, `distinctInts`, `sample`). |
| `store.js` | `createStore(storageKey)` — per-subject `localStorage` persistence (keeps legacy keys intact), mastery tracking (`soloWins`), attempt log, mock history, theme setting, `exportToFile()`, `importFromFile()`, `resetProgress()`. |
| `schedule.js` | `getIntervals`, `nextDueAfter`, `masteryProgress`, `expectedPoints`, `computePriorities`, `buildCountdownPlan` — exam-date-aware spaced repetition, mastery rule (3 distinct solo wins over >= 24 h, or >= 4 h when exam < 3 days away), honest expected points estimate, and 25-minute countdown blocks. |
| `grade.js` | `normText`, `parseNumber`, `gradeNumber`, `gradeSet`, `gradeSequence`, `gradeTable`, `gradePartial`, `feedback`, `round1` — tolerant grading with **first wrong step**, why, and typical misconception. |
| `ui.js` | `h`, `sv`, `formula`, `originBadge`, `arrayView`, `stepTable`, `treeView`, `tree23View`, `graphView`, `codeView`, `rubricSelfMark` — reusable SVG/DOM/math/code visualizers with zero CDN. |
| `pad.js` | `createPad({ height, label, collapsed })` — Pointer Events handwriting canvas (Apple Pencil / touch / mouse), undo, clear, color toggle, DPR scaling, PNG export. |
| `mock.js` | `runMockExam(container, cfg)` — blueprint-driven timed exam simulator with sticky timer, jump navigation, flag toggle, double-tap hand-in confirmation, per-subtask results, and weak-type training plan. |
| `shell.js` | `createShell(config)` — hash router with cleanup hooks, dark/light/auto theme switcher, `Alt+1..N` keyboard navigation, Service Worker registration + update banner, `navigator.storage.persist()`. |
| `sync.js`, `merge.js`, `sync-url.js` | Progress sync: local save first, then encrypted to a small worker. `merge(base, local, remote)` joins two devices without loss. Tests: `tools/mergetest.mjs`, `tools/synctest.py`. |
| `core.css` | Shared responsive stylesheet (dark/light themes, bottom nav < 900 px / sidebar >= 900 px, >= 44 px touch targets, zero horizontal overflow, `@media print` rules for one-page Spickzettel). |

## How to Add a New Subject

1. Create `site/<subject>/` with:
   - `index.html` linking `../core/core.css` and `<script type="module" src="app.js"></script>`
   - `manifest.webmanifest`, `icons/`, and `sw.js` (network-first, versioned cache `V = '<subject>-v1'`, caching `../core/*`, `./`, `data/*.json`)
   - `config.js` exporting the exam blueprint (`examDate`, `durationMin`, `totalPts`, `examCount`, `storageKey`, `types[]` with `id`, `title`, `examPts`, `freq`, `inExam`, `origin`)
   - `data/blueprint.json`, `data/protocol.json` (real tasks with `origin`, `src`, `keyBy`, `solution`, sub-points), `data/cheat.json`
   - `generators.js` exporting pure, seeded `generate(type, seed, opts)`, `solve(instance)`, and `check(instance, answer)` (no DOM dependencies so Node tests can run 500 seeds per generator directly!)
   - `app.js` connecting `createStore`, `createShell`, `buildCountdownPlan`, `expectedPoints`, `runMockExam`, `createPad`, and the subject's **Diagnose → Verstehen → Geführt → Solo → Gemischt** loop widgets.
2. Never overwrite an existing subject's `localStorage` key; prefix new subjects as `<subject>_v1`.
3. Add a Node test script running every generator × 500 seeds against an independent reference implementation, and a Playwright check at `390x844`, `820x1180`, and `1440x900`.
4. Label every item honestly (`origin`: `protocol` | `altklausur` | `source` | `derived`) and list anything unclear in an open list.

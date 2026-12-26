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
| `tutor.js`, `tutor.css`, `tutor-url.js` | Tutor of each topic: sends the topic's lesson, the visible page and the current task to the tutor server, one synced talk per topic (`store.chat`, cleared at `store.chatAt`). `renderAnswer()` is the only place where answer text becomes nodes. Test: `tools/tutortest_ui.py`. |
| `icons.js` | `icon(name)`, `subjectIcon(id)`, `ring(part)`: the only icon set, inline SVG in the text colour. |
| `basics.js`, `basics.css` | Maths only: "Grundlagen", the small steps inside the big tasks. Formula with live boxes (`drawFormula`), own number pad, round, quick test, warm-up per topic. Pure part (`answered`, `stateOf`, `mixIds`, `check`) has no DOM. Content: `gen/basics.js`, contract: `tasks/grundlagen.md`. State: `store.state.q['base:<skill>']`. Test: `tools/basicstest_ui.py`. |
| `math.js`, `tex.js`, `katex/` | Text to page content: `bold()`, `tx()`, `head()`. Only maths calls `loadMath()`; then the typed formulas (`f'(x) = 10x·(x² + 3)⁴`) are drawn by KaTeX. `tex.js` finds and reads them (no DOM); what it cannot read for certain stays typed. Check: `tools/mathtex.mjs` (all content, meaning compared), `tools/mathtextest.py` (browser). |
| `weg.js`, `weg.css` | „Unterwegs“ (`/unterwegs/`, contract `tasks/unterwegs.md`): waves of 10 small cards over all subjects for the phone. Pure part (`wave`, `comeBack`, `stateOf`, `answered`, `dueAfter`, `factsOf`) has no DOM. Content: `tools/learn/weg/<subject>.mjs`, joined by `tools/build.mjs` to `site/unterwegs/data.json`. State: `store.state.q['weg:<topic>/<id>']`. A new file it imports also belongs into `SET` in `site/sw.js` (`wegtest.mjs` checks that). Tests: `tools/wegtest.mjs`, `tools/wegtest_ui.py`. |
| `focus.js` | `focusTop()` (slim bar of the focus mode; the shell hides the navigation while a page contains `.fx-top`), `openSheet()` (panel for reading up), `keys()` (1 to 9, a to i, Enter), `foot()`, `ibtn()`. |
| `plan.js`, `today.js` | The dynamic study plan (contract `tasks/plan-dynamisch.md`). `plan.js` is pure: `plan(subjects, states, blocksPerDay, now)` hands out work items (topics A = `SPRINT`, B = rest of `CORE`, C = `REST` in `counts.js`, mock exams, repeats, A5 page, own mistakes) from the real progress. On which day follows `kindOf(subject, id)` in `topics.js` (build, skill, idea, fact: what the topic needs in the head) with the wished times in `WISH`; a wish never costs a topic (`plan(..., { wish: false })` is the same plan without wishes, for the test). `again` items are new tasks for core topics that have to grow. Nothing is stored, so a missed day moves by itself; when time is short it uses the short form of core topics and leaves out the rest (`dropped`, `tight`). `DAYS` holds the limits of single days, `MOCK` the best days for mock exams. `routeOf(item, state)` is the page of an item. `today.js` feeds it with this device's progress, for the start page and for the next step in a subject. Names: `tools/learn/plan-titles.mjs`, written to `site/plan.json` and encrypted; without the key the page shows "Logistik, Thema 3". Tests: `tools/plantest.mjs`, `tools/plantest_ui.py`. |
| `vault.js` | `loadData(url, mount)` opens encrypted data and asks for the password once per device; `readQuiet(url)` never asks and returns null instead. |
| `hub.js`, `hub.css` | Start page over all subjects: one next action, today, exams, subjects. `counts.js` (topics per subject, ids outside the core list) is written by `tools/build.mjs`. |
| `core.css` | Design tokens (light, dark), subject colours, navigation (bottom bar, slim rail from 1000 px), buttons, inputs, feedback, print. |
| `journey.css`, `trainer.css` | Start page of a subject, path, focus bar, lesson text, figures; and player, questions, tasks, exam, results. |

**Colours:** every subject has one hue (`body[data-subject]` or `[data-s]`): `--s` buttons and marks, `--si` text on it, `--st` coloured text, `--sf` soft surface, `--h`/`--hi` big card and its text. Green (`--ac`) and red (`--rd`) only mean right and wrong. Check contrast with `tools/contrasttest.py`, screens with `tools/designshots.py`, figures with `tools/figshots.py`.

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

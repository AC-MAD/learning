/**
 * AlgoDat v2 interactive task widgets (Solo/Mock, Verstehen stepper, Geführt step-by-step).
 * Uses shared /core/ UI components and pure logic from ./generators.js.
 */
import { protocolRows, stepForm } from './dijkstra-steps.js';
import { rounds, paper } from './dijkstra-lesson.js';
import { h, formula, arrayView, stepTable, treeView, tree23View, graphView, codeView } from '../core/ui.js';
import { createPad } from '../core/pad.js';
import { round1 } from '../core/grade.js';
import {
  solve,
  check,
  formatPoly,
  POS_DIJKSTRA,
  POS_RAIL,
  POS_MAIL,
} from './generators.js';

const ALGO_NAME = { selection: 'SelectionSort', insertion: 'InsertionSort', bubble: 'BubbleSort' };
const FN_LABEL = { log2: 'log₂ n', n: 'n', nlog2n: 'n · log₂ n', n2: 'n²', n3: 'n³', '2n': '2ⁿ' };

/** Render diagnostic feedback panel (never says just "wrong"). */
export function renderFeedback(res) {
  const pass = res.max > 0 ? res.got >= res.max * 0.8 : res.ok;
  return h('div', { class: `fb-box ${pass ? 'ok' : 'bad'}` },
    h('div', { class: 'score', style: 'font-size:20px' },
      `${res.got} / ${res.max} P.${res.estimate ? ' (Schätzung)' : ''}`
    ),
    !res.ok && res.firstError ? h('div', { class: 'fb-first' }, `Erster Fehler: ${res.firstError}`) : null,
    !res.ok && res.why ? h('div', { class: 'fb-why' }, res.why) : null,
    !res.ok && res.misconception ? h('div', { class: 'fb-misc' }, `Typischer Denkfehler: ${res.misconception}`) : null,
    (res.detail || []).length ? h('div', { style: 'margin-top:6px' }, res.detail.map(d => h('div', { class: 'mono small-line' }, d))) : null
  );
}

/** Render a full worked solution node for any instance. */
export function renderSolution(inst) {
  const sol = solve(inst);
  switch (inst.type) {
    case 'sort':
      return h('div', { class: 'sol' },
        h('div', { class: 'hint' }, `Start: (${inst.arr.join(', ')}) · ${ALGO_NAME[inst.algo]} ${inst.desc ? 'absteigend' : 'aufsteigend'}`),
        sol.steps.map(s => h('div', { class: 'mono small-line' },
          `Iter. ${s.iter}: `,
          s.a.map((v, i) => h('span', { class: i >= s.sortedRange[0] && i <= s.sortedRange[1] ? 'sorted' : '' }, `${v} `))
        )),
        h('p', { class: 'hint' }, 'Unterstrichen = bereits sortierter Teil (wie in der Klausur).')
      );
    case 'quicksort':
      return h('div', { class: 'sol' },
        sol.calls.map(c => h('div', { class: 'small-line mono' },
          `quickSort(${c.l}, ${c.r}) · Pivot=${c.pivot} (Idx ${c.pivotIdx}) → [${c.afterSlice.join(', ')}] (j=${c.endJ}, i=${c.endI})`
        )),
        h('p', { class: 'mono' }, `Ergebnis: (${sol.finalArr.join(', ')})`)
      );
    case 'search':
      return h('div', { class: 'sol' },
        h('p', { class: 'mono' }, `Rückgabewert: ${sol.result} · == Vergleiche: ${sol.eqCount}${inst.mode === 'seq' ? ` · < Vergleiche: ${sol.ltCount}` : ` · </> Vergleiche: ${sol.cmpCount} · <= Vergleiche: ${sol.leCount}`}`),
        sol.steps.map(s => h('div', { class: 'mono small-line' }, `${s.iter}. ${s.why}`))
      );
    case 'bigO':
      return h('div', { class: 'sol' },
        h('p', {}, formula(`f(n) = ${formatPoly(inst.terms)} ∈ ${sol.cls}`)),
        sol.steps.map(s => h('div', { class: 'small-line' }, h('b', {}, s.label + ': '), s.why)),
        h('p', { class: 'mono' }, `Musterkonstanten: c = ${sol.c}, n₀ = ${sol.n0} (auch jedes gültige größere c/n₀ wird akzeptiert).`)
      );
    case 'growth':
      return h('div', { class: 'sol' },
        h('p', { class: 'mono' }, `f(n) = ${FN_LABEL[inst.fnId]}, Budget = ${inst.budget.toExponential(1)} Ops → n_max = ${sol.nMax}`),
        h('p', { class: 'hint' }, sol.steps[0].why)
      );
    case 'adt':
      return h('div', { class: 'sol' },
        h('pre', {}, sol.outputs.join('\n')),
        h('p', { class: 'hint' }, 'Stack = LIFO (oben zuerst), Queue = FIFO (vorne zuerst).')
      );
    case 'tree':
      return h('div', { class: 'sol mono' },
        `a) Wurzel: ${sol.root}`, h('br'),
        `b) Blätter: ${sol.leaves.join(' ')}`, h('br'),
        `c) Eltern von ${inst.par}: ${sol.parAns}`, h('br'),
        `d) Kinder von ${inst.kidsOf}: ${sol.kidsAns.join(' ')}`, h('br'),
        `e) Preorder:  ${sol.pre.join(' ')}`, h('br'),
        `   Inorder:   ${sol.ino.join(' ')}`, h('br'),
        `   Postorder: ${sol.post.join(' ')}`
      );
    case 't23':
      return h('div', { class: 'sol' },
        sol.steps.map(st => h('div', { style: 'margin:8px 0' },
          h('b', { class: 'mono' }, `Nach Einfügen von ${st.key}:`),
          tree23View(st.tree, { maxWidth: 460 }),
          h('div', { class: 'hint' }, st.why)
        ))
      );
    case 'graph':
      return h('div', { class: 'sol' },
        h('p', {}, `${sol.directed ? 'Gerichtet' : 'Ungerichtet'}, gewichtet.`),
        graphView(inst.graph, inst.variant === 'mail' ? POS_MAIL : POS_RAIL, { W: 420, H: 240 }),
        inst.variant === 'mail'
          ? h('pre', {}, sol.nodes.map(n => `${n} → ${sol.list[n].join(', ') || '—'}`).join('\n'))
          : stepTable(['', ...sol.nodes], sol.nodes.map((n, r) => [h('b', {}, n), ...sol.matrix[r].map(String)]))
      );
    case 'dijkstra': {
      const N = inst.graph.nodes;
      const showD = v => (v === Infinity ? '∞' : String(v));
      return h('div', { class: 'sol' },
        graphView(inst.graph, POS_DIJKSTRA, { W: 420, H: 240, highlightEdges: sol.pathEdges, doneNodes: sol.path }),
        stepTable(
          ['#', 'u', ...N.map(n => `D(${n})`), ...N.filter(n => n !== 's').map(n => `p(${n})`), 'Q'],
          sol.steps.map(st => [st.step, h('b', {}, st.u), ...N.map(n => showD(st.d[n]) + (st.done[n] ? '✓' : '')), ...N.filter(n => n !== 's').map(n => st.prev[n] || '–'), st.queue])
        ),
        h('p', { class: 'mono' }, `Pfad: ${sol.path.join(' → ')}, Länge: ${sol.distance}`)
      );
    }
    case 'code':
      return h('div', { class: 'sol' },
        codeView(sol.model, { label: `Musterlösung · ${sol.title}` }),
        h('p', { class: 'hint' }, 'Schema: 1) Sonderfall leer → Exception, 2) Startknoten setzen, 3) Schleife mit .next / .rightChild, 4) Rückgabe.')
      );
    default:
      return h('div', { class: 'hint' }, 'Keine Musterlösung verfügbar.');
  }
}

/* ==================== SOLO / DIAGNOSE / MOCK WIDGET ==================== */

export function createTaskWidget(inst) {
  const sol = solve(inst);
  const padDisposables = [];
  const dispose = () => padDisposables.forEach(p => p?.destroy?.());

  if (inst.type === 'sort') {
    const inputs = sol.steps.map(() =>
      inst.arr.map(() => h('input', { class: 'c', inputmode: 'numeric', maxlength: 2, autocomplete: 'off' }))
    );
    inputs.forEach((row, r) => row.forEach((inp, c) => {
      inp.addEventListener('input', () => {
        if (inp.value.length >= 1) (row[c + 1] || (inputs[r + 1] || [])[0] || inp).focus();
      });
    }));
    const el = h('div', {},
      h('p', { class: 'q' }, `Sortiere das Feld (${inst.arr.join(', ')}) mit ${ALGO_NAME[inst.algo]} (${inst.desc ? 'absteigend' : 'aufsteigend'}). Trage den Zustand nach jedem Iterationsschritt ein.`),
      arrayView(inst.arr, { caption: 'Startfeld' }),
      h('div', { class: 'tbl-scroll' },
        h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, 'Iter.'), ...inst.arr.map((_, i) => h('th', {}, `[${i}]`)))),
          h('tbody', {}, sol.steps.map((s, r) => h('tr', {},
            h('td', {}, String(s.iter)),
            ...inputs[r].map(inp => h('td', {}, inp))
          )))
        )
      ),
      inst.algo === 'bubble'
        ? h('p', { class: 'hint' }, 'Hinweis (BubbleSort.java / Blatt 1): do-while läuft, bis ein Durchlauf ohne Tausch endet.')
        : h('p', { class: 'hint' }, 'Hinweis: ein Tausch/Einfügen pro äußerer Schleifeniteration.')
    );
    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade() {
        const res = check(inst, { rows: inputs.map(row => row.map(x => x.value)) });
        res.cellOk?.forEach((rf, r) => rf.forEach((ok, c) => {
          inputs[r][c].classList.remove('ok', 'no');
          inputs[r][c].classList.add(ok ? 'ok' : 'no');
        }));
        return res;
      },
    };
  }

  if (inst.type === 'quicksort') {
    const iPiv = h('input', { class: 't', placeholder: 'Pivot-Werte je Aufruf, z. B. 4 2 7 9', autocomplete: 'off' });
    const iEnd = h('input', { class: 't', placeholder: 'Sortiertes Endfeld, z. B. 1 2 3 4 6 7 8', autocomplete: 'off' });
    const pad = createPad({ height: 170, label: 'Zeiger i/j und Rekursionsbaum skizzieren', collapsed: true });
    padDisposables.push(pad);
    const el = h('div', {},
      h('p', { class: 'q' }, `QuickSort (Vorlesungs-Variante QuickSort.java: pivot = array[(l+r)/2], Hoare-Partition) auf dem Feld (${inst.arr.join(', ')}).`),
      arrayView(inst.arr, { caption: 'Startfeld mit Indizes' }),
      h('label', { class: 'hint' }, 'Pivot-Werte in Aufruf-Reihenfolge (rekursiv links vor rechts):'), iPiv,
      h('label', { class: 'hint' }, 'Sortiertes Endergebnis:'), iEnd,
      pad.el
    );
    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade() {
        const piv = iPiv.value.trim().split(/[\s,;]+/).filter(Boolean);
        const fin = iEnd.value.trim().split(/[\s,;]+/).filter(Boolean);
        const res = check(inst, { pivots: piv, finalArr: fin });
        iPiv.classList.toggle('ok', res.parts[0].ok); iPiv.classList.toggle('no', !res.parts[0].ok);
        iEnd.classList.toggle('ok', res.parts[1].ok); iEnd.classList.toggle('no', !res.parts[1].ok);
        return res;
      },
    };
  }

  if (inst.type === 'search') {
    const iRes = h('input', { class: 't short', inputmode: 'numeric', placeholder: 'Index / -1', autocomplete: 'off' });
    const iEq = h('input', { class: 't short', inputmode: 'numeric', placeholder: 'Anzahl ==', autocomplete: 'off' });
    const el = h('div', {},
      h('p', { class: 'q' }, `${inst.mode === 'seq' ? 'Sequentielle Suche (SeqSearch.java)' : `Binäre Suche (${inst.desc ? 'absteigend' : 'aufsteigend'}, BinarySearch.java)`}: suche key = ${inst.key}.`),
      arrayView(inst.arr, { caption: 'Feld mit Indizes' }),
      h('div', { class: 'row' },
        h('div', {}, h('div', { class: 'hint' }, 'Rückgabewert:'), iRes),
        h('div', {}, h('div', { class: 'hint' }, 'Anzahl == Vergleiche:'), iEq)
      )
    );
    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade() {
        const res = check(inst, { result: iRes.value, eqCount: iEq.value });
        iRes.classList.toggle('ok', res.parts[0].ok); iRes.classList.toggle('no', !res.parts[0].ok);
        iEq.classList.toggle('ok', res.parts[1].ok); iEq.classList.toggle('no', !res.parts[1].ok);
        return res;
      },
    };
  }

  if (inst.type === 'bigO') {
    const classes = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n²)', 'O(n³)', 'O(2ⁿ)'];
    let chosen = null;
    const btns = classes.map(c => h('button', {
      class: 'btn sm', type: 'button',
      onclick: e => {
        chosen = c;
        btns.forEach(b => b.classList.remove('sel'));
        e.currentTarget.classList.add('sel');
      },
    }, c));
    const iC = h('input', { class: 't short', inputmode: 'decimal', placeholder: 'c =', autocomplete: 'off' });
    const iN0 = h('input', { class: 't short', inputmode: 'numeric', placeholder: 'n₀ =', autocomplete: 'off' });
    const el = h('div', {},
      h('p', { class: 'q' }, 'Für einen Algorithmus gilt ', formula(`f(n) = ${formatPoly(inst.terms)}`), '. Welche Komplexitätsklasse hat er in O-Notation? Beweise deine Antwort mit c > 0 und n₀ ≥ 1.'),
      h('div', { class: 'row' }, ...btns),
      h('p', { class: 'hint' }, 'Zeige f(n) ≤ c · g(n) für alle n ≥ n₀:'),
      h('div', { class: 'row' }, iC, iN0)
    );
    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade() {
        const res = check(inst, { cls: chosen, c: iC.value, n0: iN0.value });
        iC.classList.toggle('ok', res.parts[1].ok); iC.classList.toggle('no', !res.parts[1].ok);
        iN0.classList.toggle('ok', res.parts[1].ok); iN0.classList.toggle('no', !res.parts[1].ok);
        return res;
      },
    };
  }

  if (inst.type === 'growth') {
    const iN = h('input', { class: 't short', inputmode: 'numeric', placeholder: 'n_max =', autocomplete: 'off' });
    const el = h('div', {},
      h('p', { class: 'q' }, `Ein 1-GHz-Prozessor (10⁹ Ops/s) hat ${inst.timeLabel} Zeit (Budget: ${inst.budget.toExponential(1)} Arbeitsschritte). Bestimme die maximale Problemgröße n_max für `, formula(`f(n) = ${FN_LABEL[inst.fnId]}`), '.'),
      iN
    );
    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade() {
        const res = check(inst, { nMax: iN.value });
        iN.classList.toggle('ok', res.ok); iN.classList.toggle('no', !res.ok);
        return res;
      },
    };
  }

  if (inst.type === 'adt') {
    const ta = h('textarea', { spellcheck: 'false', placeholder: 'Eine Ausgabe pro Zeile, z. B.\n2\n1\nfalse' });
    const el = h('div', {},
      h('p', { class: 'q' }, 'Stack (LIFO: push, pop, top, isEmpty) und Queue (FIFO: enter, leave, front, isEmpty). Was gibt das Programm aus?'),
      codeView(inst.src || sol.src, { label: 'Adt.java' }),
      ta
    );
    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade() {
        const res = check(inst, { output: ta.value });
        ta.classList.toggle('ok', res.ok); ta.classList.toggle('no', !res.ok);
        return res;
      },
    };
  }

  if (inst.type === 'tree') {
    const mk = ph => h('input', { class: 't', placeholder: ph, autocomplete: 'off', autocapitalize: 'characters', style: 'margin:4px 0 8px' });
    const iRoot = mk('z. B. E');
    const iLeaf = mk('z. B. A D F I');
    const iPar = mk(`Elternknoten von ${inst.par}`);
    const iKids = mk(`Kindknoten von ${inst.kidsOf}`);
    const iPre = mk('Preorder (Wurzel, links, rechts)');
    const iIno = mk('Inorder (links, Wurzel, rechts)');
    const iPost = mk('Postorder (links, rechts, Wurzel)');
    const el = h('div', {},
      h('p', { class: 'q' }, 'Gegeben ist der folgende Binärbaum:'),
      treeView(inst.tree, { maxWidth: 480 }),
      h('div', { class: 'hint' }, 'a) Wurzel (0,5 P.)'), iRoot,
      h('div', { class: 'hint' }, 'b) Blätter (2 P.)'), iLeaf,
      h('div', { class: 'hint' }, `c) Elternknoten von ${inst.par} (0,5 P.)`), iPar,
      h('div', { class: 'hint' }, `d) Kindknoten von ${inst.kidsOf} (1 P.)`), iKids,
      h('div', { class: 'hint' }, 'e) Preorder (2 P.)'), iPre,
      h('div', { class: 'hint' }, 'e) Inorder (2 P.)'), iIno,
      h('div', { class: 'hint' }, 'e) Postorder (2 P.)'), iPost
    );
    const fields = [iRoot, iLeaf, iPar, iKids, iPre, iIno, iPost];
    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade() {
        const res = check(inst, { root: iRoot.value, leaves: iLeaf.value, par: iPar.value, kids: iKids.value, pre: iPre.value, ino: iIno.value, post: iPost.value });
        res.parts.forEach((p, idx) => {
          fields[idx].classList.toggle('ok', p.ok);
          fields[idx].classList.toggle('no', !p.ok);
        });
        return res;
      },
    };
  }

  if (inst.type === 't23') {
    const pad = createPad({ height: 220, label: '2-3-Suchbaum nach jedem Einfügen zeichnen', collapsed: false });
    padDisposables.push(pad);
    let selfScore = 0;
    const rateBtns = [0, 25, 50, 75, 100].map(pct => h('button', {
      class: 'btn sm', type: 'button',
      onclick: e => {
        selfScore = round1((pct / 100) * inst.pts);
        rateBtns.forEach(b => b.classList.remove('sel'));
        e.currentTarget.classList.add('sel');
      },
    }, `${pct}%`));
    const el = h('div', {},
      h('p', { class: 'q' }, `Füge in einen leeren 2-3-Suchbaum nacheinander (${inst.seq.join(', ')}) ein. Zeichne den Baum nach jedem Schritt (Überlauf → mittlerer Schlüssel nach oben).`),
      pad.el,
      h('div', { class: 'row' }, h('span', { class: 'hint' }, 'Nach Vergleich mit Lösung selbst bewerten:'), ...rateBtns)
    );
    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade: () => check(inst, { selfScore }),
    };
  }

  if (inst.type === 'graph') {
    const N = sol.nodes;
    const g = inst.graph;
    let directed = null;
    let weighted = null;
    let drawScore = 0;
    const mkRadio = (opts, onSet) => {
      const bs = opts.map(o => h('button', {
        class: 'btn sm', type: 'button',
        onclick: e => {
          onSet(o);
          bs.forEach(b => b.classList.remove('sel'));
          e.currentTarget.classList.add('sel');
        },
      }, o));
      return h('div', { class: 'row' }, ...bs);
    };
    const drawBtns = [0, 1, 2, 3, 4].map(k => h('button', {
      class: 'btn sm', type: 'button',
      onclick: e => {
        drawScore = k;
        drawBtns.forEach(b => b.classList.remove('sel'));
        e.currentTarget.classList.add('sel');
      },
    }, `${k} P.`));
    const pad = createPad({ height: 210, label: 'Graph zeichnen (Stift/Finger oder Papier)', collapsed: true });
    padDisposables.push(pad);

    const descText = inst.variant === 'mail'
      ? `E-Mail-Verkehr zwischen ${N.join(', ')}: ${g.edges.map(([a, b, w]) => `${a}→${b} (${w})`).join(', ')}.`
      : `Eisenbahnnetz zwischen ${N.join(', ')}: ${g.edges.map(([a, b, w]) => `${a}–${b} (${w} km)`).join(', ')}.`;

    let repEl;
    let matInputs = null;
    let listInputs = null;
    if (inst.variant === 'mail') {
      listInputs = N.map(() => h('input', { class: 't', placeholder: 'ausgehende Nachfolger, z. B. Beate, Daniela', autocomplete: 'off' }));
      repEl = h('div', {},
        h('p', { class: 'hint' }, 'b) Adjazenzliste (alphabetische Knoten; Gewichte nicht nötig):'),
        ...N.map((n, i) => h('div', { style: 'margin:4px 0' }, h('div', { class: 'mono small-line' }, `${n} →`), listInputs[i]))
      );
    } else {
      matInputs = N.map(() => N.map(() => h('input', { class: 'c', inputmode: 'numeric', maxlength: 3, autocomplete: 'off' })));
      repEl = h('div', {},
        h('p', { class: 'hint' }, 'b) Adjazenzmatrix (alphabetisch; keine Kante = 0):'),
        h('div', { class: 'tbl-scroll' },
          h('table', {},
            h('thead', {}, h('tr', {}, h('th', {}), ...N.map(n => h('th', {}, n)))),
            h('tbody', {}, N.map((n, r) => h('tr', {}, h('th', {}, n), ...matInputs[r].map(inp => h('td', {}, inp)))))
          )
        )
      );
    }

    const el = h('div', {},
      h('p', { class: 'q' }, descText),
      h('div', { class: 'hint' }, 'a) Eigenschaften:'),
      mkRadio(['gerichtet', 'ungerichtet'], v => { directed = v; }),
      mkRadio(['gewichtet', 'ungewichtet'], v => { weighted = v; }),
      pad.el,
      h('div', { class: 'row' }, h('span', { class: 'hint' }, 'Zeichnung selbst bewerten:'), ...drawBtns),
      repEl
    );

    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade() {
        const res = check(inst, {
          directed,
          weighted,
          drawScore,
          matrix: matInputs ? matInputs.map(r => r.map(x => x.value)) : undefined,
          list: listInputs ? listInputs.map(x => x.value) : undefined,
        });
        if (matInputs && res.parts[3]?.cellOk) {
          res.parts[3].cellOk.forEach((rf, r) => rf.forEach((ok, c) => {
            matInputs[r][c].classList.remove('ok', 'no');
            matInputs[r][c].classList.add(ok ? 'ok' : 'no');
          }));
        }
        return res;
      },
    };
  }

  if (inst.type === 'dijkstra') {
    const rows = protocolRows(inst.graph, sol.steps);
    const form = stepForm(rows);
    const iPath = h('input', { class: 't', placeholder: 'z. B. s b c t', 'aria-label': 'Kürzester Weg', autocomplete: 'off', autocapitalize: 'off' });
    const iLen = h('input', { class: 't short', inputmode: 'numeric', placeholder: 'Länge', 'aria-label': 'Länge', autocomplete: 'off' });
    const el = h('div', {},
      h('p', { class: 'q' }, 'Bestimme den kürzesten Weg von s nach t mit dem Dijkstra-Algorithmus. Schreibe alle Schritte auf, so wie in der Vorlesung.'),
      graphView(inst.graph, POS_DIJKSTRA, { W: 420, H: 240 }),
      form.el,
      h('div', { class: 'row' },
        h('div', { style: 'flex:1 1 200px' }, h('div', { class: 'hint' }, 'Kürzester Weg:'), iPath),
        h('div', {}, h('div', { class: 'hint' }, 'Länge:'), iLen)
      )
    );
    return {
      el,
      dispose,
      solution: () => { const R = rounds(inst.graph); return h('div', { class: 'sol' }, graphView(inst.graph, POS_DIJKSTRA, { W: 420, H: 240, highlightEdges: sol.pathEdges, doneNodes: sol.path }), paper(R, R.list.length, -1), h('p', {}, h('b', {}, `Kürzester Weg: ${sol.path.join(' → ')}, Länge ${sol.distance}`))); },
      grade() {
        const res = check(inst, { ...form.result(), path: iPath.value, distance: iLen.value });
        iPath.classList.toggle('ok', res.parts[1].ok); iPath.classList.toggle('no', !res.parts[1].ok);
        iLen.classList.toggle('ok', res.parts[2].ok); iLen.classList.toggle('no', !res.parts[2].ok);
        return res;
      },
    };
  }

  if (inst.type === 'code') {
    const c = sol;
    const ta = h('textarea', { spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', placeholder: '// Java-Methode hier ergänzen' });
    const el = h('div', {},
      h('p', { class: 'q' }, c.q),
      codeView(c.skel, { label: c.title }),
      ta,
      h('p', { class: 'hint' }, 'Automatische Baustein-Prüfung (Schätzung). Vergleiche anschließend Zeile für Zeile mit der Musterlösung.')
    );
    return {
      el,
      dispose,
      solution: () => renderSolution(inst),
      grade() {
        const res = check(inst, { code: ta.value });
        ta.classList.toggle('ok', res.ok); ta.classList.toggle('no', !res.ok);
        return res;
      },
    };
  }

  return { el: h('div', {}, 'Unbekannter Typ'), dispose, solution: () => h('div'), grade: () => ({ ok: false, got: 0, max: 0, detail: [] }) };
}

/* ==================== VERSTEHEN (animated stepwise worked example) ==================== */

export function createWorkedExample(inst) {
  const sol = solve(inst);
  let frames = [];

  if (inst.type === 'sort') {
    frames.push({
      title: 'Startzustand',
      why: `Wir sortieren (${inst.arr.join(', ')}) mit ${ALGO_NAME[inst.algo]} ${inst.desc ? 'absteigend' : 'aufsteigend'}.`,
      node: arrayView(inst.arr),
    });
    sol.steps.forEach(s => {
      frames.push({
        title: `Iteration ${s.iter}`,
        why: s.why,
        node: arrayView(s.a, { sortedRange: s.sortedRange, swapIndices: s.swapIndices || [], activeIndices: s.activeIndices || [], pointers: s.pointers || {} }),
      });
    });
  } else if (inst.type === 'quicksort') {
    frames.push({ title: 'Start', why: `QuickSort.java teilt das Feld mit Pivot = array[(l+r)/2] und zwei Zeigern i, j.`, node: arrayView(inst.arr) });
    sol.calls.forEach((c, idx) => {
      frames.push({
        title: `Aufruf ${idx + 1}: quickSort(${c.l}, ${c.r})`,
        why: c.why,
        node: arrayView(c.afterFull, { sortedRange: [c.l, c.r], pivotIndex: c.pivotIdx, pointers: { j: c.endJ, i: c.endI } }),
      });
    });
  } else if (inst.type === 'search') {
    sol.steps.forEach(s => {
      frames.push({
        title: `Schritt ${s.iter}`,
        why: s.why,
        node: arrayView(inst.arr, {
          activeIndices: inst.mode === 'seq' ? [s.i] : [s.m],
          sortedRange: inst.mode === 'bin' ? [s.u, s.o] : null,
          pointers: inst.mode === 'seq' ? { i: s.i } : { u: s.u, m: s.m, o: s.o },
        }),
      });
    });
  } else if (inst.type === 'bigO') {
    sol.steps.forEach((s, i) => {
      frames.push({ title: `Schritt ${i + 1}: ${s.label}`, why: s.why, node: h('div', { class: 'card' }, formula(`f(n) = ${formatPoly(inst.terms)} ∈ ${sol.cls}`)) });
    });
  } else if (inst.type === 'adt') {
    sol.steps.forEach(s => {
      frames.push({
        title: `Zeile ${s.lineNo}: ${s.code}`,
        why: s.why,
        node: h('div', {},
          codeView(sol.src, { highlightLines: [s.lineNo] }),
          h('div', { class: 'row mono' },
            h('span', { class: 'tag a' }, `Stack: [${s.stack.join(', ')}]`),
            h('span', { class: 'tag p' }, `Queue: [${s.queue.join(', ')}]`),
            s.out != null ? h('span', { class: 'tag d' }, `Ausgabe: ${s.out}`) : null
          )
        ),
      });
    });
  } else if (inst.type === 'tree') {
    sol.preSteps.forEach((s, i) => {
      frames.push({
        title: `Preorder ${i + 1}/${sol.preSteps.length}`,
        why: s.why,
        node: h('div', {}, treeView(inst.tree, { highlight: s.node, visited: s.visited }), h('div', { class: 'mono' }, `Ausgabe: ${s.visited.join(' ')}`)),
      });
    });
    sol.inoSteps.forEach((s, i) => {
      frames.push({
        title: `Inorder ${i + 1}/${sol.inoSteps.length}`,
        why: s.why,
        node: h('div', {}, treeView(inst.tree, { highlight: s.node, visited: s.visited }), h('div', { class: 'mono' }, `Ausgabe: ${s.visited.join(' ')}`)),
      });
    });
  } else if (inst.type === 't23') {
    sol.steps.forEach((s, i) => {
      frames.push({ title: `Einfügen ${i + 1}/${sol.steps.length}: ${s.key}`, why: s.why, node: tree23View(s.tree) });
    });
  } else if (inst.type === 'dijkstra') {
    const N = inst.graph.nodes;
    const showD = v => (v === Infinity ? '∞' : String(v));
    sol.steps.forEach(st => {
      frames.push({
        title: `Schritt ${st.step}: wähle ${st.u}`,
        why: st.why,
        node: h('div', {},
          graphView(inst.graph, POS_DIJKSTRA, { W: 420, H: 240, activeNode: st.u, doneNodes: N.filter(n => st.done[n]) }),
          stepTable(['u', ...N.map(n => `D(${n})`), 'Q'], [[h('b', {}, st.u), ...N.map(n => showD(st.d[n]) + (st.done[n] ? '✓' : '')), st.queue]])
        ),
      });
    });
  } else if (inst.type === 'code') {
    sol.steps.forEach((s, i) => {
      frames.push({
        title: `Baustein ${i + 1}/${sol.steps.length}: ${s.label}`,
        why: s.why,
        node: codeView(sol.model, { highlightLines: s.lines, label: sol.title }),
      });
    });
  } else {
    frames.push({ title: 'Beispiel-Lösung', why: 'Vergleiche jeden Teilschritt mit dem Rezept.', node: renderSolution(inst) });
  }

  let idx = 0;
  let timer = null;
  const stage = h('div', { class: 'step-panel' });
  const counter = h('span', { class: 'mono hint' });
  const playBtn = h('button', { class: 'btn sm primary', type: 'button' }, 'Abspielen');
  const prevBtn = h('button', { class: 'btn sm', type: 'button', onclick: () => { stop(); idx = Math.max(0, idx - 1); draw(); } }, '← Zurück');
  const nextBtn = h('button', { class: 'btn sm', type: 'button', onclick: () => { stop(); idx = Math.min(frames.length - 1, idx + 1); draw(); } }, 'Weiter →');

  const stop = () => {
    if (timer) { clearInterval(timer); timer = null; }
    playBtn.textContent = 'Abspielen';
  };

  playBtn.addEventListener('click', () => {
    if (timer) { stop(); return; }
    if (idx >= frames.length - 1) idx = 0;
    playBtn.textContent = 'Pause';
    draw();
    timer = setInterval(() => {
      if (idx >= frames.length - 1) { stop(); return; }
      idx++;
      draw();
    }, 1800);
  });

  const draw = () => {
    const f = frames[idx];
    counter.textContent = `Schritt ${idx + 1} / ${frames.length}`;
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx === frames.length - 1;
    stage.replaceChildren(
      h('h3', {}, f.title),
      f.node,
      h('div', { class: 'step-why' }, h('b', {}, 'Warum: '), f.why)
    );
  };

  draw();
  return {
    el: h('div', {}, stage, h('div', { class: 'row' }, prevBtn, playBtn, nextBtn, counter)),
    dispose: stop,
  };
}

/* ==================== GEFÜHRT (student fills next step with instant feedback) ==================== */

export function createGuidedWidget(inst) {
  const sol = solve(inst);
  const wrap = h('div', { class: 'step-panel' });
  let stepIdx = 0;

  if (inst.type === 'sort') {
    const draw = () => {
      if (stepIdx >= sol.steps.length) {
        wrap.replaceChildren(h('div', { class: 'ok-t mono' }, '✓ Alle Iterationen geschafft. Jetzt kannst du es allein versuchen.'));
        return;
      }
      const s = sol.steps[stepIdx];
      const prevArr = stepIdx === 0 ? inst.arr : sol.steps[stepIdx - 1].a;
      const inps = inst.arr.map(() => h('input', { class: 'c', inputmode: 'numeric', maxlength: 2, autocomplete: 'off' }));
      inps.forEach((inp, i) => inp.addEventListener('input', () => { if (inp.value.length >= 1 && inps[i + 1]) inps[i + 1].focus(); }));
      const fb = h('div');
      wrap.replaceChildren(
        h('h3', {}, `Geführt · ${ALGO_NAME[inst.algo]} (${inst.desc ? 'absteigend' : 'aufsteigend'}) · Iteration ${s.iter} / ${sol.steps.length}`),
        arrayView(prevArr, { caption: 'Zustand davor:', sortedRange: stepIdx === 0 ? null : sol.steps[stepIdx - 1].sortedRange }),
        h('p', { class: 'hint' }, `Gib das Feld NACH Iteration ${s.iter} ein:`),
        h('div', { class: 'row' }, ...inps),
        h('div', { class: 'row' },
          h('button', {
            class: 'btn primary sm', type: 'button',
            onclick: () => {
              let firstBad = -1;
              inps.forEach((inp, i) => {
                const ok = inp.value.trim() !== '' && Number(inp.value) === s.a[i];
                inp.classList.toggle('ok', ok); inp.classList.toggle('no', !ok);
                if (!ok && firstBad === -1) firstBad = i;
              });
              if (firstBad === -1) {
                fb.replaceChildren(h('div', { class: 'fb-box ok' }, h('b', {}, '✓ Richtig! '), s.why));
                setTimeout(() => { stepIdx++; draw(); }, 700);
              } else {
                fb.replaceChildren(h('div', { class: 'fb-box bad' },
                  h('div', { class: 'fb-first' }, `Erster Fehler an Index ${firstBad}: erwartet ${s.a[firstBad]}.`),
                  h('div', { class: 'fb-why' }, s.why)
                ));
              }
            },
          }, 'Schritt prüfen'),
          h('button', { class: 'btn sm ghost', type: 'button', onclick: () => { inps.forEach((inp, i) => { inp.value = String(s.a[i]); }); } }, 'Lösung eintragen')
        ),
        fb
      );
    };
    draw();
    return { el: wrap, dispose() {} };
  }

  if (inst.type === 'dijkstra') {
    const N = inst.graph.nodes;
    const draw = () => {
      if (stepIdx >= sol.steps.length) {
        wrap.replaceChildren(h('div', { class: 'ok-t mono' }, `✓ Geschafft! Kürzester Pfad: ${sol.path.join(' → ')}, Länge ${sol.distance}.`));
        return;
      }
      const st = sol.steps[stepIdx];
      const prevDone = stepIdx === 0 ? {} : sol.steps[stepIdx - 1].done;
      const prevD = stepIdx === 0 ? Object.fromEntries(N.map(n => [n, n === 's' ? 0 : Infinity])) : sol.steps[stepIdx - 1].d;
      const fb = h('div');
      const rem = N.filter(n => !prevDone[n] && prevD[n] < Infinity);
      wrap.replaceChildren(
        h('h3', {}, `Geführt · Dijkstra Schritt ${st.step} / ${sol.steps.length}`),
        graphView(inst.graph, POS_DIJKSTRA, { W: 420, H: 240, doneNodes: N.filter(n => prevDone[n]) }),
        stepTable(['Knoten', ...N], [['aktuell D', ...N.map(n => (prevD[n] === Infinity ? '∞' : String(prevD[n])) + (prevDone[n] ? '✓' : ''))]]),
        h('p', { class: 'hint' }, 'Welcher offene Knoten hat jetzt das kleinste vorläufige D?'),
        h('div', { class: 'row' }, ...rem.map(n => h('button', {
          class: 'btn sm', type: 'button',
          onclick: () => {
            if (n === st.u) {
              fb.replaceChildren(h('div', { class: 'fb-box ok' }, h('b', {}, '✓ Richtig! '), st.why));
              setTimeout(() => { stepIdx++; draw(); }, 900);
            } else {
              fb.replaceChildren(h('div', { class: 'fb-box bad' },
                h('div', { class: 'fb-first' }, `${n} (D=${prevD[n]}) ist nicht minimal.`),
                h('div', { class: 'fb-misc' }, `Richtig wäre ${st.u} mit D=${prevD[st.u]}. Immer das kleinste offene D wählen!`)
              ));
            }
          },
        }, n))),
        fb
      );
    };
    draw();
    return { el: wrap, dispose() {} };
  }

  // Generic guided wrapper for other types: shows immediate step-by-step hints around Solo input
  const inner = createTaskWidget(inst);
  const hintBox = h('div', { class: 'step-why' }, 'Löse die Aufgabe Schritt für Schritt. Wenn du hängst, hol dir unten einen Hinweis.');
  let hintIdx = 0;
  const hints = sol.steps
    ? sol.steps.map(s => (s.label ? s.label + ': ' : '') + (s.why || ''))
    : [
        ...(inst.type === 'tree' ? ['Die Wurzel ist der oberste Knoten. Blätter sind alle Knoten, unter denen nichts mehr hängt.', 'Preorder: Knoten aufschreiben, dann den ganzen linken Teil, dann den ganzen rechten Teil.', 'Inorder: ganz nach links unten gehen und dort anfangen. Links, Knoten, rechts.', 'Postorder: Ein Knoten kommt erst, wenn links und rechts von ihm alles aufgeschrieben ist. Die Wurzel steht ganz am Ende.'] : [
        inst.type === 'graph' ? 'Bahnstrecken gelten in beide Richtungen: ungerichtet, jede Zahl steht zweimal in der Matrix. E-Mails haben eine Richtung: gerichtet, in der Liste stehen nur die Ziele.' :
        inst.type === 'growth' ? `Setze f(n) ≤ ${inst.budget?.toExponential?.(1) ?? ''} und löse nach n auf.` :
        'Nutze die Struktur aus der Vorlesung.',
        ]),
      ];
  const fb = h('div');
  wrap.replaceChildren(
    hintBox,
    inner.el,
    h('div', { class: 'row' },
      h('button', {
        class: 'btn sm primary', type: 'button',
        onclick: () => fb.replaceChildren(renderFeedback(inner.grade())),
      }, 'Prüfen'),
      h('button', {
        class: 'btn sm', type: 'button',
        onclick: () => {
          hintBox.textContent = `Hinweis ${hintIdx + 1}/${hints.length}: ${hints[hintIdx]}`;
          hintIdx = (hintIdx + 1) % hints.length;
        },
      }, 'Nächster Hinweis'),
      h('button', {
        class: 'btn sm ghost', type: 'button',
        onclick: () => fb.replaceChildren(inner.solution()),
      }, 'Musterlösung')
    ),
    fb
  );
  return { el: wrap, dispose: inner.dispose };
}

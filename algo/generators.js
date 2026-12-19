/**
 * Pure, seeded, DOM-free generators, step-by-step solvers, and diagnostic graders
 * for every calculable AlgoDat task type (matching Prof. Melcher's exact lecture variants).
 *
 * Exports:
 *   generate(type, seed, spec?) -> instance
 *   solve(instance)             -> { answer, steps: [{ label, why, state }], ... }
 *   check(instance, userAnswer) -> structured diagnostic feedback (first wrong step + why + misconception)
 *   CODE_TASKS, POS_DIJKSTRA, POS_RAIL, POS_MAIL, formatPoly, bigOLabel
 */
import { createRng, newSeed } from '../core/rng.js';
import {
  round1,
  normText,
  parseNumber,
  gradeNumber,
  gradeSet,
  gradeSequence,
  gradeTable,
  gradePartial,
  feedback,
} from '../core/grade.js';

export const POS_DIJKSTRA = { s: [82, 185], a: [92, 54], b: [215, 108], c: [315, 185], t: [348, 48] };
export const POS_RAIL = { A: [68, 52], B: [68, 192], C: [220, 192], D: [200, 52], E: [348, 122] };
export const POS_MAIL = { Alexander: [68, 52], Beate: [68, 192], Christian: [215, 192], Daniela: [215, 52], Elias: [348, 122] };

/* ==================== 1. SORTING (Selection, Insertion, Bubble) ==================== */

export function selectionTrace(arr, desc = false) {
  const a = arr.slice();
  const steps = [];
  for (let i = 0; i < a.length - 1; i++) {
    let m = i;
    for (let j = i + 1; j < a.length; j++) {
      if (desc ? a[j] > a[m] : a[j] < a[m]) m = j;
    }
    const vI = a[i];
    const vM = a[m];
    [a[i], a[m]] = [a[m], a[i]];
    const why = m === i
      ? `Position ${i} enthält mit ${vI} bereits das ${desc ? 'Maximum' : 'Minimum'} im Restfeld (${i}..${a.length - 1}) — kein echter Tausch nötig.`
      : `Im unsortierten Teil (${i}..${a.length - 1}) ist ${vM} (Index ${m}) das ${desc ? 'Maximum' : 'Minimum'} und wird mit Position ${i} (Wert ${vI}) getauscht.`;
    steps.push({
      iter: i + 1,
      a: a.slice(),
      sortedRange: [0, i],
      swapIndices: m === i ? [] : [i, m],
      pointers: { i, [desc ? 'max' : 'min']: m },
      why,
    });
  }
  return steps;
}

export function insertionTrace(arr, desc = false) {
  const a = arr.slice();
  const steps = [];
  for (let i = 1; i < a.length; i++) {
    const current = a[i];
    let j = i;
    let shifts = 0;
    while (j > 0 && (desc ? a[j - 1] < current : a[j - 1] > current)) {
      a[j] = a[j - 1];
      j--;
      shifts++;
    }
    a[j] = current;
    const why = shifts === 0
      ? `Der Wert ${current} (Index ${i}) ist schon ${desc ? 'kleiner oder gleich' : 'größer oder gleich'} seinem linken Nachbarn und bleibt an Index ${j}.`
      : `Der Wert ${current} wird links an Index ${j} eingefügt; ${shifts} Element${shifts === 1 ? '' : 'e'} im sortierten Teil werden nach rechts verschoben.`;
    steps.push({
      iter: i,
      a: a.slice(),
      sortedRange: [0, i],
      activeIndices: [j],
      pointers: { i, j },
      why,
    });
  }
  return steps;
}

/**
 * Exact BubbleSort.java from Prof. Melcher's lecture:
 * do { swapped = false; for i = 0..n-2 (or n-p-2 in sort2): if out of order swap, swapped = true; } while (swapped);
 */
export function bubbleTrace(arr, desc = false) {
  const a = arr.slice();
  const n = a.length;
  const steps = [];
  let pass = 0;
  let swapped;
  do {
    swapped = false;
    const swapCount = [];
    for (let i = 0; i < n - 1 - pass; i++) {
      if (desc ? a[i] < a[i + 1] : a[i] > a[i + 1]) {
        [a[i], a[i + 1]] = [a[i + 1], a[i]];
        swapped = true;
        swapCount.push(`${a[i + 1]}↔${a[i]}`);
      }
    }
    pass++;
    const sortedFrom = Math.max(0, n - pass);
    const why = swapped
      ? `Durchlauf ${pass}: benachbarte Paare verglichen (${swapCount.length} Tausch${swapCount.length === 1 ? '' : 'e'}); das ${desc ? 'Minimum' : 'Maximum'} des Restfelds wandert an Index ${n - pass}.`
      : `Durchlauf ${pass}: kein einziger Tausch mehr (swapped = false) — die do-while-Schleife bricht ab (wie in BubbleSort.java / Blatt 1).`;
    steps.push({
      iter: pass,
      a: a.slice(),
      sortedRange: [sortedFrom, n - 1],
      swapped,
      why,
    });
  } while (swapped);
  return steps;
}

/* ==================== 2. QUICKSORT (Hoare, QuickSort.java) ==================== */

export function quickSortTrace(arr) {
  const a = arr.slice();
  const calls = [];
  function qs(l, r, depth) {
    const before = a.slice(l, r + 1);
    const pivotIdx = Math.floor((l + r) / 2);
    const pivot = a[pivotIdx];
    let i = l;
    let j = r;
    const swaps = [];
    do {
      while (a[i] < pivot) i++;
      while (a[j] > pivot) j--;
      if (i < j) {
        swaps.push([i, j, a[i], a[j]]);
        [a[i], a[j]] = [a[j], a[i]];
      }
      if (i <= j) {
        i++;
        j--;
      }
    } while (i <= j);
    const afterFull = a.slice();
    const afterSlice = a.slice(l, r + 1);
    calls.push({
      l, r, depth, pivotIdx, pivot, before, afterSlice, afterFull,
      endI: i, endJ: j, swaps,
      subCalls: [
        ...(l < j ? [[l, j]] : []),
        ...(i < r ? [[i, r]] : []),
      ],
      why: `Aufruf quickSort(${l}, ${r}): Pivot ist F[(${l}+${r})/2] = F[${pivotIdx}] = ${pivot}. Nach ${swaps.length} Tausch${swaps.length === 1 ? '' : 'en'} kreuzen sich die Zeiger bei j=${j}, i=${i}; rekursive Teilaufrufe: ${[l < j ? `[${l},${j}]` : null, i < r ? `[${i},${r}]` : null].filter(Boolean).join(' und ') || 'keine'}.`,
    });
    if (l < j) qs(l, j, depth + 1);
    if (i < r) qs(i, r, depth + 1);
  }
  if (a.length > 0) qs(0, a.length - 1, 0);
  return { finalArr: a, calls };
}

/* ==================== 3. SEARCH (SeqSearch & BinarySearch) ==================== */

export function seqSearchTrace(arr, key) {
  const steps = [];
  let eqCount = 0;
  let ltCount = 0;
  let result = -1;
  for (let i = 0; i < arr.length; i++) {
    ltCount++; // i < array.length true
    eqCount++; // array[i] == key
    const hit = arr[i] === key;
    steps.push({
      iter: i + 1,
      i,
      val: arr[i],
      hit,
      why: hit
        ? `F[${i}] = ${arr[i]} entspricht key = ${key} → sofort Index ${i} zurückgeben.`
        : `F[${i}] = ${arr[i]} ≠ ${key} → weiter zum nächsten Index ${i + 1}.`,
    });
    if (hit) {
      result = i;
      break;
    }
  }
  if (result === -1) ltCount++; // terminating i < array.length false
  return { result, eqCount, ltCount, steps };
}

export function binSearchTrace(arr, key, desc = false) {
  const steps = [];
  let u = 0;
  let o = arr.length - 1;
  let eqCount = 0;
  let cmpCount = 0;
  let leCount = 0;
  let result = -1;
  while (u <= o) {
    leCount++; // u <= o true
    const m = Math.floor((u + o) / 2);
    eqCount++;
    if (arr[m] === key) {
      steps.push({
        iter: steps.length + 1,
        u, o, m, val: arr[m], nextAction: `Gefunden bei Index ${m}`,
        why: `Mitte m = ⌊(${u}+${o})/2⌋ = ${m}: F[${m}] = ${arr[m]} == ${key} → Index ${m} zurückgeben.`,
      });
      result = m;
      break;
    }
    cmpCount++;
    const goLeft = desc ? key > arr[m] : key < arr[m];
    const nextAction = goLeft ? `o = ${m - 1}` : `u = ${m + 1}`;
    steps.push({
      iter: steps.length + 1,
      u, o, m, val: arr[m], nextAction,
      why: goLeft
        ? `F[${m}] = ${arr[m]}: da das Feld ${desc ? 'absteigend' : 'aufsteigend'} sortiert ist und ${key} ${desc ? '>' : '<'} ${arr[m]}, suchen wir links weiter (${nextAction}).`
        : `F[${m}] = ${arr[m]}: da ${key} ${desc ? '<' : '>'} ${arr[m]}, suchen wir rechts weiter (${nextAction}).`,
    });
    if (goLeft) o = m - 1;
    else u = m + 1;
  }
  if (result === -1) leCount++; // terminating u <= o false
  return { result, eqCount, cmpCount, leCount, steps };
}

/* ==================== 4. BIG-O POLYNOMIALS ==================== */

export function formatPoly(terms) {
  const sup = e => (e === 2 ? '²' : e === 3 ? '³' : e === 4 ? '⁴' : `^${e}`);
  return terms.map(([c, e], idx) => {
    const absC = Math.abs(c);
    const sign = idx === 0 ? (c < 0 ? '−' : '') : (c > 0 ? ' + ' : ' − ');
    const coef = (absC === 1 && e > 0) ? '' : String(absC);
    const varPart = e === 0 ? '' : (e === 1 ? 'n' : `n${sup(e)}`);
    return sign + coef + varPart;
  }).join('');
}

export function bigOLabel(deg) {
  if (deg === 0) return 'O(1)';
  if (deg === 1) return 'O(n)';
  if (deg === 2) return 'O(n²)';
  if (deg === 3) return 'O(n³)';
  return `O(n^${deg})`;
}

export function evalPoly(terms, n) {
  return terms.reduce((s, [c, e]) => s + c * Math.pow(n, e), 0);
}

export function verifyBigOProof(terms, chosenClass, c, n0) {
  const deg = Math.max(...terms.map(t => t[1]));
  const expectedClass = bigOLabel(deg);
  const classOk = chosenClass === expectedClass;
  const leadCoef = terms.find(t => t[1] === deg)[0];
  let proofOk = false;
  let counterEx = null;

  if (Number.isFinite(c) && Number.isFinite(n0) && c > 0 && Number.isInteger(n0) && n0 >= 1) {
    // Asymptotic check: leading coefficient must satisfy c >= leadCoef
    if (c < leadCoef) {
      proofOk = false;
      counterEx = `Für sehr große n wächst f(n) wie ${leadCoef}·n^${deg}, aber c = ${c} < ${leadCoef}.`;
    } else {
      proofOk = true;
      for (let n = n0; n <= Math.max(n0 + 500, 4000); n++) {
        const fv = evalPoly(terms, n);
        const gv = c * Math.pow(n, deg);
        if (fv > gv + 1e-9) {
          proofOk = false;
          counterEx = `Gegenbeispiel bei n = ${n}: f(${n}) = ${fv} > ${c} · ${n}^${deg} = ${gv}.`;
          break;
        }
      }
    }
  }
  return { deg, expectedClass, classOk, proofOk, counterEx };
}

/* ==================== 5. GROWTH / n_max (Blatt 2, A9) ==================== */

export function solveNMax(fnId, opsBudget) {
  if (fnId === 'log2') {
    // log2(n) <= opsBudget -> n <= 2^opsBudget (symbolic if huge)
    return opsBudget <= 52 ? Math.pow(2, opsBudget) : `2^${opsBudget}`;
  }
  if (fnId === 'n') return opsBudget;
  if (fnId === 'nlog2n') {
    let lo = 1;
    let hi = opsBudget;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (mid * Math.log2(mid) <= opsBudget) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }
  if (fnId === 'n2') return Math.floor(Math.sqrt(opsBudget));
  if (fnId === 'n3') return Math.floor(Math.cbrt(opsBudget));
  if (fnId === '2n') return Math.floor(Math.log2(opsBudget));
  throw new Error('Unknown growth function: ' + fnId);
}

/* ==================== 6. ADT (Stack & Queue) ==================== */

export function traceAdt(ops) {
  const stack = [];
  const queue = [];
  const outputs = [];
  const lines = [
    'Stack<Integer> stack = new ListStack<Integer>();',
    'Queue<Integer> queue = new ListQueue<Integer>();',
  ];
  const steps = [];
  for (const [kind, op, val] of ops) {
    const isS = kind === 'S';
    const obj = isS ? 'stack' : 'queue';
    let code = '';
    let out = null;
    let why = '';
    if (op === 'push' || op === 'enter') {
      code = `${obj}.${op}(${val});`;
      (isS ? stack : queue).push(val);
      why = isS
        ? `push(${val}) legt ${val} oben auf den Stack (LIFO).`
        : `enter(${val}) hängt ${val} hinten an die Queue (FIFO).`;
    } else if (op === 'pop') {
      code = 'stack.pop();';
      const rm = stack.pop();
      why = `pop() entfernt das oberste Element (${rm}) vom Stack.`;
    } else if (op === 'leave') {
      code = 'queue.leave();';
      const rm = queue.shift();
      why = `leave() entfernt das vorderste Element (${rm}) aus der Queue.`;
    } else if (op === 'isEmpty') {
      code = `System.out.println(${obj}.isEmpty());`;
      out = String((isS ? stack : queue).length === 0);
      outputs.push(out);
      why = `${obj}.isEmpty() liefert ${out}, da ${isS ? 'der Stack' : 'die Queue'} ${(isS ? stack : queue).length} Element(e) enthält.`;
    } else if (op === 'top') {
      code = 'System.out.println(stack.top());';
      out = String(stack[stack.length - 1]);
      outputs.push(out);
      why = `top() gibt das zuletzt eingefügte (oberste) Element aus: ${out}.`;
    } else if (op === 'front') {
      code = 'System.out.println(queue.front());';
      out = String(queue[0]);
      outputs.push(out);
      why = `front() gibt das zuerst eingefügte (vorderste) Element aus: ${out}.`;
    }
    lines.push(code);
    steps.push({
      lineNo: lines.length,
      code,
      out,
      stack: stack.slice(),
      queue: queue.slice(),
      why,
    });
  }
  return { src: lines.join('\n'), outputs, steps };
}

/* ==================== 7. BINARY TREES ==================== */

export const preorder = t => (t ? [t.v, ...preorder(t.l), ...preorder(t.r)] : []);
export const inorder = t => (t ? [...inorder(t.l), t.v, ...inorder(t.r)] : []);
export const postorder = t => (t ? [...postorder(t.l), ...postorder(t.r), t.v] : []);

export function treeMeta(root) {
  const nodes = {};
  (function walk(n, parent) {
    if (!n) return;
    const kids = [n.l, n.r].filter(Boolean).map(x => x.v);
    nodes[n.v] = { parent, kids, isLeaf: kids.length === 0 };
    walk(n.l, n.v);
    walk(n.r, n.v);
  })(root, null);
  const keys = Object.keys(nodes);
  return {
    root: root.v,
    nodes,
    leaves: keys.filter(k => nodes[k].isLeaf).sort(),
    pre: preorder(root),
    ino: inorder(root),
    post: postorder(root),
  };
}

function traversalSteps(root, order) {
  const steps = [];
  const label = order === 'pre' ? 'Preorder' : (order === 'ino' ? 'Inorder' : 'Postorder');
  const visited = [];
  function walk(n) {
    if (!n) return;
    if (order === 'pre') {
      visited.push(n.v);
      steps.push({ node: n.v, visited: visited.slice(), why: `${label} (Wurzel zuerst): Knoten ${n.v} ausgeben, bevor seine Teilbäume besucht werden.` });
    }
    walk(n.l);
    if (order === 'ino') {
      visited.push(n.v);
      steps.push({ node: n.v, visited: visited.slice(), why: `${label} (Wurzel in der Mitte): linker Teilbaum fertig → ${n.v} ausgeben, danach rechts weiter.` });
    }
    walk(n.r);
    if (order === 'post') {
      visited.push(n.v);
      steps.push({ node: n.v, visited: visited.slice(), why: `${label} (Wurzel zuletzt): beide Teilbäume fertig → ${n.v} ausgeben.` });
    }
  }
  walk(root);
  return steps;
}

/* ==================== 8. 2-3 SEARCH TREE ==================== */

function clone23(n) {
  if (!n) return null;
  return { leaf: n.leaf, keys: n.keys.slice(), kids: (n.kids || []).map(clone23) };
}

export function t23Insert(root, k) {
  const splits = [];
  function split(n) {
    const mid = n.keys[1];
    splits.push(`Überlauf [${n.keys.join('|')}] → teile in [${n.keys[0]}] und [${n.keys[2]}], mittlerer Schlüssel ${mid} wandert nach oben.`);
    return {
      mid,
      l: { leaf: n.leaf, keys: [n.keys[0]], kids: n.leaf ? [] : n.kids.slice(0, 2) },
      r: { leaf: n.leaf, keys: [n.keys[2]], kids: n.leaf ? [] : n.kids.slice(2) },
    };
  }
  function ins(n) {
    if (n.leaf) {
      n.keys.push(k);
      n.keys.sort((a, b) => a - b);
      return n.keys.length > 2 ? split(n) : null;
    }
    let i = 0;
    while (i < n.keys.length && k > n.keys[i]) i++;
    const r = ins(n.kids[i]);
    if (r) {
      n.keys.splice(i, 0, r.mid);
      n.kids.splice(i, 1, r.l, r.r);
      return n.keys.length > 2 ? split(n) : null;
    }
    return null;
  }
  if (!root) {
    return { root: { leaf: true, keys: [k], kids: [] }, splits: [`Leerer Baum: ${k} wird neue Wurzel.`] };
  }
  const copy = clone23(root);
  const r = ins(copy);
  if (r) {
    splits.push(`Wurzel geteilt: neue Wurzel [${r.mid}] (Baumhöhe wächst um 1).`);
    return { root: { leaf: false, keys: [r.mid], kids: [r.l, r.r] }, splits };
  }
  return { root: copy, splits };
}

export function t23Levels(node) {
  const levels = [];
  (function w(n, d) {
    if (!n) return;
    (levels[d] = levels[d] || []).push('[' + n.keys.join('|') + ']');
    (n.kids || []).forEach(c => w(c, d + 1));
  })(node, 0);
  return levels.map(l => l.join('  ')).join('\n');
}

export function t23Trace(seq) {
  let root = null;
  return seq.map(k => {
    const res = t23Insert(root, k);
    root = res.root;
    return {
      key: k,
      tree: clone23(root),
      text: t23Levels(root),
      why: res.splits.length ? res.splits.join(' ') : `${k} wird direkt in das passende Blatt eingefügt (kein Überlauf, kein Split).`,
    };
  });
}

/* ==================== 9. GRAPHS (Matrix / List) ==================== */

export function buildAdjacencyMatrix(graph) {
  const N = graph.nodes.slice().sort();
  const idx = Object.fromEntries(N.map((n, i) => [n, i]));
  const mat = N.map(() => N.map(() => 0));
  for (const [a, b, w] of graph.edges) {
    const weight = graph.weighted === false ? 1 : (w ?? 1);
    mat[idx[a]][idx[b]] = weight;
    if (!graph.directed) mat[idx[b]][idx[a]] = weight;
  }
  return { nodes: N, matrix: mat };
}

export function buildAdjacencyList(graph) {
  const N = graph.nodes.slice().sort();
  const list = Object.fromEntries(N.map(n => [n, []]));
  for (const [a, b] of graph.edges) {
    list[a].push(b);
    if (!graph.directed) list[b].push(a);
  }
  for (const n of N) list[n].sort();
  return { nodes: N, list };
}

/* ==================== 10. DIJKSTRA ==================== */

export function dijkstraTrace(graph, start = 's', target = 't') {
  const nodes = graph.nodes.slice();
  const d = {};
  const prev = {};
  const done = {};
  nodes.forEach(n => { d[n] = Infinity; prev[n] = null; done[n] = false; });
  d[start] = 0;

  const steps = [];
  for (;;) {
    let u = null;
    for (const n of nodes) {
      if (!done[n] && d[n] < Infinity && (u === null || d[n] < d[u])) u = n;
    }
    if (u === null) break;
    done[u] = true;
    const relaxed = [];
    for (const [x, y, w] of graph.edges) {
      if (x === u && !done[y] && d[u] + w < d[y]) {
        const old = d[y];
        d[y] = d[u] + w;
        prev[y] = u;
        relaxed.push({ to: y, via: u, old, next: d[y], w });
      }
    }
    const queue = nodes.filter(n => !done[n]).map(n => `(${n}:${d[n] === Infinity ? '∞' : d[n]})`).join(', ');
    const why = relaxed.length
      ? `Wähle ${u} (kleinste vorläufige Distanz d=${d[u]}). Aktualisiert: ${relaxed.map(r => `D(${r.to}): ${r.old === Infinity ? '∞' : r.old} → ${r.next} über ${u}`).join(', ')}.`
      : `Wähle ${u} (kleinste vorläufige Distanz d=${d[u]}). Keine kürzeren Wege zu noch offenen Nachbarn gefunden.`;
    steps.push({
      step: steps.length + 1,
      u,
      d: { ...d },
      prev: { ...prev },
      done: { ...done },
      relaxed,
      queue: `<${queue}>`,
      why,
    });
  }

  const path = [];
  if (d[target] < Infinity) {
    let cur = target;
    while (cur) {
      path.unshift(cur);
      if (cur === start) break;
      cur = prev[cur];
    }
  }
  const pathEdges = [];
  for (let i = 0; i < path.length - 1; i++) pathEdges.push(`${path[i]}->${path[i + 1]}`);
  return { d, prev, path, pathEdges, distance: d[target], steps };
}

/* ==================== 11. CODE TASKS (DoubleLinkedList, BST, ArrayStack/Queue) ==================== */

export const CODE_TASKS = {
  getMax: {
    id: 'getMax',
    title: 'DoubleLinkedList.getMax()',
    origin: 'protocol',
    src: 'WS 2021/22 A3, WS 2025/26 A3',
    q: 'Ergänze die Methode getMax()! Sie soll in der doppelt verketteten Liste nach dem maximalen gespeicherten Wert suchen und ihn zurückgeben. Ist die Liste leer, soll stattdessen eine EmptyListException geworfen werden.',
    skel: `public class DoubleLinkedList {\n  private Node head;\n  private Node tail;\n  private class Node { private int value; private Node next; private Node previous; }\n  public int getMax() throws EmptyListException {\n    // dein Code\n  }\n}`,
    model: `public int getMax() throws EmptyListException {\n  if (head == null) {\n    throw new EmptyListException();\n  }\n  int max = head.value;\n  Node current = head.next;\n  while (current != null) {\n    if (current.value > max) {\n      max = current.value;\n    }\n    current = current.next;\n  }\n  return max;\n}`,
    steps: [
      { label: 'Sonderfall leere Liste', lines: [2, 3, 4], why: 'Bevor wir auf head.value zugreifen, muss head == null abgefangen werden, sonst droht eine NullPointerException.' },
      { label: 'Startwert setzen', lines: [5, 6], why: 'max wird mit head.value initialisiert (nicht mit 0, sonst versagt es bei negativen Zahlen!), current startet bei head.next.' },
      { label: 'Liste durchlaufen & vergleichen', lines: [7, 8, 9, 10, 11], why: 'Solange current != null ist, prüfen wir current.value > max und gehen mit current = current.next einen Knoten weiter.' },
      { label: 'Ergebnis zurückgeben', lines: [13], why: 'Nach dem Ende der Liste enthält max garantiert den größten gespeicherten Wert.' },
    ],
    must: [
      ['leere Liste prüfen (head == null)', 1.5, /head\s*==\s*null|tail\s*==\s*null|isEmpty|size\s*==\s*0/],
      ['EmptyListException werfen', 1.5, /throw\s+new\s+EmptyListException/],
      ['mit head.value initialisieren', 1.5, /head\.value|=\s*head/],
      ['Schleife über Knoten (while/for)', 1.5, /while|for/],
      ['weitergehen (.next)', 1, /\.next/],
      ['auf größer vergleichen (>)', 1, />/],
      ['return max / Ergebnis', 1, /return\s+\w+/],
    ],
  },
  getMin: {
    id: 'getMin',
    title: 'DoubleLinkedList.getMin()',
    origin: 'protocol',
    src: 'WS 2023/24 A3 (handschr. geändert von getMax)',
    q: 'Ergänze die Methode getMin()! Sie soll in der doppelt verketteten Liste nach dem minimalen gespeicherten Wert suchen und ihn zurückgeben. Ist die Liste leer, soll stattdessen eine EmptyListException geworfen werden.',
    skel: `public int getMin() throws EmptyListException {\n  // dein Code\n}`,
    model: `public int getMin() throws EmptyListException {\n  if (head == null) {\n    throw new EmptyListException();\n  }\n  int min = head.value;\n  Node current = head.next;\n  while (current != null) {\n    if (current.value < min) {\n      min = current.value;\n    }\n    current = current.next;\n  }\n  return min;\n}`,
    steps: [
      { label: 'Sonderfall leere Liste', lines: [2, 3, 4], why: 'Bei head == null existiert kein Minimum — EmptyListException werfen.' },
      { label: 'Startwert setzen', lines: [5, 6], why: 'min = head.value funktioniert auch für positive und negative Werte korrekt.' },
      { label: 'Schleife & Vergleich', lines: [7, 8, 9, 10, 11], why: 'Wenn current.value < min, aktualisieren wir min und rücken mit current = current.next vor.' },
      { label: 'Rückgabe', lines: [13], why: 'Am Listenende geben wir min zurück.' },
    ],
    must: [
      ['leere Liste prüfen (head == null)', 1.5, /head\s*==\s*null|tail\s*==\s*null|isEmpty|size\s*==\s*0/],
      ['EmptyListException werfen', 1.5, /throw\s+new\s+EmptyListException/],
      ['mit head.value initialisieren', 1.5, /head\.value|=\s*head/],
      ['Schleife (while/for)', 1.5, /while|for/],
      ['weitergehen (.next)', 1, /\.next/],
      ['auf kleiner vergleichen (<)', 1, /</],
      ['return', 1, /return\s+\w+/],
    ],
  },
  getInt: {
    id: 'getInt',
    title: 'DoubleLinkedList.getInt(int index)',
    origin: 'protocol',
    src: 'WS 2024/25 A5 (sinngemäß überliefert)',
    q: 'Implementiere getInt(int index) auf der doppelt verketteten Liste: gib den Wert an Position index zurück. Existiert an dieser Stelle kein Knoten (Liste leer, index < 0 oder zu groß), soll eine Exception geworfen werden.',
    skel: `public int getInt(int index) throws EmptyListException {\n  // dein Code\n}`,
    model: `public int getInt(int index) throws EmptyListException {\n  if (head == null || index < 0) {\n    throw new EmptyListException();\n  }\n  Node current = head;\n  for (int i = 0; i < index; i++) {\n    current = current.next;\n    if (current == null) {\n      throw new EmptyListException();\n    }\n  }\n  return current.value;\n}`,
    steps: [
      { label: 'Grenzfälle prüfen', lines: [2, 3, 4], why: 'Negative Indizes oder eine leere Liste haben keinen gültigen Knoten.' },
      { label: 'Bei head starten', lines: [5], why: 'Index 0 liegt direkt bei head.' },
      { label: 'index Schritte laufen', lines: [6, 7, 8, 9, 10, 11], why: 'In jedem Schritt prüfen wir nach current = current.next, ob wir das Listenende überschritten haben.' },
      { label: 'Wert zurückgeben', lines: [12], why: 'Nach genau index Schritten steht current am gesuchten Knoten.' },
    ],
    must: [
      ['leer/negativer Index prüfen', 1.5, /head\s*==\s*null|index\s*<\s*0/],
      ['Exception werfen', 1.5, /throw\s+new\s+\w*Exception/],
      ['bei head starten', 1, /=\s*head/],
      ['Schleife bis index', 2, /for|while/],
      ['.next weitergehen', 1, /\.next/],
      ['Ende (current == null) prüfen', 1, /==\s*null|!=\s*null/],
      ['return current.value', 1, /return\s+\w+\.value/],
    ],
  },
  bstMax: {
    id: 'bstMax',
    title: 'BinarySearchTree.getMax()',
    origin: 'altklausur',
    src: 'WS 2020/21 A4b',
    q: 'Ergänze getMax() im binären Suchbaum! Sie soll den maximalen Schlüssel zurückgeben bzw. eine EmptySearchTreeException werfen, wenn der Suchbaum leer ist.',
    skel: `public class BinarySearchTree {\n  private class TreeNode { private int key; private TreeNode leftChild; private TreeNode rightChild; }\n  private TreeNode root;\n  public int getMax() throws EmptySearchTreeException {\n    // dein Code\n  }\n}`,
    model: `public int getMax() throws EmptySearchTreeException {\n  if (root == null) {\n    throw new EmptySearchTreeException();\n  }\n  TreeNode current = root;\n  while (current.rightChild != null) {\n    current = current.rightChild;\n  }\n  return current.key;\n}`,
    steps: [
      { label: 'Leeren Baum prüfen', lines: [2, 3, 4], why: 'Ist root == null, gibt es keinen Knoten — EmptySearchTreeException werfen.' },
      { label: 'Bei root starten', lines: [5], why: 'Die Suche beginnt an der Wurzel des Suchbaums.' },
      { label: 'Immer nach rechts gehen', lines: [6, 7, 8], why: 'Im binären Suchbaum stehen größere Werte immer rechts; der rechteste Knoten trägt das Maximum.' },
      { label: 'Schlüssel zurückgeben', lines: [9], why: 'Sobald rightChild == null ist, ist current.key der größte Wert.' },
    ],
    must: [
      ['leeren Baum prüfen (root == null)', 2, /root\s*==\s*null/],
      ['EmptySearchTreeException werfen', 1.5, /throw\s+new\s+EmptySearchTreeException/],
      ['bei root starten', 1, /=\s*root/],
      ['nach rechts (rightChild)', 2, /rightChild/],
      ['Schleife oder Rekursion', 1.5, /while|for|getMax\(/],
      ['return current.key', 1, /return\s+\w+\.key|return\s+\w*[Kk]ey/],
    ],
  },
};

/* ==================== MAIN GENERATOR API ==================== */

function randomTree(rng, n = 9) {
  const letters = rng.shuffle('ABCDEFGHIJK'.split('')).slice(0, n);
  const root = { v: letters[0], l: null, r: null };
  const all = [root];
  for (let i = 1; i < n; i++) {
    for (;;) {
      const p = rng.pick(all);
      const side = rng.bool(0.5) ? 'l' : 'r';
      if (!p[side]) {
        p[side] = { v: letters[i], l: null, r: null };
        all.push(p[side]);
        break;
      }
    }
  }
  return root;
}

function randomRailGraph(rng) {
  const N = ['A', 'B', 'C', 'D', 'E'];
  const allPairs = [];
  for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) allPairs.push([N[i], N[j]]);
  for (;;) {
    const k = rng.int(5, 6);
    const edges = rng.shuffle(allPairs).slice(0, k).map(([a, b]) => [a, b, rng.int(2, 18) * 5]);
    const seen = new Set(['A']);
    for (let r = 0; r < N.length; r++) {
      for (const [a, b] of edges) {
        if (seen.has(a) || seen.has(b)) { seen.add(a); seen.add(b); }
      }
    }
    if (seen.size === N.length) return { nodes: N, edges, directed: false, weighted: true };
  }
}

function randomMailGraph(rng) {
  const N = ['Alexander', 'Beate', 'Christian', 'Daniela', 'Elias'];
  for (;;) {
    const edges = [];
    for (let i = 0; i < N.length; i++) {
      for (let j = 0; j < N.length; j++) {
        if (i !== j && rng.bool(0.36)) edges.push([N[i], N[j], rng.int(3, 30)]);
      }
    }
    if (edges.length >= 6 && edges.length <= 10) return { nodes: N, edges, directed: true, weighted: true };
  }
}

function randomDijkstraGraph(rng) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const edges = [
      ['s', 'a', rng.int(1, 4)],
      ['s', 'b', rng.int(2, 8)],
      ['s', 'c', rng.int(7, 14)],
      ['a', 'b', rng.int(1, 4)],
      ['b', 'c', rng.int(2, 6)],
      ['b', 't', rng.int(8, 14)],
      ['c', 't', rng.int(2, 6)],
    ];
    const g = { nodes: ['s', 'a', 'b', 'c', 't'], edges, directed: true, weighted: true };
    const tr = dijkstraTrace(g);
    // Ensure strict unique minimum at every choice step (no ambiguous ties)
    const uniqueEveryStep = tr.steps.every((st, idx) => {
      const prevDone = idx === 0 ? {} : tr.steps[idx - 1].done;
      const prevD = idx === 0 ? { s: 0, a: Infinity, b: Infinity, c: Infinity, t: Infinity } : tr.steps[idx - 1].d;
      const cands = g.nodes.filter(n => !prevDone[n] && prevD[n] < Infinity).map(n => prevD[n]);
      return new Set(cands).size === cands.length;
    });
    if (uniqueEveryStep && tr.distance < Infinity) return g;
  }
  return { nodes: ['s', 'a', 'b', 'c', 't'], directed: true, weighted: true, edges: [['s', 'a', 2], ['s', 'b', 3], ['s', 'c', 9], ['a', 'b', 2], ['b', 'c', 5], ['b', 't', 10], ['c', 't', 4]] };
}

function randomAdtOps(rng) {
  const vals = rng.distinctInts(9, 1, 9);
  let k = 0;
  const ops = [];
  const genOne = (T, add, peek, rem) => {
    const buf = [];
    const nOps = rng.int(5, 7);
    for (let i = 0; i < nOps; i++) {
      const r = rng.next();
      if (buf.length === 0 || (buf.length < 3 && r < 0.42)) {
        const v = vals[k++ % vals.length];
        ops.push([T, add, v]);
        buf.push(v);
      } else if (r < 0.7) {
        ops.push([T, peek]);
      } else if (r < 0.88) {
        ops.push([T, rem]);
        if (T === 'S') buf.pop(); else buf.shift();
      } else {
        ops.push([T, 'isEmpty']);
      }
    }
    if (!ops.some(o => o[0] === T && (o[1] === peek || o[1] === 'isEmpty'))) {
      if (buf.length > 0) ops.push([T, peek]);
      else ops.push([T, 'isEmpty']);
    }
  };
  genOne('S', 'push', 'top', 'pop');
  genOne('Q', 'enter', 'front', 'leave');
  return ops;
}

/**
 * Generate a deterministic task instance for any supported type.
 */
export function generate(type, seed = newSeed(), spec = {}) {
  const rng = createRng(seed);
  const s = rng.seed;

  switch (type) {
    case 'sort': {
      const algo = spec.algo || rng.pick(['selection', 'insertion', 'bubble']);
      const desc = spec.desc != null ? spec.desc : rng.bool(0.4);
      const len = spec.arr ? spec.arr.length : (algo === 'bubble' ? 6 : 7);
      const arr = spec.arr ? spec.arr.slice() : rng.distinctInts(len, 1, 9);
      return { type, seed: s, pts: spec.pts ?? 6, algo, desc, arr };
    }
    case 'quicksort': {
      const arr = spec.arr ? spec.arr.slice() : rng.distinctInts(spec.len ?? 7, 1, 9);
      return { type, seed: s, pts: spec.pts ?? 6, arr };
    }
    case 'search': {
      const mode = spec.mode || rng.pick(['seq', 'bin']);
      const desc = spec.desc != null ? spec.desc : (mode === 'bin' ? rng.bool(0.35) : false);
      const base = spec.arr ? spec.arr.slice() : rng.distinctInts(8, 1, 18);
      const arr = mode === 'bin' ? base.sort((a, b) => (desc ? b - a : a - b)) : base;
      const present = spec.key != null ? true : rng.bool(0.65);
      const key = spec.key != null
        ? spec.key
        : (present ? rng.pick(arr) : (() => { let v; do { v = rng.int(1, 20); } while (arr.includes(v)); return v; })());
      return { type, seed: s, pts: spec.pts ?? 5, mode, desc, arr, key };
    }
    case 'bigO': {
      let terms = spec.terms;
      if (!terms) {
        const deg = rng.pick([1, 2, 2, 3, 3]);
        terms = [[rng.int(2, 6), deg]];
        if (deg >= 2 && rng.bool(0.85)) {
          const midDeg = deg === 2 ? 1 : rng.pick([1, 2]);
          terms.push([rng.pick([-1, 1]) * rng.int(1, 5), midDeg]);
        }
        terms.push([rng.pick([-1, 1]) * rng.int(1, 6), 0]);
      }
      return { type, seed: s, pts: spec.pts ?? 5, terms };
    }
    case 'growth': {
      const opsPerSec = spec.opsPerSec ?? 1e9;
      const seconds = spec.seconds ?? rng.pick([10, 60, 3600]);
      const fnId = spec.fnId || rng.pick(['n', 'nlog2n', 'n2', 'n3', '2n']);
      const label = seconds === 10 ? '10 Sekunden' : (seconds === 60 ? '1 Minute' : '1 Stunde');
      return { type, seed: s, pts: spec.pts ?? 4, fnId, opsPerSec, seconds, budget: opsPerSec * seconds, timeLabel: label };
    }
    case 'adt': {
      const ops = spec.ops || randomAdtOps(rng);
      return { type, seed: s, pts: spec.pts ?? 7, ops };
    }
    case 'tree': {
      const tree = spec.tree || randomTree(rng, 9);
      const meta = treeMeta(tree);
      const par = spec.par || rng.pick(Object.keys(meta.nodes).filter(k => meta.nodes[k].parent));
      const kidsOf = spec.kidsOf || rng.pick(Object.keys(meta.nodes).filter(k => meta.nodes[k].kids.length > 0));
      return { type, seed: s, pts: spec.pts ?? 10, tree, par, kidsOf };
    }
    case 't23': {
      const seq = spec.seq ? spec.seq.slice() : rng.distinctInts(5, 1, 9);
      return { type, seed: s, pts: spec.pts ?? 6, seq };
    }
    case 'graph': {
      const variant = spec.variant || (rng.bool(0.45) ? 'mail' : 'rail');
      const graph = spec.graph || (variant === 'mail' ? randomMailGraph(rng) : randomRailGraph(rng));
      return { type, seed: s, pts: spec.pts ?? 10, variant, graph };
    }
    case 'dijkstra': {
      const graph = spec.graph || randomDijkstraGraph(rng);
      return { type, seed: s, pts: spec.pts ?? 20, graph, start: 's', target: 't' };
    }
    case 'code': {
      const id = spec.id || rng.pick(Object.keys(CODE_TASKS));
      return { type, seed: s, pts: spec.pts ?? 9, id };
    }
    default:
      throw new Error(`Unknown generator type: ${type}`);
  }
}

/**
 * Solve an instance with full step-by-step explanations.
 */
export function solve(inst) {
  switch (inst.type) {
    case 'sort': {
      const fn = inst.algo === 'selection' ? selectionTrace : (inst.algo === 'insertion' ? insertionTrace : bubbleTrace);
      const steps = fn(inst.arr, inst.desc);
      return { steps, finalArr: steps.length ? steps[steps.length - 1].a : inst.arr.slice() };
    }
    case 'quicksort':
      return quickSortTrace(inst.arr);
    case 'search':
      return inst.mode === 'seq'
        ? seqSearchTrace(inst.arr, inst.key)
        : binSearchTrace(inst.arr, inst.key, inst.desc);
    case 'bigO': {
      const deg = Math.max(...inst.terms.map(t => t[1]));
      const modelC = inst.terms.reduce((s, [c]) => s + (c > 0 ? c : 0), 0);
      const modelCAll = inst.terms.reduce((s, [c]) => s + Math.abs(c), 0);
      const c = Math.max(1, modelC);
      const cls = bigOLabel(deg);
      const steps = [
        { label: 'Dominierenden Term ablesen', why: `Der höchste Exponent in f(n) = ${formatPoly(inst.terms)} ist ${deg}, also ist die Komplexitätsklasse ${cls}.` },
        { label: 'Negative Terme abschätzen', why: `Für n ≥ 1 können negative Terme weggelassen werden — die rechte Seite wird dadurch größer oder gleich.` },
        { label: 'Alle Potenzen nach oben abschätzen', why: `Da n^k ≤ n^${deg} für n ≥ 1 gilt, ersetzen wir alle niedrigeren Potenzen durch n^${deg} und addieren die positiven Koeffizienten: c = ${c}.` },
        { label: 'Probe', why: `Mit c = ${c} und n₀ = 1 gilt f(1) = ${evalPoly(inst.terms, 1)} ≤ ${c}·1 = ${c} (auch c = ${modelCAll} ist korrekt).` },
      ];
      return { deg, cls, c, cAll: modelCAll, n0: 1, steps };
    }
    case 'growth': {
      const nMax = solveNMax(inst.fnId, inst.budget);
      return { nMax, steps: [{ label: 'Rechenbudget', why: `${inst.timeLabel} × ${inst.opsPerSec.toExponential(0)} Ops/s = ${inst.budget.toExponential(1)} Arbeitsschritte. Gesucht: größtes n mit f(n) ≤ ${inst.budget.toExponential(1)}.` }] };
    }
    case 'adt':
      return traceAdt(inst.ops);
    case 'tree': {
      const meta = treeMeta(inst.tree);
      return {
        ...meta,
        parAns: meta.nodes[inst.par].parent,
        kidsAns: meta.nodes[inst.kidsOf].kids.slice().sort(),
        preSteps: traversalSteps(inst.tree, 'pre'),
        inoSteps: traversalSteps(inst.tree, 'ino'),
        postSteps: traversalSteps(inst.tree, 'post'),
      };
    }
    case 't23': {
      const steps = t23Trace(inst.seq);
      return { steps, finalText: steps[steps.length - 1].text };
    }
    case 'graph': {
      const mat = buildAdjacencyMatrix(inst.graph);
      const list = buildAdjacencyList(inst.graph);
      return {
        directed: inst.graph.directed,
        weighted: inst.graph.weighted !== false,
        nodes: mat.nodes,
        matrix: mat.matrix,
        list: list.list,
      };
    }
    case 'dijkstra':
      return dijkstraTrace(inst.graph, inst.start, inst.target);
    case 'code':
      return CODE_TASKS[inst.id];
    default:
      throw new Error(`Cannot solve type: ${inst.type}`);
  }
}

/**
 * Check a user answer and return structured diagnostic feedback
 * (partial points, FIRST wrong step, why it is wrong, typical misconception).
 */
export function check(inst, ans) {
  const sol = solve(inst);
  const pts = inst.pts;

  switch (inst.type) {
    case 'sort': {
      const expRows = sol.steps.map(s => s.a.map(String));
      const actRows = (ans.rows || []).map(row => row.map(x => String(x ?? '').trim()));
      const tbl = gradeTable(actRows, expRows, {
        max: pts,
        rowLabels: sol.steps.map(s => `Iteration ${s.iter}`),
        colLabels: inst.arr.map((_, i) => `Index ${i}`),
        cellEq: (a, b) => a !== '' && Number(a) === Number(b),
        rowPartial: true,
        misconception: inst.algo === 'selection'
          ? `SelectionSort tauscht pro Iteration das ${inst.desc ? 'Maximum' : 'Minimum'} aus dem Restfeld nach vorne — nicht benachbarte Paare.`
          : inst.algo === 'insertion'
            ? `InsertionSort schiebt das nächste Element an seine richtige Position im bereits sortierten linken Teil (Rest bleibt unangetastet).`
            : `BubbleSort tauscht benachbarte Paare; laut BubbleSort.java läuft do-while weiter, bis ein Durchlauf ohne Tausch endet.`,
      });
      return { ...tbl, cellOk: tbl.cellOk, okRows: tbl.okRows, totalRows: tbl.totalRows };
    }

    case 'quicksort': {
      const seq = gradeSequence(ans.finalArr || [], sol.finalArr.map(String), {
        max: round1(pts * 0.5),
        label: 'Sortiertes Endergebnis',
        misconception: 'Hoare-Partition mit Pivot = array[(l+r)/2]: erst i/j bewegen, bei i<j tauschen, bei i<=j beide weiterbewegen.',
      });
      const pivotsOk = gradeSequence(ans.pivots || [], sol.calls.map(c => String(c.pivot)), {
        max: round1(pts * 0.5),
        label: 'Pivot-Werte je Aufruf',
        misconception: 'In QuickSort.java gilt immer pivot = array[(l + r) / 2] (ganzzahlige Division).',
      });
      return gradePartial([
        { label: 'Pivot-Folge', ...pivotsOk },
        { label: 'End-Array', ...seq },
      ]);
    }

    case 'search': {
      const rRes = gradeNumber(ans.result, sol.result, {
        max: round1(pts * 0.5),
        label: 'Rückgabewert (Index oder -1)',
        misconception: 'Bei nicht gefundenem Schlüssel wird NO_KEY = -1 zurückgegeben; Indizes starten bei 0.',
      });
      const rEq = gradeNumber(ans.eqCount, sol.eqCount, {
        max: round1(pts * 0.5),
        label: 'Anzahl Gleichheitsvergleiche (==)',
        misconception: inst.mode === 'seq'
          ? 'SeqSearch prüft F[i] == key von i=0 an bis zum Treffer (bzw. n-mal bei Misserfolg).'
          : 'BinarySearch prüft pro Schleifendurchlauf genau einmal array[m] == key mit m = ⌊(u+o)/2⌋.',
      });
      return gradePartial([
        { label: 'Rückgabewert', ...rRes },
        { label: '== Vergleiche', ...rEq },
      ]);
    }

    case 'bigO': {
      const cVal = parseNumber(ans.c);
      const n0Val = parseNumber(ans.n0);
      const v = verifyBigOProof(inst.terms, ans.cls, cVal, n0Val);
      const clsPart = feedback(v.classOk, {
        got: v.classOk ? round1(pts * 0.4) : 0,
        max: round1(pts * 0.4),
        firstError: v.classOk ? null : 'Komplexitätsklasse',
        why: v.classOk ? '' : `Gewählt: ${ans.cls || 'nichts'}, richtig: ${v.expectedClass} (höchster Exponent ist ${v.deg}).`,
        misconception: 'Koeffizienten und kleinere Potenzen fallen in der O-Notation weg — nur der höchste Exponent zählt.',
      });
      const proofPart = feedback(v.classOk && v.proofOk, {
        got: (v.classOk && v.proofOk) ? round1(pts * 0.6) : 0,
        max: round1(pts * 0.6),
        firstError: (v.classOk && v.proofOk) ? null : 'Beweis (c, n₀)',
        why: v.counterEx || (!v.classOk ? 'Erst die richtige O-Klasse wählen.' : `Ungültige Konstanten (c=${ans.c || 'leer'}, n₀=${ans.n0 || 'leer'}). Gefordert: c > 0 und n₀ ∈ ℕ (≥ 1).`),
        misconception: 'c muss größer/gleich dem Leitkoeffizienten sein und f(n) ≤ c·g(n) für ALLE n ≥ n₀ erfüllen.',
      });
      return gradePartial([
        { label: 'O-Klasse', ...clsPart },
        { label: 'Beweis (c, n₀)', ...proofPart },
      ]);
    }

    case 'growth': {
      const numOk = typeof sol.nMax === 'number'
        ? gradeNumber(ans.nMax, sol.nMax, {
            relTol: 0.02,
            tol: 1,
            max: pts,
            label: 'n_max',
            misconception: 'Die Gleichung f(n) = Budget nach n auflösen und abrunden (floor).',
          })
        : feedback(normText(ans.nMax) === normText(sol.nMax), {
            got: normText(ans.nMax) === normText(sol.nMax) ? pts : 0,
            max: pts,
            firstError: 'n_max',
            why: `Erwartet ${sol.nMax}.`,
          });
      return numOk;
    }

    case 'adt': {
      const act = String(ans.output ?? '').trim().split(/[\s,;]+/).filter(Boolean).map(x => x.toLowerCase());
      const res = gradeSequence(act, sol.outputs.map(x => x.toLowerCase()), {
        max: pts,
        label: 'Ausgabezeile',
        misconception: 'Stack = LIFO (top = zuletzt eingefügt, pop entfernt oben); Queue = FIFO (front = zuerst eingefügt, leave entfernt vorne).',
      });
      return res;
    }

    case 'tree': {
      const tok = s => String(s ?? '').toUpperCase().replace(/[^A-Z]/g, '').split('');
      const w = pts === 10
        ? { root: 0.5, leaf: 2, par: 0.5, kids: 1, pre: 2, ino: 2, post: 2 }
        : { root: 0.05 * pts, leaf: 0.15 * pts, par: 0.05 * pts, kids: 0.05 * pts, pre: 0.23 * pts, ino: 0.24 * pts, post: round1(pts - 0.77 * pts) };
      const rRoot = gradeSequence(tok(ans.root), [sol.root], { max: w.root, label: 'a) Wurzel', partial: false, misconception: 'Die Wurzel ist der einzige Knoten ohne Elternknoten (ganz oben).' });
      const rLeaf = gradeSet(tok(ans.leaves), sol.leaves, { max: w.leaf, label: 'b) Blätter', misconception: 'Blätter haben 0 Kinder (auch Knoten mit nur 1 Kind sind KEINE Blätter!).' });
      const rPar = gradeSequence(tok(ans.par), [sol.parAns], { max: w.par, label: `c) Eltern von ${inst.par}`, partial: false, misconception: 'Der Elternknoten liegt eine Ebene direkt über dem gefragten Knoten.' });
      const rKids = gradeSet(tok(ans.kids), sol.kidsAns, { max: w.kids, label: `d) Kinder von ${inst.kidsOf}`, misconception: 'Nur die direkten Nachfolger eine Ebene darunter sind Kindknoten.' });
      const rPre = gradeSequence(tok(ans.pre), sol.pre, { max: w.pre, label: 'e) Preorder', partial: false, misconception: 'Preorder = Wurzel, linker Teilbaum, rechter Teilbaum.' });
      const rIno = gradeSequence(tok(ans.ino), sol.ino, { max: w.ino, label: 'e) Inorder', partial: false, misconception: 'Inorder = linker Teilbaum, Wurzel, rechter Teilbaum (bei Suchbaum sortiert!).' });
      const rPost = gradeSequence(tok(ans.post), sol.post, { max: w.post, label: 'e) Postorder', partial: false, misconception: 'Postorder = linker Teilbaum, rechter Teilbaum, Wurzel.' });
      return gradePartial([
        { label: 'a) Wurzel', ...rRoot },
        { label: 'b) Blätter', ...rLeaf },
        { label: `c) Eltern(${inst.par})`, ...rPar },
        { label: `d) Kinder(${inst.kidsOf})`, ...rKids },
        { label: 'e) Preorder', ...rPre },
        { label: 'e) Inorder', ...rIno },
        { label: 'e) Postorder', ...rPost },
      ]);
    }

    case 't23': {
      const val = Number(ans.selfScore ?? 0);
      return feedback(val >= pts * 0.8, {
        got: round1(val),
        max: pts,
        firstError: val >= pts * 0.8 ? null : 'Selbstbewertung < 80%',
        why: val >= pts * 0.8 ? '' : 'Vergleiche deinen gezeichneten Baum Schritt für Schritt mit der SVG-Lösung.',
        misconception: 'Beim Überlauf (3 Schlüssel im Knoten) wandert immer der mittlere Schlüssel nach oben.',
        detail: [`Selbstbewertung: ${round1(val)} / ${pts} P.`],
        estimate: true,
      });
    }

    case 'graph': {
      const rDir = feedback(ans.directed === (sol.directed ? 'gerichtet' : 'ungerichtet'), {
        got: ans.directed === (sol.directed ? 'gerichtet' : 'ungerichtet') ? 1 : 0,
        max: 1,
        firstError: 'Gerichtet/Ungerichtet',
        why: `Der Graph ist ${sol.directed ? 'gerichtet (Pfeile haben eine Richtung)' : 'ungerichtet (Verbindung gilt in beide Richtungen)'}.`,
        misconception: 'E-Mail-Verkehr (von→an) ist gerichtet; Bahnnetz (zwischen A und B) ist ungerichtet.',
      });
      const rWt = feedback(ans.weighted === 'gewichtet', {
        got: ans.weighted === 'gewichtet' ? 1 : 0,
        max: 1,
        firstError: 'Gewichtet',
        why: 'Die Kanten tragen Zahlen (km bzw. Anzahl E-Mails) → gewichtet.',
      });
      const drawPts = Math.min(4, Math.max(0, Number(ans.drawScore ?? 0)));
      const rDraw = feedback(drawPts >= 3, {
        got: drawPts,
        max: 4,
        firstError: 'Zeichnung (Selbstbewertung)',
        why: `Selbst bewertet: ${drawPts} / 4 P.`,
        estimate: true,
      });

      let repPart;
      if (inst.variant === 'mail') {
        const expRows = sol.nodes.map(n => sol.list[n]);
        const actRows = sol.nodes.map((_, i) => String((ans.list || [])[i] ?? '').split(/[^A-Za-zÄÖÜäöüß]+/).filter(Boolean));
        let okRows = 0;
        let firstBad = null;
        for (let i = 0; i < sol.nodes.length; i++) {
          const checkRow = gradeSet(actRows[i], expRows[i], { max: 1, label: sol.nodes[i] });
          if (checkRow.ok) okRows++;
          else if (!firstBad) firstBad = `${sol.nodes[i]}: ${checkRow.why}`;
        }
        repPart = feedback(okRows === sol.nodes.length, {
          got: round1((okRows / sol.nodes.length) * 4),
          max: 4,
          firstError: firstBad ? `Adjazenzliste (${firstBad.split(':')[0]})` : null,
          why: firstBad || '',
          misconception: 'Bei gerichteten Graphen stehen nur ausgehende Nachfolger in der Zeile des Startknotens.',
        });
      } else {
        const expMat = sol.matrix.map(r => r.map(String));
        const actMat = (ans.matrix || []).map(r => r.map(v => String(v ?? '').trim()));
        const tbl = gradeTable(actMat, expMat, {
          max: 4,
          rowLabels: sol.nodes,
          colLabels: sol.nodes,
          cellEq: (a, b) => {
            const na = (a === '' || a === '-' || a === '0') ? 0 : Number(a);
            return na === Number(b) && (a !== '' || Number(b) === 0);
          },
          misconception: 'Ein ungerichteter Graph hat eine symmetrische Adjazenzmatrix: (i,j) = (j,i) = Kantengewicht.',
        });
        repPart = { ...tbl, cellOk: tbl.cellOk };
      }
      return gradePartial([
        { label: 'Eigenschaft: Richtung', ...rDir },
        { label: 'Eigenschaft: Gewichtung', ...rWt },
        { label: 'a) Zeichnung', ...rDraw, estimate: true },
        { label: inst.variant === 'mail' ? 'b) Adjazenzliste' : 'b) Adjazenzmatrix', ...repPart },
      ]);
    }

    case 'dijkstra': {
      const stepRatio = ans.complete ? Math.max(0, 1 - (ans.errs || 0) / Math.max(ans.picks || 1, 1)) : 0;
      const stepPts = round1(stepRatio * (pts * 0.7));
      const rSteps = feedback(ans.complete && (ans.errs || 0) === 0, {
        got: stepPts,
        max: round1(pts * 0.7),
        firstError: ans.firstErr || (ans.complete ? null : 'Tabelle unvollständig'),
        why: ans.complete ? `${ans.errs || 0} von ${ans.picks || 0} Einträgen falsch.` : 'Nicht alle erreichbaren Knoten festgelegt.',
        misconception: 'Immer den noch unbesuchten Knoten mit der kleinsten vorläufigen Distanz D wählen — danach ausgehende Kanten entspannen.',
      });
      const actPath = String(ans.path ?? '').toLowerCase().replace(/[^a-z]/g, '').split('');
      const rPath = gradeSequence(actPath, sol.path, {
        max: round1(pts * 0.15),
        label: 'Kürzester Pfad',
        partial: false,
        misconception: 'Den Pfad rückwärts über die Vorgänger pred(t) → … → s ablesen und umdrehen.',
      });
      const rLen = gradeNumber(ans.distance, sol.distance, {
        max: round1(pts * 0.15),
        label: 'Pfadlänge',
        misconception: 'Die Länge ist D(t) am Ende (= Summe der Kantengewichte auf dem Pfad).',
      });
      return gradePartial([
        { label: 'Zwischenschritte', ...rSteps },
        { label: 'Kürzester Pfad', ...rPath },
        { label: 'Pfadlänge', ...rLen },
      ]);
    }

    case 'code': {
      const text = String(ans.code ?? '');
      const totalW = sol.must.reduce((s, m) => s + m[1], 0);
      const parts = sol.must.map(([label, w, re]) => {
        const hit = re.test(text);
        const scaledW = round1((w / totalW) * pts);
        return {
          label,
          ...feedback(hit, {
            got: hit ? scaledW : 0,
            max: scaledW,
            firstError: hit ? null : label,
            why: hit ? '' : `Baustein nicht erkannt: ${label}.`,
            misconception: 'Prüfungsstil: 1) leer prüfen → Exception, 2) Startknoten setzen, 3) Schleife mit .next/.rightChild, 4) Rückgabe.',
            estimate: true,
          }),
        };
      });
      return gradePartial(parts);
    }

    default:
      throw new Error(`Cannot check type: ${inst.type}`);
  }
}

/**
 * AlgoDat v2 configuration & blueprint loader.
 * Preserves legacy localStorage key `algodat_v1`.
 */
export const EXAM_DATE = '2026-12-22T09:00:00+01:00';
export const STORAGE_KEY = 'algodat_v1';
export const DURATION_MIN = 60;
export const TOTAL_PTS = 60;

export const NAV = [
  { id: 'home', label: 'Start & Plan', short: 'Start' },
  { id: 'loop', label: 'Lern-Schleife', short: 'Lernen' },
  { id: 'mock', label: 'Probeklausur', short: 'Klausur' },
  { id: 'proto', label: 'Protokolle', short: 'Protok.' },
  { id: 'weak', label: 'Schwächen', short: 'Schwach' },
  { id: 'cheat', label: 'Spickzettel', short: 'Spickz.' },
];

export const MODE_LABELS = {
  diagnose: 'Diagnose',
  verstehen: 'Verstehen',
  gefuehrt: 'Geführt',
  solo: 'Solo',
  gemischt: 'Gemischt',
};

export const REAL_EXAMS = {
  ws2526: {
    label: 'WS 2025/26 (Original, Scan geprüft)',
    minutes: 60,
    totalPts: 60,
    tasks: [
      { title: 'Aufgabe 1 · SelectionSort (absteigend)', typeId: 'sort', pts: 6, spec: { algo: 'selection', arr: [2, 9, 5, 7, 8, 1, 3], desc: true } },
      { title: 'Aufgabe 2 · O-Notation (5n²+4n−3)', typeId: 'bigO', pts: 5, spec: { terms: [[5, 2], [4, 1], [-3, 0]] } },
      { title: 'Aufgabe 3 · DoubleLinkedList.getMax()', typeId: 'code', pts: 9, spec: { id: 'getMax' } },
      { title: 'Aufgabe 4 · Binärbaum & Traversierung', typeId: 'tree', pts: 10, spec: { tree: { v: 'E', l: { v: 'B', l: { v: 'A', l: null, r: null }, r: { v: 'C', l: null, r: { v: 'D', l: null, r: null } } }, r: { v: 'G', l: { v: 'F', l: null, r: null }, r: { v: 'H', l: null, r: { v: 'I', l: null, r: null } } } }, par: 'H', kidsOf: 'B' } },
      { title: 'Aufgabe 5 · Graph (Eisenbahnnetz)', typeId: 'graph', pts: 10, spec: { variant: 'rail', graph: { nodes: ['A', 'B', 'C', 'D', 'E'], directed: false, weighted: true, edges: [['A', 'D', 90], ['B', 'D', 30], ['C', 'D', 35], ['C', 'E', 50], ['D', 'E', 25]] } } },
      { title: 'Aufgabe 6 · Dijkstra', typeId: 'dijkstra', pts: 20, spec: { graph: { nodes: ['s', 'a', 'b', 'c', 't'], directed: true, weighted: true, edges: [['s', 'a', 2], ['s', 'b', 3], ['s', 'c', 9], ['a', 'b', 2], ['b', 'c', 5], ['b', 't', 10], ['c', 't', 4]] } } },
    ],
  },
  ws2425: {
    label: 'WS 2024/25 (Original, DOCX geprüft)',
    minutes: 60,
    totalPts: 60,
    tasks: [
      { title: 'Aufgabe 1 · InsertionSort (aufsteigend)', typeId: 'sort', pts: 6, spec: { algo: 'insertion', arr: [8, 5, 1, 9, 7, 3, 2], desc: false } },
      { title: 'Aufgabe 2 · O-Notation (4n³+2n²−5)', typeId: 'bigO', pts: 5, spec: { terms: [[4, 3], [2, 2], [-5, 0]] } },
      { title: 'Aufgabe 3 · Stack & Queue Ausgabe', typeId: 'adt', pts: 7, spec: { ops: [['S', 'push', 1], ['S', 'push', 2], ['S', 'top'], ['S', 'pop'], ['S', 'top'], ['S', 'isEmpty'], ['Q', 'enter', 1], ['Q', 'enter', 2], ['Q', 'front'], ['Q', 'leave'], ['Q', 'front'], ['Q', 'isEmpty'], ['Q', 'enter', 3], ['Q', 'front']] } },
      { title: 'Aufgabe 4a · Binärbaum Traversierung', typeId: 'tree', pts: 6, spec: { tree: { v: 'E', l: { v: 'C', l: { v: 'B', l: { v: 'A', l: null, r: null }, r: null }, r: { v: 'D', l: null, r: null } }, r: { v: 'H', l: { v: 'F', l: null, r: { v: 'G', l: null, r: null } }, r: { v: 'I', l: null, r: null } } }, par: 'C', kidsOf: 'H' } },
      { title: 'Aufgabe 4b · 2-3-Suchbaum (3,9,4,8,1)', typeId: 't23', pts: 6, spec: { seq: [3, 9, 4, 8, 1] } },
      { title: 'Aufgabe 5 · DoubleLinkedList.getInt(index)', typeId: 'code', pts: 10, spec: { id: 'getInt' } },
      { title: 'Aufgabe 6 · Dijkstra (s→c: 100*)', typeId: 'dijkstra', pts: 20, spec: { graph: { nodes: ['s', 'a', 'b', 'c', 't'], directed: true, weighted: true, edges: [['s', 'a', 2], ['s', 'b', 6], ['s', 'c', 100], ['a', 'b', 3], ['b', 'c', 4], ['b', 't', 11], ['c', 't', 5]] } } },
    ],
  },
};

/**
 * Exam facts per subject (source: this year's slides, course plan, the student, Modulhandbuch 03/24 p. 61).
 * share: part of the final grade in 180ths. BWL 1 split by ECTS (2+2+2), IT-Grundlagen 1 by the protocols (60 P. each count 50).
 */
export const SUBJECTS = [
  { id: 'algo', name: 'Algorithmen & Datenstrukturen', short: 'AlgoDat', date: '2026-12-22', minutes: 60, points: 60, who: 'Melcher', key: 'algodat_v1', ext: true, weight: '35 % der Note von Programmierung 1' },
  { id: 'marketing', name: 'Marketing', short: 'Marketing', date: '2027-01-04', minutes: 60, points: 30, who: 'Dr. Khan', key: 'marketing_v1', lang: 'en', share: 2, weight: 'Ein Drittel von BWL 1: 2 von 180 Punkten der Endnote',
    note: 'Laut Kursplan: 30 Punkte Klausur mit Short Answers auf Englisch, dazu 10 Punkte aus Assignments. Neuer Dozent: alte Protokolle zeigen nur Kernthemen, keine Prognose.' },
  { id: 'logistik', name: 'Logistik', short: 'Logistik', date: '2027-01-04', minutes: 60, points: 30, who: 'Prof. Gissel', key: 'logistik_v1', share: 2, weight: 'Ein Drittel von BWL 1: 2 von 180 Punkten der Endnote', note: 'Taschenrechner erlaubt (2021). Rechenweg immer hinschreiben.' },
  { id: 'bwl', name: 'Einführung BWL', short: 'BWL', date: '2027-01-04', minutes: 60, points: 30, who: 'Prof. Tettenborn', key: 'bwl_v1', share: 2, weight: 'Ein Drittel von BWL 1: 2 von 180 Punkten der Endnote', sheet: true,
    note: 'Ein handschriftliches DIN-A5-Blatt ist erlaubt: einseitig, selbst angefertigt, Schrift mindestens ein Kästchen hoch, Matrikelnummer drauf.' },
  { id: 'rechner', name: 'Rechnerarchitektur & Betriebssysteme', short: 'Rechner', date: '2027-01-06', minutes: 60, points: 60, who: 'Prof. Melcher', key: 'rechner_v1', share: 3.5, weight: 'Die Hälfte von IT-Grundlagen 1: 3,5 von 180 Punkten der Endnote' },
  { id: 'winfo', name: 'Wirtschaftsinformatik', short: 'WInfo', date: '2027-01-06', minutes: 60, points: 60, who: 'Prof. Melcher', key: 'winfo_v1', share: 3.5, weight: 'Die Hälfte von IT-Grundlagen 1: 3,5 von 180 Punkten der Endnote' },
  { id: 'mathe', name: 'Mathematik', short: 'Mathe', date: '2027-01-08', minutes: 90, points: 100, who: 'G. Helmer', key: 'mathe_v1', share: 6, weight: 'Eigenes Modul: 6 von 180 Punkten der Endnote', note: 'WS 2025/26: OLAT-Teil 40 P. und Papierteil 60 P.' },
];

/** Part of the final grade in percent, as text: 3,3 */
export const percent = (share) => ((share / 180) * 100).toFixed(1).replace('.', ',');

export const daysLeft = (date, now = new Date()) =>
  Math.round((new Date(date + 'T00:00') - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);

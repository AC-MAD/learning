/**
 * Spaced repetition scheduler with exam-date compression, mastery rule,
 * honest expected exam points estimator, and 25-minute block study planner.
 */

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/**
 * Interval ladder in milliseconds.
 * Normal: 10 min, 1 d, 3 d, 7 d.
 * Exam < 3 days away (cram compression): 10 min, 1 h, 4 h, 12 h.
 */
export function getIntervals(examDate, now = Date.now()) {
  const daysLeft = (new Date(examDate).getTime() - now) / DAY;
  if (daysLeft < 3) {
    return [10 * MIN, 1 * HOUR, 4 * HOUR, 12 * HOUR];
  }
  return [10 * MIN, 1 * DAY, 3 * DAY, 7 * DAY];
}

/**
 * Compute next review timestamp after an attempt.
 */
export function nextDueAfter(intervalIdx, ok, examDate, now = Date.now()) {
  const ladder = getIntervals(examDate, now);
  if (!ok) return now + ladder[0];
  const idx = Math.min(ladder.length - 1, Math.max(0, intervalIdx));
  return now + ladder[idx];
}

/**
 * Mastery rule:
 * 3 correct solo solutions on different instances (seeds),
 * the last one at least 24 h after the first (or at least 4 h when exam is < 3 days away).
 */
export function masteryProgress(storeData, typeId, examDate, now = Date.now()) {
  const m = storeData?.mastery?.[typeId] || { soloWins: [], lastReview: 0, intervalIdx: 0, nextDue: 0 };
  const wins = (m.soloWins || []).slice().sort((a, b) => a.t - b.t);
  const distinctSeeds = new Set(wins.map(w => String(w.seed))).size;
  const daysLeft = (new Date(examDate).getTime() - now) / DAY;
  const requiredSpanHours = daysLeft < 3 ? 4 : 24;
  const spanHours = wins.length >= 2 ? (wins[wins.length - 1].t - wins[0].t) / HOUR : 0;
  const mastered = distinctSeeds >= 3 && spanHours >= requiredSpanHours;
  const r = storeData?.runs?.[typeId] || { n: 0, ok: 0 };
  const misses = storeData?.miss?.[typeId] || 0;
  const due = m.nextDue ? m.nextDue <= now : r.n === 0 || misses > 0;

  return {
    typeId,
    soloCount: Math.min(distinctSeeds, 3),
    distinctSoloWins: distinctSeeds,
    spanHours: Math.round(spanHours * 10) / 10,
    requiredSpanHours,
    mastered,
    attempts: r.n,
    ok: r.ok,
    misses,
    due,
    nextDue: m.nextDue || 0,
    lastReview: m.lastReview || 0,
  };
}

/**
 * Honest estimate of expected exam points for a blueprint based on recent performance
 * (shrunk conservatively when sample size is small so untrained types never claim full points).
 */
export function expectedPoints(blueprint, storeData, examDate, now = Date.now()) {
  const types = (blueprint.types || []).filter(t => t.inExam !== false && t.examPts > 0);
  const totalMax = blueprint.totalPts || types.reduce((s, t) => s + t.examPts, 0);
  const byType = [];
  let sumExpected = 0;

  for (const t of types) {
    const mp = masteryProgress(storeData, t.id, examDate, now);
    const recent = (storeData?.attempts || [])
      .filter(a => a.type === t.id && a.max > 0)
      .slice(-5);

    let confidence = 0;
    let basis = 'noch nicht geübt';
    if (recent.length > 0) {
      const avgRatio = recent.reduce((s, a) => s + Math.min(1, Math.max(0, a.got / a.max)), 0) / recent.length;
      const sampleFactor = Math.min(1, recent.length / 3);
      confidence = avgRatio * (0.45 + 0.55 * sampleFactor);
      if (mp.mastered) confidence = Math.max(confidence, Math.min(0.95, avgRatio));
      basis = `${recent.length} Versuche, Ø ${Math.round(avgRatio * 100)}%`;
    }
    const exp = Math.round(t.examPts * confidence * 10) / 10;
    sumExpected += exp;
    byType.push({ ...t, ...mp, expected: exp, confidence: Math.round(confidence * 100), basis });
  }

  return {
    expected: Math.min(totalMax, Math.round(sumExpected * 10) / 10),
    max: totalMax,
    byType,
    hasData: (storeData?.attempts || []).length > 0,
  };
}

/**
 * Priority score = examPoints * frequencyRatio * weakness.
 */
export function computePriorities(blueprint, storeData, examDate, now = Date.now()) {
  const totalExams = blueprint.examCount || 5;
  return (blueprint.types || [])
    .filter(t => t.inExam !== false && t.examPts > 0)
    .map(t => {
      const mp = masteryProgress(storeData, t.id, examDate, now);
      const freq = Math.max(0.2, (t.freq || 1) / totalExams);
      const recent = (storeData?.attempts || []).filter(a => a.type === t.id && a.max > 0).slice(-4);
      const acc = recent.length
        ? recent.reduce((s, a) => s + a.got / a.max, 0) / recent.length
        : 0.25;
      const weakness = mp.mastered ? 0.25 : Math.max(0.2, 1.1 - acc + (mp.misses > 0 ? 0.2 : 0));
      const score = Math.round(t.examPts * freq * weakness * 10) / 10;
      return { ...t, ...mp, freqRatio: Math.round(freq * 100), acc: Math.round(acc * 100), score };
    })
    .sort((a, b) => b.score - a.score);
}

/**
 * Build concrete 25-minute study blocks for today, Sunday, and Monday before the Tuesday exam.
 */
export function buildCountdownPlan(blueprint, storeData, examDate, now = Date.now()) {
  const priorities = computePriorities(blueprint, storeData, examDate, now);
  const days = [
    { id: 'today', label: 'Heute · Samstag 19.12.', target: 'Kernpunkte & Lücken schließen (Diagnose + Verstehen + Solo)', blocks: [] },
    { id: 'sun', label: 'Sonntag · 20.12.', target: 'Solo-Wiederholung über ≥ 4 h & erste Probeklausur', blocks: [] },
    { id: 'mon', label: 'Montag · 21.12.', target: 'Gemischt, zweite Probeklausur & Spickzettel-Check', blocks: [] },
  ];

  // Day 1 (Today): 6 blocks of 25 min focused on highest priority types
  const top = priorities.slice(0, 6);
  top.forEach((p, idx) => {
    const mode = p.attempts === 0 ? 'diagnose' : (p.acc < 60 ? 'learn' : 'solo');
    const modeLabel = mode === 'diagnose' ? 'Diagnose → Verstehen' : (mode === 'learn' ? 'Verstehen → Geführt' : 'Solo (neu)');
    days[0].blocks.push({
      min: 25,
      type: p.id,
      title: p.shortTitle || p.title,
      mode,
      action: `${modeLabel}: ${p.examPts} P. (${p.freq}/${blueprint.examCount || 5} Klausuren)`,
      done: p.mastered || (idx < 3 && p.distinctSoloWins >= 1),
    });
  });

  // Day 2 (Sunday): 5 blocks + 1 mock block (60 min)
  const sunOrder = [...priorities.slice(0, 3), ...priorities.slice(3, 5)];
  sunOrder.forEach(p => {
    days[1].blocks.push({
      min: 25,
      type: p.id,
      title: p.shortTitle || p.title,
      mode: p.mastered ? 'mixed' : 'solo',
      action: p.mastered ? 'Kurz-Wiederholung (gemischt)' : `Solo für Mastery (${p.soloCount}/3, ≥ 4 h Abstand)`,
      done: p.mastered,
    });
  });
  days[1].blocks.push({
    min: 60,
    type: '__mock__',
    title: 'Probeklausur 1 (WS 2025/26 Original)',
    mode: 'mock',
    action: '60 Min, 60 P., auf Papier oder im Trainer',
    done: (storeData?.mocks || []).length >= 1,
  });

  // Day 3 (Monday): Mixed + Mock 2 + Spickzettel
  days[2].blocks.push({ min: 25, type: priorities[0]?.id || 'dijkstra', title: `Schwerpunkt: ${priorities[0]?.shortTitle || 'Dijkstra'}`, mode: 'solo', action: '1 Solo-Durchlauf ohne Hilfe', done: false });
  days[2].blocks.push({ min: 25, type: '__mixed__', title: 'Gemischtes Training', mode: 'mixed', action: 'Alle Typen durcheinander (Fehler zuerst)', done: false });
  days[2].blocks.push({ min: 60, type: '__mock_rand__', title: 'Probeklausur 2 (Zufallsvariante)', mode: 'mock', action: '60 Min, neue Zahlen, echte Bedingungen', done: (storeData?.mocks || []).length >= 2 });
  days[2].blocks.push({ min: 25, type: '__cheat__', title: 'Spickzettel & Ausreden-Check', mode: 'cheat', action: 'Formeln, Java-Gerüste & Zeitplan drucken', done: false });

  return { priorities, days };
}

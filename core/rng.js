/**
 * Deterministic seeded PRNG utilities for reproducible exam tasks.
 * A seed uniquely reproduces a generated task instance across reloads and tests.
 */

/**
 * Convert a numeric or string seed into an unsigned 32-bit integer.
 * @param {number|string} seed
 * @returns {number}
 */
export function hashSeed(seed) {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.floor(seed) >>> 0) || 1;
  }
  const s = String(seed ?? '1');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

/**
 * Create a seeded random generator using mulberry32.
 * @param {number|string} seed
 */
export function createRng(seed) {
  const initialSeed = hashSeed(seed);
  let state = initialSeed;

  /** Next float in [0, 1). */
  function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [min, max] inclusive. */
  function int(min, max) {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    return lo + Math.floor(next() * (hi - lo + 1));
  }

  /** Boolean with probability p of being true. */
  function bool(p = 0.5) {
    return next() < p;
  }

  /** Pick one element from a non-empty array. */
  function pick(arr) {
    if (!arr || !arr.length) throw new Error('pick() called on empty array');
    return arr[Math.floor(next() * arr.length)];
  }

  /** Return a Fisher-Yates shuffled copy of an array. */
  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  /** Sample k distinct integers from [min, max] inclusive. */
  function distinctInts(k, min, max) {
    const pool = [];
    for (let v = min; v <= max; v++) pool.push(v);
    if (k > pool.length) throw new Error(`Cannot sample ${k} distinct ints from [${min}, ${max}]`);
    return shuffle(pool).slice(0, k);
  }

  /** Sample k distinct elements from array. */
  function sample(arr, k) {
    if (k > arr.length) throw new Error(`Cannot sample ${k} elements from length ${arr.length}`);
    return shuffle(arr).slice(0, k);
  }

  return { seed: initialSeed, next, int, bool, pick, shuffle, distinctInts, sample };
}

/** Generate a short human-friendly random seed (positive integer). */
export function newSeed() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] % 899999) + 100000;
  }
  return Math.floor(Math.random() * 899999) + 100000;
}

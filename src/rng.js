/**
 * PRNG mulberry32 con semilla.
 * Garantiza que la misma semilla reproduzca la misma partida.
 */
export function createRng(seed) {
  let s = seed >>> 0;
  if (s === 0) s = 0x12345678;

  function next() {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function int(min, max) {
    return Math.floor(next() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[int(0, arr.length - 1)];
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function bool(chance = 0.5) {
    return next() < chance;
  }

  return { next, int, pick, shuffle, bool };
}

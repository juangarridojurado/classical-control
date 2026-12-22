// ---------------------------------------------------------------- shared/js/random.js
/** Repeatable generator of uniform random numbers in [0, 1) (mulberry32). */
function seededRandom(seed) {
  return () => {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** Generator of normal random numbers (mean 0, deviation 1) from a uniform one (Box-Muller). */
function gaussian(random) {
  return () => {
    let u = 0;
    while (!u) u = random();
    const v = random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
}

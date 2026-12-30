// ---------------------------------------------------------------- shared/js/polynomial.js
// A polynomial is an array of coefficients in ascending order: [c0, c1, c2] = c0 + c1·s + c2·s².

/** Sum of two polynomials. */
function polyAdd(a, b) {
  const n = Math.max(a.length, b.length), r = [];
  for (let i = 0; i < n; i++) r.push((a[i] || 0) + (b[i] || 0));
  return r;
}

/** Product of two polynomials. */
function polyMul(a, b) {
  const r = new Array(a.length + b.length - 1).fill(0);
  a.forEach((x, i) => b.forEach((y, j) => r[i + j] += x * y));
  return r;
}

/** Polynomial multiplied by a number. */
const polyScale = (a, k) => a.map(x => x * k);

/**
 * True if the coefficient a[i] at one end of a polynomial is zero apart from rounding errors. A small one may be
 * genuine: in (s + 0.001)^5 the independent term is 1e-15, but it gives roots of 0.001.
 */
function isRoundingError(a, i) {
  const size = Math.abs(a[i]), others = a.filter((v, k) => v && k !== i);
  return !size || (size < 1e-14 && (!others.length || a.some((v, k) => k !== i && size <= Math.abs(v) * 1e-7 ** Math.abs(k - i))));
}

/** Copy without the zero coefficients of highest degree. */
function polyTrim(a) {
  a = a.slice();
  while (a.length > 1 && isRoundingError(a, a.length - 1)) a.pop();
  return a;
}

/** Number of roots at the origin (index of the first non-zero coefficient). */
function lowestPower(a) {
  let k = 0;
  while (k < a.length - 1 && isRoundingError(a.slice(k), 0)) k++;
  return k;
}

/**
 * Roots of a polynomial, as a list of [real, imaginary], with the Durand-Kerner method. Complex roots are exact
 * conjugates, real roots have a zero imaginary part and multiple roots are repeated with the same value.
 */
function polyRoots(a) {
  a = polyTrim(a);
  let zeros = 0;                                       // roots at the origin are taken out first
  while (a.length > 1 && isRoundingError(a, 0)) { a.shift(); zeros++; }
  const n = a.length - 1, atOrigin = [];
  for (let k = 0; k < zeros; k++) atOrigin.push([0, 0]);
  if (n < 1) return atOrigin;
  const c = a.map(x => x / a[n]);
  const evaluate = (re, im) => {
    let sr = 1, si = 0;
    for (let k = n - 1; k >= 0; k--) {
      const t = sr * re - si * im + c[k];
      si = sr * im + si * re;
      sr = t;
    }
    return [sr, si];
  };
  // initial guesses on a circle that contains all the roots
  let r = [];
  const radius = Math.min(1 + Math.max(...c.slice(0, n).map(Math.abs)),
    2 * Math.max(...c.slice(0, n).map((x, k) => Math.abs(x) ** (1 / (n - k)))));
  for (let k = 0; k < n; k++) {
    const angle = 2 * Math.PI * k / n + 0.4;
    r.push([radius * 0.9 * Math.cos(angle), radius * 0.9 * Math.sin(angle)]);
  }
  let smallest = Infinity, stalled = 0;                // smallest step until now and iterations without improving it
  for (let iteration = 0; iteration < 800; iteration++) {
    let largestStep = 0;                               // relative to each root
    r = r.map((ri, k) => {
      const [fr, fi] = evaluate(ri[0], ri[1]);
      let dr = 1, di = 0;                              // product of the distances to the other roots
      r.forEach((rj, j) => {
        if (j !== k) {
          const xr = ri[0] - rj[0], xi = ri[1] - rj[1];
          const t = dr * xr - di * xi;
          di = dr * xi + di * xr;
          dr = t;
        }
      });
      const den = dr * dr + di * di || 1e-300;
      const qr = (fr * dr + fi * di) / den, qi = (fi * dr - fr * di) / den;
      largestStep = Math.max(largestStep, Math.hypot(qr, qi) / Math.hypot(ri[0], ri[1]));
      return [ri[0] - qr, ri[1] - qi];
    });
    if (largestStep < 1e-15) break;
    if (largestStep < smallest) { smallest = largestStep; stalled = 0; }
    else if (++stalled > 8 && smallest < 1e-2) break;  // only rounding errors are left
  }
  return atOrigin.concat(cleanRoots(c, r));
}

/**
 * Exact conjugates, real roots and multiple roots from the approximate roots r of the monic polynomial c. A root of
 * multiplicity m is calculated as a group of m close roots, with an error of about 1e-16^(1/m). The roots of a group
 * are only joined if the polynomial with the joined roots is c, apart from rounding errors: (s+1)(s+1.01) is not touched.
 */
function cleanRoots(c, r) {
  const n = r.length, size = z => Math.hypot(z[0], z[1]);
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** The number with 12 digits if the difference is only the last rounding error: 1 instead of 0.9999999999999998. */
  const tidy = v => {
    const short = +v.toPrecision(12);
    return Math.abs(v - short) <= 1e-15 * Math.abs(v) ? short : v;
  };
  /** Same roots, in conjugate pairs or real. */
  const symmetric = roots => {
    const out = new Array(n), left = new Set(roots.keys());
    roots.forEach((z, i) => {
      if (!left.has(i)) return;
      const mirror = [z[0], -z[1]];
      let j = i;
      for (const k of left) if (distance(roots[k], mirror) < distance(roots[j], mirror)) j = k;
      left.delete(i);
      left.delete(j);
      let re = (z[0] + roots[j][0]) / 2, im = j === i ? 0 : (z[1] - roots[j][1]) / 2;
      if (Math.abs(re) < 1e-14 * Math.abs(im)) re = 0;
      [re, im] = [re, im].map(tidy);
      out[i] = [re, im];
      if (j !== i) out[j] = [re, -im];
    });
    return out;
  };
  /** Newton's method from z on the derivative of order m - 1, of which a root of multiplicity m is a simple root. */
  const refine = (z, m) => {
    let p = c;
    for (let k = 1; k < m; k++) p = p.slice(1).map((v, i) => v * (i + 1));
    for (let step = 0; step < 6; step++) {
      let v = [0, 0], d = [0, 0];                      // value and derivative at z
      for (let k = p.length - 1; k >= 0; k--) {
        d = [d[0] * z[0] - d[1] * z[1] + v[0], d[0] * z[1] + d[1] * z[0] + v[1]];
        v = [v[0] * z[0] - v[1] * z[1] + p[k], v[0] * z[1] + v[1] * z[0]];
      }
      const den = d[0] * d[0] + d[1] * d[1];
      if (!den) break;
      z = [z[0] - (v[0] * d[0] + v[1] * d[1]) / den, z[1] - (v[1] * d[0] - v[0] * d[1]) / den];
    }
    return z;
  };
  /** True if the polynomial with these roots is c. */
  const isExact = roots => {
    let p = [1], q = [1];                              // q: the same with the moduli, the scale of the rounding errors
    for (const [re, im] of roots) {
      if (im < 0) continue;
      p = polyMul(p, im ? [re * re + im * im, -2 * re, 1] : [-re, 1]);
      q = polyMul(q, im ? [re * re + im * im, 2 * Math.hypot(re, im), 1] : [Math.abs(re), 1]);
    }
    return p.length === c.length && p.every((v, k) => Math.abs(v - c[k]) <= 1e-11 * q[k]);
  };
  let previous = '';
  for (const tolerance of [0.6, 0.3, 0.1, 0.03, 0.01, 3e-3, 1e-3, 1e-4, 1e-5, 1e-6, 1e-7]) {
    // groups: roots that are close to another root of the group
    const group = r.map((_, i) => i);
    let some = false;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < i; j++) {
        if (distance(r[i], r[j]) > tolerance * size(r[i])) continue;
        some = true;
        const from = group[i], to = group[j];
        group.forEach((g, k) => { if (g === from) group[k] = to; });
      }
    }
    if (!some) break;
    if (group.join() === previous) continue;
    previous = group.join();
    const joined = r.slice();
    for (const g of new Set(group)) {
      const members = group.flatMap((v, i) => v === g ? [i] : []), m = members.length;
      if (m < 2) continue;
      const mean = [0, 1].map(k => members.reduce((sum, i) => sum + r[i][k], 0) / m);
      if (Math.abs(mean[1]) < tolerance * size(mean)) mean[1] = 0;
      const z = refine(mean, m);
      members.forEach(i => { joined[i] = z; });
    }
    const candidate = symmetric(joined);
    if (isExact(candidate)) return candidate;
  }
  return symmetric(r);
}

/**
 * Whole turns to subtract from the phase of n/d. As in the Bode plot drawn factor by factor, each unstable pole 1/(s − p)
 * gives −180° at low frequencies: with two of them the phase starts at −360°, although the angle of G(j0) is also 0°.
 * If the signs do not match, one of the poles is taken as 1/(p − s), which gives 0°: 1/(1 − s) starts at 0°.
 */
function unstableTurns(n, d) {
  const unstable = polyRoots(d).filter(([re, im]) => re > 1e-9 * Math.hypot(re, im)).length;
  const isNegative = n[lowestPower(n)] / d[lowestPower(d)] < 0;
  const halfTurns = unstable % 2 === +isNegative ? unstable : unstable - 1;
  return Math.max(0, Math.floor(halfTurns / 2));
}

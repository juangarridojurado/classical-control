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

/** Copy without the zero coefficients of highest degree. */
function polyTrim(a) {
  a = a.slice();
  while (a.length > 1 && Math.abs(a[a.length - 1]) < 1e-14) a.pop();
  return a;
}

/** Number of roots at the origin (index of the first non-zero coefficient). */
function lowestPower(a) {
  let k = 0;
  while (k < a.length - 1 && Math.abs(a[k]) < 1e-12) k++;
  return k;
}

/** Roots of a polynomial, as a list of [real, imaginary], with the Durand-Kerner method. */
function polyRoots(a) {
  a = polyTrim(a);
  let zeros = 0;                                       // roots at the origin are taken out first
  while (a.length > 1 && Math.abs(a[0]) < 1e-14) { a.shift(); zeros++; }
  const n = a.length - 1, atOrigin = [];
  for (let k = 0; k < zeros; k++) atOrigin.push([0, 0]);
  if (n < 1) return atOrigin;
  const c = a.map(x => x / a[n]);
  const evaluate = (re, im) => {
    let pr = 1, pi = 0, sr = 0, si = 0;
    for (let k = 0; k <= n; k++) {
      sr += c[k] * pr;
      si += c[k] * pi;
      const t = pr * re - pi * im;
      pi = pr * im + pi * re;
      pr = t;
    }
    return [sr, si];
  };
  // initial guesses on a circle that contains all the roots
  let r = [];
  const radius = 1 + Math.max(...c.slice(0, n).map(Math.abs));
  for (let k = 0; k < n; k++) {
    const angle = 2 * Math.PI * k / n + 0.4;
    r.push([radius * 0.9 * Math.cos(angle), radius * 0.9 * Math.sin(angle)]);
  }
  for (let iteration = 0; iteration < 800; iteration++) {
    let largestStep = 0;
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
      const den = dr * dr + di * di || 1e-30;
      const qr = (fr * dr + fi * di) / den, qi = (fi * dr - fr * di) / den;
      largestStep = Math.max(largestStep, Math.hypot(qr, qi));
      return [ri[0] - qr, ri[1] - qi];
    });
    if (largestStep < 1e-13) break;
  }
  return atOrigin.concat(r);
}

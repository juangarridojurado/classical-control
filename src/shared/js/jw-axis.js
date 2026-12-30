// Points of the jω axis where a closed-loop pole may cross it. Needs polynomial.js.

/** Difference a − b of two polynomials, in which the terms that cancel are exactly zero. */
function polyCancel(a, b, tolerance = 1e-10) {
  const r = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0, y = b[i] || 0;
    r.push(Math.abs(x - y) <= tolerance * (Math.abs(x) + Math.abs(y)) ? 0 : x - y);
  }
  return r;
}

/**
 * The gain K = −D(jω)/N(jω) of a pole on the jω axis is real where the imaginary part of D(jω)·N(−jω) is zero. That
 * part is ω·g(ω²): this function returns g, as a polynomial in ω². It is zero ([0]) if K is real on the whole axis,
 * as with D = s² + 1, whose poles move along it.
 */
function axisPolynomial(n, d) {
  // p(jω) = even(ω²) + jω·odd(ω²)
  const part = (p, first) => p.filter((_, i) => i % 2 === first).map((v, k) => k % 2 ? -v : v);
  const times = (a, b) => a.length && b.length ? polyMul(a, b) : [0];
  const g = polyCancel(times(part(d, 1), part(n, 0)), times(part(d, 0), part(n, 1)));
  return g.some(v => v) ? g : [0];
}

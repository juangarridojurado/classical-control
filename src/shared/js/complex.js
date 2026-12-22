// ---------------------------------------------------------------- shared/js/complex.js
// A complex number is a pair [real, imaginary].

/** Product of two complex numbers. */
const complexMul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];

/** Quotient of two complex numbers. */
function complexDiv(a, b) {
  const d = b[0] * b[0] + b[1] * b[1] || 1e-300;
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
}

/** Value of a polynomial (ascending coefficients) at the complex number s. */
function polyEval(p, s) {
  let r = [0, 0];
  for (let k = p.length - 1; k >= 0; k--) r = [r[0] * s[0] - r[1] * s[1] + p[k], r[0] * s[1] + r[1] * s[0]];
  return r;
}

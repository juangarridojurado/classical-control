// ---------------------------------------------------------------- shared/js/process.js
// Properties of a process n/d used to choose controllers and time windows. Needs polynomial.js.

/** Sign of the gain at low frequencies (first non-zero coefficients of n and d). */
function gainSign(n, d) {
  const fn = n.find(v => Math.abs(v) > 1e-14) || 1, fd = d.find(v => Math.abs(v) > 1e-14) || 1;
  return Math.sign(fn / fd) || 1;
}

/** Sign that the controller gain must have: that of the process gain or, if it is unstable, of its leading coefficients. */
function controllerSign(n, d) {
  if (timeScales(d).unstable) {
    const nn = polyTrim(n), dd = polyTrim(d);
    return Math.sign(nn[nn.length - 1] / dd[dd.length - 1]) || 1;
  }
  return gainSign(n, d);
}

/** Time scales of a denominator: sum of its time constants, smallest one, number of integrators and instability. */
function timeScales(d) {
  const roots = polyRoots(d);
  let sum = 0, min = 1e9, integrators = 0;
  for (const [re, im] of roots) {
    const m = Math.hypot(re, im);
    if (m < 1e-9) { integrators++; continue; }
    const tau = 1 / Math.max(Math.abs(re), 0.05 * m);
    sum += tau;
    min = Math.min(min, 1 / m);
  }
  return { sumTau: sum, minTau: min < 1e9 ? min : 1, nint: integrators, unstable: roots.some(([re]) => re > 1e-9) };
}

// ---------------------------------------------------------------- shared/js/unstable.js
// Time window and axis of the step response of an unstable loop. Needs canvas.js (roundUp).

/** Values of an unstable response that are shown: from -UNSTABLE_LIMIT to UNSTABLE_LIMIT. */
const UNSTABLE_LIMIT = 6;

/**
 * Time window that shows how an unstable response grows: the curve reaches the limit of the axis in the second half
 * of the window (or never, if it grows slowly). simulate(T) returns the rows [t, y]; longest: longest window;
 * previous: current window or null (it is kept if it is still valid, so that the axis does not jump).
 * Returns {T, d}: window and response.
 */
function unstableResponse(simulate, longest, previous) {
  let T = Math.min(previous || longest, longest), d = simulate(T);
  for (let i = 0; i < 10; i++) {
    const out = d.find(row => !(Math.abs(row[1]) <= UNSTABLE_LIMIT));
    if (out && out[0] > 0 && out[0] < 0.4 * T) T = roundUp(1.1 * out[0]);
    else if (!out && T < longest) T = Math.min(longest, roundUp(2 * T));
    else break;
    d = simulate(T);
  }
  return { T, d };
}

/** Limits [low, high] of the vertical axis for an unstable response; 0 and 1 are always visible. */
function unstableAxis(d) {
  let lo = 0, hi = 1;
  for (const row of d) if (Number.isFinite(row[1])) { lo = Math.min(lo, row[1]); hi = Math.max(hi, row[1]); }
  lo = Math.max(lo, -UNSTABLE_LIMIT);
  hi = Math.min(hi, UNSTABLE_LIMIT);
  return [lo - 0.04 * (hi - lo), hi + 0.06 * (hi - lo)];
}

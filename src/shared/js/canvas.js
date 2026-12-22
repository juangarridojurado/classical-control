// ---------------------------------------------------------------- shared/js/canvas.js
/** Round step (1, 2, 5 or 10 times a power of ten) close to the given one, for axis ticks. */
function niceStep(step) {
  const power = 10 ** Math.floor(Math.log10(step)), f = step / power;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * power;
}

/** Smallest "round" number not below value, for time windows and axis limits. */
function roundUp(value) {
  const power = 10 ** Math.floor(Math.log10(value)), f = value / power;
  for (const k of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (f <= k + 1e-9) return k * power;
  return 10 * power;
}

/**
 * Fit the canvas to its size on the page (sharp on high-density screens) and clear it.
 * Returns [context, width, height], in CSS pixels.
 */
function prepareCanvas(canvas) {
  const ratio = devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== Math.round(W * ratio) || canvas.height !== Math.round(H * ratio)) {
    canvas.width = Math.round(W * ratio);
    canvas.height = Math.round(H * ratio);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, W, H);
  return [ctx, W, H];
}

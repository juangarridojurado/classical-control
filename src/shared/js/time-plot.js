// ---------------------------------------------------------------- shared/js/time-plot.js
// Time plot with grid and axes. Needs dom.js and canvas.js.

/**
 * Draw the axes for t in [0, tEnd] and values in [y0, y1], and clip to the plotting area.
 * unit: text of the time unit, or null for no time axis labels.
 * Returns {x: context, X, Y: axis -> pixel functions, L, R, T, B: margins, W, H, y0, y1, done}.
 * Call done() after drawing the curves.
 */
function timeAxes(canvas, y0, y1, yLabel, tEnd, unit) {
  const [x, W, H] = prepareCanvas(canvas);
  const L = 46, R = 10, T = 8, B = unit ? 26 : 10;
  const X = t => L + t / tEnd * (W - L - R), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - B);
  x.font = '12px Geist,system-ui,sans-serif';
  const line = cssColor('--line'), mute = cssColor('--mute');
  const tStep = niceStep(tEnd / 10);
  for (let t = 0; t <= tEnd + 1e-9; t += tStep) {
    x.strokeStyle = line; x.lineWidth = 1;
    x.beginPath(); x.moveTo(X(t), T); x.lineTo(X(t), H - B); x.stroke();
    if (unit) { x.fillStyle = mute; x.textAlign = 'center'; x.fillText(+t.toFixed(6), X(t), H - B + 15); }
  }
  const yStep = niceStep((y1 - y0) / 6);
  for (let v = Math.ceil(y0 / yStep) * yStep; v <= y1 + 1e-9; v += yStep) {
    x.strokeStyle = line;
    x.beginPath(); x.moveTo(L, Y(v)); x.lineTo(W - R, Y(v)); x.stroke();
    x.fillStyle = mute; x.textAlign = 'right'; x.fillText(+v.toFixed(6), L - 5, Y(v) + 4);
  }
  x.save();
  x.translate(12, (T + H - B) / 2); x.rotate(-Math.PI / 2);
  x.textAlign = 'center'; x.fillStyle = mute; x.fillText(yLabel, 0, 0);
  x.restore();
  if (unit) { x.textAlign = 'right'; x.fillText('t (' + unit + ')', W - R, H - 2); }
  x.save();
  x.beginPath(); x.rect(L, T, W - L - R, H - T - B); x.clip();
  return { x, X, Y, L, R, T, B, W, H, y0, y1, done: () => x.restore() };
}

/** Draw column i of the data (rows [t, v1, v2...]) on the axes f. */
function drawCurve(f, data, i, color, width, dash) {
  const x = f.x;
  x.strokeStyle = color; x.lineWidth = width; x.setLineDash(dash || []);
  x.beginPath();
  data.forEach((row, k) => {
    const px = f.X(row[0]), py = f.Y(row[i]);
    k ? x.lineTo(px, py) : x.moveTo(px, py);
  });
  x.stroke();
  x.setLineDash([]);
}

/** Draw a horizontal line at the given value on the axes f. */
function drawLevel(f, value, color, dash) {
  const x = f.x;
  x.strokeStyle = color; x.lineWidth = 1; x.setLineDash(dash);
  x.beginPath(); x.moveTo(f.L, f.Y(value)); x.lineTo(f.W - f.R, f.Y(value)); x.stroke();
  x.setLineDash([]);
}

/* @include dom examples format canvas polynomial transfer-function plant */

// ---------- state
/** Examples: [key, G(s), initial K]. */
const EXAMPLES = [
  ['t0', '1/((s+1)(0.5s+1))', 4],
  ['t1', '1/(s(s+1))', 2],
  ['t2', '(s+0.5)/(s^2(s+2))', 4]
];

/**
 * Current state. G: transfer function {n, d}; K: gain; inp: input (0 step, 1 ramp, 2 parabola); A: input amplitude;
 * ej: example (null if edited); T: time window; YA, EA: axis limits of the output and the error.
 */
const state = { G: null, K: 4, inp: 0, A: 1, ej: 't0', T: null, YA: null, EA: null };

/** System type t, low-frequency gain k0 and error constants Kp, Kv and Ka. */
function systemInfo() {
  const { n, d } = state.G,
    N = lowestPower(d),
    m = lowestPower(n),
    t = N - m,
    k0 = (state.K * n[m]) / d[N];
  const inf = Infinity,
    C = j => (t > j ? inf : t === j ? k0 : 0);
  return { t, k0, Kp: C(0), Kv: C(1), Ka: C(2) };
}

/** Steady-state error to the current input according to the formulas. */
function theoreticalError(I) {
  const K = [I.Kp, I.Kv, I.Ka][state.inp];
  if (state.inp === 0) return state.A / (1 + K);
  return K === Infinity ? 0 : K === 0 ? Infinity : state.A / K;
}

/** Closed-loop characteristic polynomial, D(s) + K·N(s). */
const characteristicPolynomial = () => polyAdd(state.G.d, polyScale(state.G.n, state.K));

/** True if all the closed-loop poles are in the left half-plane. */
function isStable() {
  const c = polyTrim(characteristicPolynomial());
  return polyRoots(c).every(([re, im]) => re < -1e-9 * (1 + Math.hypot(re, im)));
}

/** Reference input at time t. */
const reference = t => (state.inp === 0 ? state.A : state.inp === 1 ? state.A * t : (state.A * t * t) / 2);

/** Closed-loop response in [0, T]: rows [t, r, y]. */
function simulate(T) {
  const n = polyScale(state.G.n, state.K),
    d = characteristicPolynomial();
  const fast = Math.max(1e-3, ...polyRoots(d).map(([re, im]) => Math.hypot(re, im)));
  const pl = makePlant(n, d),
    M = 1500,
    dt = T / M,
    sub = Math.max(1, Math.ceil((dt * fast) / 0.3)),
    h = dt / sub;
  const out = [[0, reference(0), pl.out(pl.x, reference(0))]];
  let t = 0;
  for (let k = 1; k <= M; k++) {
    if (sub > 50) {
      pl.jump(reference(t), reference(t + dt), dt);
      t += dt;
    } else for (let j = 0; j < sub; j++) {
      pl.step(reference(t + h / 2), h);
      t += h;
    }
    const r = reference(k * dt),
      y = pl.out(pl.x, r);
    out.push([k * dt, r, y]);
    if (!Number.isFinite(y) || Math.abs(y) > 1e9) break;
  }
  return out;
}

/** Distance to the imaginary axis of the closest closed-loop pole. */
function slowestPole() {
  let s = Infinity;
  for (const [re] of polyRoots(polyTrim(characteristicPolynomial()))) s = Math.min(s, Math.abs(re));
  return s;
}

// ---------- format
/** Number as shown in the texts of this tool. */
const formatValue = v => formatNumber(v, 4);

// ---------- drawing
/**
 * Axis limits with hysteresis: they only change if the curve leaves the axis or becomes very small. If the loop is
 * unstable, they open up to 3 times. key: state field that keeps them.
 */
function axisLimits(key, lo, hi, st) {
  let A = state[key];
  if (st) {
    if (!A || lo < A[0] || hi > A[1] || hi - lo < 0.3 * (A[1] - A[0])) {
      const sp = Math.max(hi - lo, 1e-6);
      A = state[key] = [lo - (lo < -1e-9 ? 0.12 : 0.04) * sp, hi + (hi > 1e-9 ? 0.12 : 0.04) * sp];
    }
    return A;
  }
  if (!A) {
    const sp = Math.max(hi - lo, 1e-6);
    A = state[key] = [lo - 0.05 * sp, hi + 0.05 * sp];
  }
  const sp = A[1] - A[0];
  return [Math.min(A[0], Math.max(lo, A[0] - 3 * sp)), Math.max(A[1], Math.min(hi, A[1] + 3 * sp))];
}

/** Draw a time plot. series: [points, colour, width, dash]; extra and post draw under and over the curves. */
function plotCurves(cv, T, [lo, hi], series, ylab, extra, post) {
  const [x, W, H] = prepareCanvas(cv);
  const L = 48,
    Rr = 10,
    Tp = 8,
    B = 24,
    X = t => L + (t / T) * (W - L - Rr),
    Y = v => Tp + ((hi - v) / (hi - lo)) * (H - Tp - B);
  const line = cssColor('--line'),
    mute = cssColor('--mute');
  x.font = '12px Geist,system-ui,sans-serif';
  const st = niceStep(T / 8);
  for (let t = 0; t <= T + 1e-9; t += st) {
    x.strokeStyle = line;
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(X(t), Tp);
    x.lineTo(X(t), H - B);
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'center';
    x.fillText(+t.toPrecision(6), X(t), H - B + 15);
  }
  const sy = niceStep((hi - lo) / 5);
  for (let v = Math.ceil(lo / sy) * sy; v <= hi + 1e-9; v += sy) {
    x.strokeStyle = line;
    x.beginPath();
    x.moveTo(L, Y(v));
    x.lineTo(W - Rr, Y(v));
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(String(+v.toPrecision(6)).replace('-', '−'), L - 5, Y(v) + 4);
  }
  x.textAlign = 'right';
  x.fillText('t (s)', W - Rr, H - 2);
  x.textAlign = 'left';
  x.fillText(ylab, L + 4, Tp + 12);
  x.save();
  x.beginPath();
  x.rect(L, Tp, W - L - Rr, H - Tp - B);
  x.clip();
  if (extra) extra(x, X, Y, L, W - Rr);
  for (const [pts, c, w, dash] of series) {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.setLineDash(dash || []);
    x.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const [t, v] = pts[i],
        yy = Y(v);
      i ? x.lineTo(X(t), yy) : x.moveTo(X(t), yy);
      if (!(yy > -2 * H && yy < 3 * H)) break;
    }
    x.stroke();
  }
  x.setLineDash([]);
  x.restore();
  if (post) post(x, X, Y, W, H, L, Tp);
}

/** Legend of the time plot. */
function updateLegend() {
  $('leg').innerHTML =
    `<span><span class="sw" style="border-color:var(--cR);border-top-style:dashed"></span>${tr('lr')}</span><span><span class="sw" style="border-color:var(--acc)"></span>${tr('ly')}</span>`;
}

/** Magnifier: last part of r(t) and y(t) enlarged to see their separation (ramp and parabola). */
function drawMagnifier(x, X, Y, W, H, L, Tp, d, T, eT) {
  const n = d.length - 1,
    dr = (d[n][1] - d[n - 1][1]) / (d[n][0] - d[n - 1][0]);
  let dt = Math.abs(dr) > 1e-12 ? (4 * Math.abs(eT)) / Math.abs(dr) : T / 4;
  dt = Math.min(T / 4, Math.max(T / 60, dt));
  const t0 = T - dt,
    seg = d.filter(p => p[0] >= t0 - 1e-12);
  let lo = Infinity,
    hi = -Infinity;
  for (const [, r, y] of seg) {
    lo = Math.min(lo, r, y);
    hi = Math.max(hi, r, y);
  }
  const sp = Math.max(hi - lo, 1e-9);
  lo -= 0.15 * sp;
  hi += 0.25 * sp;
  // mark on the main plot
  const line = cssColor('--line'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cR = cssColor('--cR'),
    card = cssColor('--card');
  const mx0 = X(t0),
    mx1 = X(T),
    my0 = Y(hi),
    my1 = Y(lo);
  x.strokeStyle = mute;
  x.lineWidth = 1;
  x.strokeRect(mx0, my0, Math.max(mx1 - mx0, 3), Math.max(my1 - my0, 3));
  // box
  const bw = Math.min(300, (W - L) * 0.42),
    bh = Math.min(170, (H - Tp - 24) * 0.55),
    bx = L + 10,
    by = Tp + 18;
  x.fillStyle = card;
  x.fillRect(bx, by, bw, bh);
  x.strokeStyle = line;
  x.strokeRect(bx + 0.5, by + 0.5, bw, bh);
  x.setLineDash([2, 3]);
  x.strokeStyle = mute;
  x.beginPath();
  x.moveTo(bx + bw, by + bh);
  x.lineTo(mx0, my1);
  x.stroke();
  x.setLineDash([]);
  const p = 8,
    ix = t => bx + p + ((t - t0) / dt) * (bw - 2 * p - 46),
    iy = v => by + p + ((hi - v) / (hi - lo)) * (bh - 2 * p);
  x.save();
  x.beginPath();
  x.rect(bx, by, bw, bh);
  x.clip();
  const ln = (k, c, w, dash) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.setLineDash(dash || []);
    x.beginPath();
    seg.forEach((q, i) => (i ? x.lineTo(ix(q[0]), iy(q[k])) : x.moveTo(ix(q[0]), iy(q[k]))));
    x.stroke();
    x.setLineDash([]);
  };
  ln(1, cR, 2, [6, 4]);
  ln(2, acc, 2.4);
  // arrow of the final error
  const ax = ix(T),
    ar = iy(d[n][1]),
    ay = iy(d[n][2]);
  x.strokeStyle = ink;
  x.fillStyle = ink;
  x.lineWidth = 1.3;
  x.beginPath();
  x.moveTo(ax, ar + 1);
  x.lineTo(ax, ay - 1);
  x.stroke();
  for (const [yy, s] of [
    [ar, 1],
    [ay, -1]
  ]) {
    x.beginPath();
    x.moveTo(ax, yy);
    x.lineTo(ax - 4, yy + 7 * s);
    x.lineTo(ax + 4, yy + 7 * s);
    x.closePath();
    x.fill();
  }
  x.font = '12px Geist,system-ui,sans-serif';
  x.textAlign = 'left';
  x.fillText('e = ' + formatValue(eT), ax + 6, (ar + ay) / 2 + 4);
  x.fillStyle = mute;
  x.font = '11px Geist,system-ui,sans-serif';
  x.fillText(tr('zoom').replace('{a}', formatValue(t0)).replace('{b}', formatValue(T)), bx + 6, by + bh - 6);
  x.restore();
}

// ---------- table of errors
/** Table of errors by system type and input, with the current case highlighted. st: the closed loop is stable. */
function updateErrorTable(I, st) {
  const cell = (t, i) => {
    if (t < i) return '∞';
    if (t > i) return '0';
    return i === 0 ? 'A/(1 + K<sub>p</sub>)' : i === 1 ? 'A/K<sub>v</sub>' : 'A/K<sub>a</sub>';
  };
  let h = `<tr><th></th><th>${tr('i0')}<br><small>r = A</small></th><th>${tr('i1')}<br><small>r = A·t</small></th><th>${tr('i2')}<br><small>r = A·t²/2</small></th></tr>`;
  for (let t = 0; t <= 2; t++) {
    h += `<tr><td>${tr('typ')} ${t}</td>`;
    for (let i = 0; i < 3; i++) {
      const cur = t === Math.min(I.t, 2) && I.t >= 0 && I.t <= 2 && i === state.inp;
      h += `<td class="${cur ? 'cur' : ''}">${cell(t, i)}${cur && t === i && st ? `<small>= ${formatValue(theoreticalError(I))}</small>` : ''}</td>`;
    }
    h += '</tr>';
  }
  $('tt').innerHTML = h;
}

// ---------- update
/** Recalculate and show everything. */
function update() {
  const I = systemInfo(),
    st = isStable();
  $('typ').innerHTML =
    I.t < 0
      ? tr('typNeg')
      : `${tr('typ')} ${I.t} <small style="font-weight:400">(${I.t === 0 ? tr('noInt') : I.t === 1 ? tr('oneInt') : tr('nInt').replace('{n}', I.t)})</small>`;
  $('wr').textContent = st ? '' : tr('unst');
  $('rf').innerHTML = ['r(t) = A', 'r(t) = A·t', 'r(t) = A·t²/2'][state.inp];
  // error constants
  const lm = `${tr('lim')}<sub>s→0</sub>`,
    f = [`K<sub>p</sub> = ${lm} K·G(s)`, `K<sub>v</sub> = ${lm} s·K·G(s)`, `K<sub>a</sub> = ${lm} s²·K·G(s)`];
  $('kt').innerHTML = [I.Kp, I.Kv, I.Ka]
    .map(
      (v, i) =>
        `<tr${i === state.inp ? ' style="background:color-mix(in srgb,var(--acc) 10%,transparent)"' : ''}><td class="f">${f[i]}</td><td>${formatValue(v)}</td></tr>`
    )
    .join('');
  const ef = theoreticalError(I),
    fs = state.inp === 0 ? 'A/(1 + K<sub>p</sub>)' : state.inp === 1 ? 'A/K<sub>v</sub>' : 'A/K<sub>a</sub>';
  $('ess').innerHTML = `e<sub>ss</sub> = ${st ? fs + ' = ' + formatValue(ef) : '—'}`;
  // time window (it only changes if needed)
  if (st) {
    const T0 = Math.min(1e4, roundUp(8 / Math.max(slowestPole(), 1e-4)));
    if (!state.T || T0 > state.T || T0 < state.T / 5) state.T = T0;
  }
  if (!state.T) state.T = 20;
  const T = state.T,
    d = simulate(T);
  // error measured at the end of the window
  const last = d[d.length - 1],
    eT = last[1] - last[2],
    full = d.length === 1501;
  let mtxt;
  if (!st) mtxt = tr('mUnst');
  else if (!Number.isFinite(ef)) {
    const e9 = d[Math.floor(0.9 * (d.length - 1))];
    mtxt =
      tr('mGrow').replace('{v}', formatValue(eT)).replace('{t}', formatValue(last[0])) +
      (Math.abs(eT) > Math.abs(e9[1] - e9[2]) ? ' ↗' : '');
  } else mtxt = tr('mFin').replace('{t}', formatValue(last[0])).replace('{v}', formatValue(eT));
  $('essM').innerHTML = mtxt;
  // plots
  const ry = d.map(p => [p[0], p[1]]),
    yy = d.map(p => [p[0], p[2]]),
    ee = d.map(p => [p[0], p[1] - p[2]]);
  let lo = 0,
    hi = 0;
  for (const [, r, y] of d) {
    if (Number.isFinite(y)) {
      lo = Math.min(lo, r, y);
      hi = Math.max(hi, r, y);
    }
  }
  const acc = cssColor('--acc'),
    cR = cssColor('--cR'),
    cB = cssColor('--cB');
  plotCurves(
    $('c1'),
    T,
    axisLimits('YA', lo, hi, st),
    [
      [ry, cR, 2, [6, 4]],
      [yy, acc, 2.4]
    ],
    'r, y',
    null,
    st && state.inp > 0 && full ? (x, X, Y, W, H, L, Tp) => drawMagnifier(x, X, Y, W, H, L, Tp, d, T, eT) : null
  );
  let elo = 0,
    ehi = 0;
  for (const [, e] of ee)
    if (Number.isFinite(e)) {
      elo = Math.min(elo, e);
      ehi = Math.max(ehi, e);
    }
  if (Number.isFinite(ef)) {
    elo = Math.min(elo, ef);
    ehi = Math.max(ehi, ef);
  }
  plotCurves($('c2'), T, axisLimits('EA', elo, ehi, st), [[ee, cB, 2.2]], 'e', (x, X, Y, l, r) => {
    if (st && Number.isFinite(ef)) {
      x.strokeStyle = cssColor('--ink');
      x.setLineDash([4, 4]);
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(l, Y(ef));
      x.lineTo(r, Y(ef));
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = cssColor('--ink');
      x.font = '12px Geist,system-ui,sans-serif';
      x.textAlign = 'right';
      x.fillText('eₛₛ = ' + formatValue(ef), r - 4, Y(ef) + (Y(ef) > 30 ? -5 : 14));
    }
  });
  updateErrorTable(I, st);
  updateLegend();
}

/** Change the gain and update the controls. */
function setK(v, fromSlider) {
  state.K = v;
  if (!fromSlider) $('rK').value = Math.log10(Math.max(v, 1e-3));
  $('nK').value = +v.toPrecision(4);
  update();
}

/** Read a new G(s). ej: key of the example, if it is one. */
function setG(txt, ej) {
  try {
    const g = parseTransferFunction(txt);
    const N = lowestPower(g.d);
    if (N > 3) throw Error(tr('eTyp'));
    state.G = g;
    $('err').textContent = '';
    state.ej = ej || null;
    $('gin').value = txt;
    markPressed($('ej'), 'k', state.ej);
    state.T = null;
    state.YA = null;
    state.EA = null;
    const e = EXAMPLES.find(x => x[0] === ej);
    setK(e ? e[2] : state.K);
  } catch (e) {
    $('err').textContent = e.message;
  }
}
exampleButtons(EXAMPLES, e => setG(e[1], e[0]));
$('gin').addEventListener('change', () => setG($('gin').value));
$('rK').addEventListener('input', () => setK(+(10 ** +$('rK').value).toPrecision(3), true));
$('nK').addEventListener('change', () => {
  const v = parseFloat($('nK').value);
  if (Number.isFinite(v) && v > 0) setK(v);
  else $('nK').value = state.K;
});

/** Mark the selected input. */
function updateInputButtons() {
  for (const b of $('in').children) b.setAttribute('aria-pressed', +b.dataset.i === state.inp);
}
$('in').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.inp = +b.dataset.i;
  state.YA = null;
  state.EA = null;
  updateInputButtons();
  update();
});
$('nA').value = state.A;
$('nA').addEventListener('change', () => {
  const v = parseFloat($('nA').value);
  if (Number.isFinite(v) && v > 0) {
    state.A = v;
    state.YA = null;
    state.EA = null;
    update();
  } else $('nA').value = state.A;
});
window.onLang = () => {
  if (state.G) update();
};
applyI18n();
updateInputButtons();
setG(EXAMPLES[0][1], 't0');
redrawOnResize([$('c1')], () => state.G && update());

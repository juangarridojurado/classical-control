/* @include dom examples format canvas pointer polynomial complex transfer-function plant loop unstable */

// ---------- state
/** Examples: [key, G(s), dead time, initial K]. */
const EXAMPLES = [
  ['a', '1/(s(s+1))', 0, 1],
  ['b', '1/(s(s+1)(0.5s+1))', 0, 0.5],
  ['c', '1/(s(s+1))', 0.5, 0.5],
  ['d', '(s+0.2)/(s^2(s+3))', 0, 2],
  ['e', '1/(s(s^2+0.2s+1))', 0, 0.15]
];

/**
 * Current state. G: transfer function {n, d, gr: frequency range, fin: final value of the step response}; L0: dead
 * time of the example; Ld: added dead time; K: gain; ej: example; ref: stored reference response; T: time window; TU: the same if unstable; YA:
 * axis limits of the output; cur: last response.
 */
const state = { G: null, L0: 0, Ld: 0, K: 1, ej: 'a', ref: null, T: null, TU: null, YA: null };

/** Total dead time. */
const totalDelay = () => state.L0 + state.Ld;

/** Open loop K·G(jω)·e^(−jωL), as [real, imaginary]. */
function loopResponse(w) {
  let g = complexDiv(polyEval(state.G.n, [0, w]), polyEval(state.G.d, [0, w]));
  const a = -w * totalDelay();
  g = complexMul(g, [Math.cos(a), Math.sin(a)]);
  return [state.K * g[0], state.K * g[1]];
}

/** Frequency range of the Bode plot, from the poles and zeros, and its points per decade. */
function frequencyRange() {
  const rs = polyRoots(state.G.d)
    .concat(polyRoots(state.G.n))
    .map(([re, im]) => Math.hypot(re, im))
    .filter(m => m > 1e-9);
  let lo = rs.length ? Math.min(...rs) : 1,
    hi = rs.length ? Math.max(...rs) : 1;
  const w0 = 10 ** Math.floor(Math.log10(lo / 30)),
    w1 = 10 ** Math.ceil(Math.log10(hi * 30));
  return { w0, w1, points: 1000 / Math.log10(w1 / w0) };
}

/**
 * Extend the frequency range, by decades, if the gain takes the crossover out of it. It does not shrink until G changes,
 * so that the plots do not jump while the gain is dragged.
 */
function extendRange() {
  const { n, d, gr } = state.G,
    zeros = lowestPower(n),
    poles = lowestPower(d),
    gain = w => Math.hypot(...loopResponse(w));
  for (let i = 0; i < 30 && n.length < d.length && gain(gr.w1) >= 1; i++) gr.w1 *= 10;
  for (let i = 0; i < 30 && ((poles > zeros && gain(gr.w0) <= 1) || (zeros > poles && gain(gr.w0) >= 1)); i++) gr.w0 /= 10;
}

/** Continuous phase of the open loop at the frequencies W: unwrapped phase of G plus −ωL. */
function continuousPhase(W) {
  const out = [];
  let prev = null,
    off = 0;
  for (const w of W) {
    const g = complexDiv(polyEval(state.G.n, [0, w]), polyEval(state.G.d, [0, w]));
    let p = Math.atan2(g[1], g[0]);
    if (prev !== null) {
      while (p + off - prev > Math.PI) off -= 2 * Math.PI;
      while (p + off - prev < -Math.PI) off += 2 * Math.PI;
    }
    p += off;
    prev = p;
    out.push(p);
  }
  let k = 0;
  if (out[0] > 1e-6 + Math.PI / 2) k = -Math.ceil((out[0] - Math.PI / 2) / (2 * Math.PI));
  k -= unstableTurns(state.G.n, state.G.d);
  return out.map((p, i) => p + 2 * Math.PI * k - W[i] * totalDelay());
}

/**
 * Phase margin, in degrees, for a phase in degrees at the crossover: distance down to −180°. With a phase above 90°, which
 * several zeros may give, −1 is reached before, at 180°, and the margin is the distance to it.
 */
const phaseMargin = phase => phase + 180 - 360 * Math.max(0, Math.ceil((phase - 90 - 1e-6) / 360));

/**
 * Frequency analysis: grid W, phase ph, magnitude mag, closed loop T, phase margin pm, resonance Mr at wr and
 * bandwidth wbw.
 */
function analyseLoop() {
  extendRange();
  const { w0, w1, points } = state.G.gr,
    N = Math.round(points * Math.log10(w1 / w0)),
    W = [];
  for (let i = 0; i <= N; i++) W.push(w0 * (w1 / w0) ** (i / N));
  const ph = continuousPhase(W),
    mag = W.map(w => {
      const l = loopResponse(w);
      return Math.hypot(l[0], l[1]);
    });
  // with two unstable poles the phase goes up from −360°: the margin that counts is the closest to −180°
  const turns = unstableTurns(state.G.n, state.G.d);
  let pm = null;
  for (let i = 1; i <= N; i++) {
    if ((mag[i - 1] - 1) * (mag[i] - 1) <= 0 && mag[i - 1] !== mag[i]) {
      let a = W[i - 1],
        b = W[i];
      for (let j = 0; j < 60; j++) {
        const m = Math.sqrt(a * b),
          l = loopResponse(m);
        if ((Math.hypot(l[0], l[1]) - 1) * (mag[i - 1] - 1) > 0) a = m;
        else b = m;
      }
      const wc = Math.sqrt(a * b),
        f = (wc - W[i - 1]) / (W[i] - W[i - 1]),
        p = ph[i - 1] + f * (ph[i] - ph[i - 1]);
      const phase = (p * 180) / Math.PI,
        PM = phaseMargin(phase);
      if (!pm || (turns ? Math.abs(PM) < Math.abs(pm.pm) : PM < pm.pm)) pm = { wc, pm: PM, phase };
    }
  }
  // closed loop
  const T = W.map(w => {
    const l = loopResponse(w);
    const t = complexDiv(l, [1 + l[0], l[1]]);
    return Math.hypot(t[0], t[1]);
  });
  let Mr = 0,
    wr = 0;
  T.forEach((v, i) => {
    if (v > Mr) {
      Mr = v;
      wr = W[i];
    }
  });
  const T0 = T[0];
  let wbw = null;
  for (let i = 1; i <= N; i++)
    if (T[i - 1] >= T0 / Math.SQRT2 && T[i] < T0 / Math.SQRT2) {
      wbw = W[i - 1] + ((W[i] - W[i - 1]) * (T[i - 1] - T0 / Math.SQRT2)) / (T[i - 1] - T[i]);
      break;
    }
  // with a zero at the origin the closed loop has no static gain, the reference of the resonance peak and the bandwidth
  if (state.G.fin === 0) return { W, ph, mag, T, pm, Mr: null, wr, wbw: null };
  return { W, ph, mag, T, pm, Mr: Mr / T0, wr, wbw };
}

/**
 * Stability of the closed loop with dead time, with the Nyquist criterion: Z = P + n0/2 − Δ/π, where Δ is the change of
 * the angle of 1 + K·G(jω)·e^(−jωL) from ω = 0 to ω = ∞, P the unstable poles of G and n0 its poles at the origin.
 */
function isStableWithDelay() {
  const poles = polyRoots(state.G.d),
    sizes = poles.map(([re, im]) => Math.hypot(re, im)),
    all = sizes.concat(polyRoots(state.G.n).map(([re, im]) => Math.hypot(re, im))).filter(m => m > 1e-9),
    n0 = sizes.filter(m => m < 1e-9).length,
    P = poles.filter(([re, im]) => re > 1e-9 * (1 + Math.hypot(re, im))).length,
    lo = all.length ? Math.min(...all) : 1,
    hi = all.length ? Math.max(...all) : 1;
  const at = w => {
    const l = loopResponse(w);
    return { w, re: 1 + l[0], im: l[1], m: Math.hypot(l[0], l[1]) };
  };
  /** Change of angle from a to b. The interval is divided while the angle or the phase of the dead time change a lot. */
  const turn = (a, b, depth) => {
    const d = Math.atan2(a.re * b.im - a.im * b.re, a.re * b.re + a.im * b.im);
    const fast = Math.max(a.m, b.m) > 0.5 && (b.w - a.w) * totalDelay() > 0.5;
    if (depth > 24 || (!fast && Math.abs(d) < 0.4)) return d;
    const c = at(Math.sqrt(a.w * b.w));
    return turn(a, c, depth + 1) + turn(c, b, depth + 1);
  };
  // from a frequency where only the poles at the origin count (with several, 1 is negligible) to one where |K·G| is small
  let p = at(1e-5 * lo * Math.min(1, state.K)),
    total = 0,
    delayed = 0; // phase of the dead time while |K·G| > 1
  for (let i = 0; i < 600; i++) {
    const q = at(p.w * 1.08);
    if (Math.min(p.m, q.m) > 1) delayed += (q.w - p.w) * totalDelay();
    if (delayed > 100) return false; // tens of encirclements of −1, more than the poles and zeros can undo
    total += turn(p, q, 0);
    p = q;
    // with as many zeros as poles |K·G| does not end at 0, but it does not change any more
    if (p.w > 30 * hi && (p.m < 0.02 || state.G.n.length === state.G.d.length)) break;
  }
  total += Math.atan2(-p.im, p.re); // up to ω = ∞: 1 + K·G ends at 1, or stays around it if |K·G| < 1
  return p.m < 1 && Math.round(P + n0 / 2 - total / Math.PI) === 0;
}

// ---------- simulation
/** Longest number of steps for each point of the response. The fastest poles do not need more. */
const MAX_DIVISIONS = 60;

/** Number of steps for each point of the response, at a distance dt. */
function divisions(dt) {
  const fast = Math.max(1e-6, ...polyRoots(state.G.d).map(([re, im]) => Math.hypot(re, im)), state.K * 3);
  return Math.min(MAX_DIVISIONS, Math.max(1, Math.ceil((dt * fast) / 0.2)));
}

/** Closed-loop step response in [0, Tend], with the dead time at the plant input: rows [t, y]. */
function simulate(Tend) {
  const M = 3000,
    dt = Tend / M;
  const sub = divisions(dt),
    process = makeLoopPlant(state.G.n, state.G.d, totalDelay(), dt / sub),
    control = y => state.K * (1 - y);
  let y = process.start(control);
  const out = [[0, y]];
  for (let k = 1; k <= M; k++) {
    for (let j = 0; j < sub; j++) y = process.step(control(y), control);
    out.push([k * dt, y]);
    if (!Number.isFinite(y) || Math.abs(y) > 1e6) break;
  }
  return out;
}

/** Overshoot, peak, rise and settling times of a step response, relative to its final value (positive or negative). */
function stepMetrics(d) {
  const n = d.length - 1,
    yf = state.G.fin;
  if (!Number.isFinite(yf) || Math.abs(yf) < 1e-9) return { Mp: null, tp: null, tr100: null, tr1090: null, ts: null };
  const z = d.map(([t, y]) => [t, y / yf]);
  let mx = -Infinity,
    tp = 0;
  for (const [t, y] of z)
    if (y > mx) {
      mx = y;
      tp = t;
    }
  const cross = v => {
    for (let i = 1; i < z.length; i++)
      if (z[i][1] >= v && z[i - 1][1] < v) {
        const [t0, y0] = z[i - 1],
          [t1, y1] = z[i];
        return t0 + ((v - y0) / (y1 - y0)) * (t1 - t0);
      }
    return null;
  };
  const t100 = cross(1),
    t10 = cross(0.1),
    t90 = cross(0.9);
  let j = -1;
  for (let i = n; i >= 0; i--)
    if (Math.abs(z[i][1] - 1) > 0.02) {
      j = i;
      break;
    }
  return {
    Mp: mx > 1.0005 ? (mx - 1) * 100 : 0,
    tp: mx > 1.0005 ? tp : null,
    tr100: t100,
    tr1090: t10 != null && t90 != null ? t90 - t10 : null,
    ts: j < n ? (j < 0 ? 0 : z[j + 1][0]) : null
  };
}

// ---------- drawing
/** Number as shown in the texts of this tool. */
const formatValue = v => formatNumber(v, 3, { missing: '—', infinite: '—' });

/**
 * bodeScales: Scales of the last Bode plots, by canvas id.
 * handles: Positions of the draggable elements in the last drawing, in canvas pixels.
 */
const bodeScales = {},
  handles = {};

/** Draw a draggable dot. */
const drawHandle = (x, X, Y, c) => {
  x.fillStyle = c;
  x.strokeStyle = cssColor('--card');
  x.lineWidth = 2;
  x.beginPath();
  x.arc(X, Y, 6, 0, 7);
  x.fill();
  x.stroke();
};

/** Draw the magnitude and phase plots with the crossover and the phase margin. */
function drawBode(A) {
  const { w0, w1 } = state.G.gr,
    lw0 = Math.log10(w0),
    lw1 = Math.log10(w1),
    cc = $('cc').checked;
  const line = cssColor('--line'),
    line2 = cssColor('--line2'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB'),
    cA = cssColor('--cA');
  const db = A.mag.map(m => 20 * Math.log10(Math.max(m, 1e-300))),
    dbT = A.T.map(m => 20 * Math.log10(Math.max(m, 1e-300)));
  let dmax = Math.max(...db, 10),
    dmin = Math.min(Math.max(Math.min(...db), dmax - 120, -80), -20);
  if (cc) {
    dmax = Math.max(dmax, ...dbT);
  }
  const s = niceStep((dmax - dmin) / 4),
    D0 = Math.floor(dmin / s) * s,
    D1 = Math.ceil(dmax / s) * s;
  const phd = A.ph.map(p => (p * 180) / Math.PI);
  let p0 = Math.max(Math.min(...phd), -360 * (1 + unstableTurns(state.G.n, state.G.d))),
    p1 = Math.max(...phd, -90);
  p0 = Math.min(p0, -180);
  const ps = [45, 90, 180, 360].find(v => (p1 - p0) / v <= 5) || 720;
  const F0 = Math.floor(p0 / ps) * ps,
    F1 = Math.ceil(p1 / ps) * ps;
  const L = 46,
    R = 10;
  const one = (cv, series, lo, hi, stp, lab, ref, mark) => {
    const [x, W, H] = prepareCanvas(cv),
      Tp = 6,
      B = cv.id === 'cf' ? 22 : 8;
    const X = w => L + ((Math.log10(w) - lw0) / (lw1 - lw0)) * (W - L - R),
      Y = v => Tp + ((hi - v) / (hi - lo)) * (H - Tp - B);
    bodeScales[cv.id] = { X, Y, iX: px => 10 ** (lw0 + ((px - L) / (W - L - R)) * (lw1 - lw0)) };
    x.font = '11.5px Geist,system-ui,sans-serif';
    for (let e = Math.floor(lw0); e <= lw1; e++) {
      for (let k = 1; k < 10; k++) {
        const w = k * 10 ** e;
        if (w < w0 || w > w1) continue;
        x.strokeStyle = k === 1 ? line : line2;
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(X(w), Tp);
        x.lineTo(X(w), H - B);
        x.stroke();
      }
      if (cv.id === 'cf' && 10 ** e >= w0 * 0.999) {
        x.fillStyle = mute;
        x.textAlign = 'center';
        x.fillText(tickLabel(10 ** e), X(10 ** e), H - B + 14);
      }
    }
    for (let v = lo; v <= hi + 1e-9; v += stp) {
      x.strokeStyle = line;
      x.beginPath();
      x.moveTo(L, Y(v));
      x.lineTo(W - R, Y(v));
      x.stroke();
      x.fillStyle = mute;
      x.textAlign = 'right';
      x.fillText(tickLabel(v), L - 5, Y(v) + 4);
    }
    x.save();
    x.translate(11, Tp + (H - Tp - B) / 2);
    x.rotate(-Math.PI / 2);
    x.textAlign = 'center';
    x.fillStyle = mute;
    x.fillText(lab, 0, 0);
    x.restore();
    if (cv.id === 'cf') {
      x.textAlign = 'right';
      x.fillText('ω (rad/s)', W - R, H - 1);
    }
    x.save();
    x.beginPath();
    x.rect(L, Tp, W - L - R, H - Tp - B);
    x.clip();
    x.strokeStyle = ink;
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(L, Y(ref));
    x.lineTo(W - R, Y(ref));
    x.stroke();
    for (const [v, c, w, dash] of series) {
      x.strokeStyle = c;
      x.lineWidth = w;
      x.setLineDash(dash || []);
      x.beginPath();
      A.W.forEach((ww, i) => {
        const y = Y(v[i]);
        i ? x.lineTo(X(ww), y) : x.moveTo(X(ww), y);
      });
      x.stroke();
      x.setLineDash([]);
    }
    if (mark) mark(x, X, Y, Tp, H - B);
    x.restore();
    const hh = handles[cv.id];
    if (hh) drawHandle(x, hh[0], hh[1], cv.id === 'cm' ? ink : cB);
  };
  const pm = A.pm;
  const vline = (x, X, t, b) => {
    if (!pm) return;
    x.strokeStyle = mute;
    x.setLineDash([2, 3]);
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(X(pm.wc), t);
    x.lineTo(X(pm.wc), b);
    x.stroke();
    x.setLineDash([]);
  };
  const ref180 = pm ? -180 + 360 * Math.round((pm.phase + 180) / 360) : -180;
  handles.cm = handles.cf = null;
  one($('cm'), [[db, acc, 2.2]].concat(cc ? [[dbT, cA, 2, [6, 3]]] : []), D0, D1, s, 'dB', 0, (x, X, Y, t, b) => {
    vline(x, X, t, b);
    if (pm) {
      handles.cm = [X(pm.wc), Y(0)];
    }
    if (cc && A.Mr > 1.001) {
      x.fillStyle = cA;
      x.beginPath();
      x.arc(X(A.wr), Y(20 * Math.log10(A.Mr * A.T[0])), 4, 0, 7);
      x.fill();
    }
    if (cc && A.wbw) {
      x.fillStyle = cA;
      x.beginPath();
      x.arc(X(A.wbw), Y(20 * Math.log10(A.T[0] / Math.SQRT2)), 4, 0, 7);
      x.fill();
      x.font = '11.5px Geist,system-ui,sans-serif';
      x.textAlign = 'left';
      x.fillText('ωBW', X(A.wbw) + 6, Y(20 * Math.log10(A.T[0] / Math.SQRT2)) - 6);
    }
    if (cc && pm) {
      const w2 = 2 * pm.wc,
        l = loopResponse(w2),
        t = Math.hypot(l[0], l[1]) / Math.hypot(1 + l[0], l[1]);
      if (w2 <= w1 && t > 0) {
        const yy = Y(20 * Math.log10(t));
        x.strokeStyle = ink;
        x.fillStyle = cssColor('--card');
        x.lineWidth = 1.5;
        x.beginPath();
        x.arc(X(w2), yy, 3, 0, 7);
        x.fill();
        x.stroke();
        x.fillStyle = ink;
        x.font = '10.5px Geist,system-ui,sans-serif';
        x.textAlign = 'left';
        x.fillText('2ωc', X(w2) + 5, yy + 12);
      }
    }
  });
  one($('cf'), [[phd, acc, 2.2]], F0, F1, ps, '∠ (°)', ref180, (x, X, Y, t, b) => {
    vline(x, X, t, b);
    if (pm) {
      const p = pm.phase;
      x.strokeStyle = cB;
      x.fillStyle = cB;
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(X(pm.wc), Y(ref180));
      x.lineTo(X(pm.wc), Y(p));
      x.stroke();
      const d = Y(p) > Y(ref180) ? 1 : -1;
      x.beginPath();
      x.moveTo(X(pm.wc), Y(p));
      x.lineTo(X(pm.wc) - 4, Y(p) - 7 * d);
      x.lineTo(X(pm.wc) + 4, Y(p) - 7 * d);
      x.closePath();
      x.fill();
      x.font = '12px Geist,system-ui,sans-serif';
      x.textAlign = 'left';
      x.fillText(tr('pmS'), X(pm.wc) + 6, (Y(p) + Y(ref180)) / 2 + 4);
      handles.cf = [X(pm.wc), Y(p)];
    }
  });
  $('lb').innerHTML =
    `<span><span class="sw" style="border-color:var(--acc)"></span>${tr('lol')}</span>` +
    (cc
      ? `<span><span class="sw" style="border-color:var(--cA);border-top-style:dashed"></span>${tr('lcl')}</span>`
      : '');
}

/** Draw the step response d in the window T. st: the closed loop is stable. */
function drawStep(d, st, T) {
  const [x, W, H] = prepareCanvas($('cy'));
  const L = 44,
    R = 10,
    Tp = 8,
    B = 24;
  let lo = 0,
    hi = 1;
  for (const z of [d, state.ref && state.ref.d])
    if (z)
      for (const [, y] of z)
        if (Number.isFinite(y)) {
          lo = Math.min(lo, y);
          hi = Math.max(hi, y);
        }
  hi = Math.min(hi, 3);
  lo = Math.max(lo, -2);
  let A = state.YA;
  if (st && (!A || lo < A[0] || hi > A[1] || hi - lo < 0.4 * (A[1] - A[0]))) {
    const sp = hi - lo;
    A = state.YA = [lo - 0.04 * sp, hi + 0.12 * sp];
  }
  if (!st) A = unstableAxis(d);
  const [a, b] = A;
  const X = t => L + (t / T) * (W - L - R),
    Y = v => Tp + ((b - v) / (b - a)) * (H - Tp - B);
  const line = cssColor('--line'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cR = cssColor('--cR'),
    cB = cssColor('--cB');
  x.font = '12px Geist,system-ui,sans-serif';
  const s = niceStep(T / 8);
  for (let t = 0; t <= T + 1e-9; t += s) {
    x.strokeStyle = line;
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(X(t), Tp);
    x.lineTo(X(t), H - B);
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'center';
    x.fillText(tickLabel(t), X(t), H - B + 15);
  }
  const sy = niceStep((b - a) / 6);
  for (let v = Math.ceil(a / sy) * sy; v <= b + 1e-9; v += sy) {
    x.strokeStyle = line;
    x.beginPath();
    x.moveTo(L, Y(v));
    x.lineTo(W - R, Y(v));
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(tickLabel(v), L - 5, Y(v) + 4);
  }
  x.textAlign = 'right';
  x.fillText('t (s)', W - R, H - 2);
  x.save();
  x.beginPath();
  x.rect(L, Tp, W - L - R, H - Tp - B);
  x.clip();
  const yf = state.G.fin;
  x.fillStyle = cB;
  x.globalAlpha = 0.08;
  x.fillRect(L, Y(yf * 1.02), W - L - R, Y(yf * 0.98) - Y(yf * 1.02));
  x.globalAlpha = 1;
  x.setLineDash([4, 4]);
  x.strokeStyle = ink;
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(L, Y(yf));
  x.lineTo(W - R, Y(yf));
  x.stroke();
  x.setLineDash([]);
  const path = (z, c, w, dash) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.setLineDash(dash || []);
    x.beginPath();
    for (let i = 0; i < z.length; i++) {
      const [t, y] = z[i],
        yy = Y(y);
      i ? x.lineTo(X(t), yy) : x.moveTo(X(t), yy);
      if (!(yy > -2 * H && yy < 3 * H)) break;
    }
    x.stroke();
    x.setLineDash([]);
  };
  if (state.ref) path(state.ref.d, cR, 2, [6, 4]);
  path(d, st ? acc : acc, 2.4);
  x.restore();
  $('ly').innerHTML =
    `<span><span class="sw" style="border-color:var(--acc)"></span>y(t)</span>` +
    (state.ref
      ? `<span><span class="sw" style="border-color:var(--cR);border-top-style:dashed"></span>${tr('lref')} (MF = ${formatValue(state.ref.pm)}°)</span>`
      : '');
}

/** Table of measured values and estimates from the phase margin. */
function updateTable(A, m, st) {
  const pm = A.pm,
    xi = pm ? pm.pm / 100 : null,
    Mpf =
      xi != null && xi > 0 && xi < 1 ? 100 * Math.exp((-Math.PI * xi) / Math.sqrt(1 - xi * xi)) : xi >= 1 ? 0 : null,
    trf = pm ? Math.PI / (2 * pm.wc) : null,
    cc = $('cc').checked;
  let h = `<tr><th></th><th data-i18n="meas">${tr('meas')}</th><th>${tr('est')}</th></tr>`;
  h += `<tr><td>ξ</td><td>—</td><td>ξ ≈ ${tr('pmS')}/100 = ${formatValue(xi)}</td></tr>`;
  h += `<tr><td>M<sub>p</sub></td><td>${st && m.Mp != null ? formatValue(m.Mp) + ' %' : '—'}</td><td>e<sup>−πξ/√(1−ξ²)</sup> = ${formatValue(Mpf)} %</td></tr>`;
  h += `<tr><td>t<sub>r</sub> (0–100 %)</td><td>${st && m.tr100 != null ? formatValue(m.tr100) + ' s' : '—'}</td><td rowspan="2" style="vertical-align:middle">π/(2ω<sub>c</sub>) = ${formatValue(trf)} s<small>${tr('ord')}</small></td></tr>`;
  h += `<tr><td>t<sub>r</sub> (10–90 %)</td><td>${st && m.tr1090 != null ? formatValue(m.tr1090) + ' s' : '—'}</td></tr>`;
  h += `<tr><td>t<sub>s</sub> (2 %)</td><td>${st && m.ts != null ? formatValue(m.ts) + ' s' : '—'}</td><td>—</td></tr>`;
  if (cc)
    h += `<tr><td>M<sub>r</sub></td><td>${A.Mr == null ? '—' : `${formatValue(A.Mr)} (${formatValue(20 * Math.log10(A.Mr))} dB)`}</td><td>—</td></tr><tr><td>ω<sub>BW</sub></td><td>${A.Mr == null ? '—' : formatValue(A.wbw) + ' rad/s'}</td><td>${A.pm ? `ω<sub>c</sub> … 2ω<sub>c</sub> = ${formatValue(A.pm.wc)} … ${formatValue(2 * A.pm.wc)} rad/s` : '—'}</td></tr>`;
  $('tb').innerHTML = h;
}

/** Approximate settling time, from the slowest pole of the closed loop or, with dead time, of the open loop. */
function settlingEstimate() {
  const d = totalDelay() ? state.G.d : polyAdd(state.G.d, polyScale(state.G.n, state.K));
  const speeds = polyRoots(d)
    .map(([re]) => Math.abs(re))
    .filter(v => v > 1e-9);
  return (speeds.length ? 8 / Math.min(...speeds) : 0) + 12 * totalDelay() || 1;
}

/** Recalculate and redraw everything. */
function draw() {
  if (!state.G) return;
  const A = analyseLoop(),
    pm = A.pm;
  $('mf').innerHTML = pm
    ? `${tr('pmS')} = ${formatValue(pm.pm)}° &nbsp; ω<sub>c</sub> = ${formatValue(pm.wc)} rad/s`
    : tr('noWc');
  const cl = polyAdd(state.G.d, polyScale(state.G.n, state.K));
  const st = totalDelay()
    ? isStableWithDelay()
    : polyRoots(cl).every(([re, im]) => re < -1e-9 * (1 + Math.hypot(re, im)));
  // time window: fixed while the response fits
  if (!state.T || state.T < 3 * totalDelay()) {
    state.T = pm ? Math.min(1e4, roundUp(12 / pm.wc + 3 * totalDelay())) : 20;
    // without crossover frequency, a very fast loop would be only one point of that window
    if (!pm && settlingEstimate() < 0.1) state.T = roundUp(settlingEstimate());
    if (state.G.fin === 0) state.T = Math.max(state.T, Math.min(1e4, roundUp(settlingEstimate())));
  }
  let d,
    T = null;
  if (st) d = simulate(state.T);
  else {
    ({ T, d } = unstableResponse(simulate, state.T, state.TU));
    state.TU = T;
  }
  let m = stepMetrics(d);
  for (let it = 0; it < 4 && st && state.G.fin && (m.ts == null || m.ts > 0.85 * state.T) && state.T < 1e4; it++) {
    state.T = Math.min(1e4, roundUp(1.6 * (m.ts || state.T * 1.5)));
    d = simulate(state.T);
    m = stepMetrics(d);
  }
  if (st && state.G.fin && m.ts == null && settlingEstimate() > state.T) {
    state.T = Math.min(1e4, roundUp(settlingEstimate()));
    d = simulate(state.T);
    m = stepMetrics(d);
  }
  if (st && m.ts != null && m.ts < 0.12 * state.T) {
    state.T = roundUp(3 * m.ts);
    d = simulate(state.T);
    m = stepMetrics(d);
  }
  state.cur = { d, pm: pm ? pm.pm : null };
  const step = (T || state.T) / 3000;
  $('wr').textContent = (st ? '' : tr('unst') + ' ') +
    (isTooFast(w => Math.hypot(...loopResponse(w)), step / divisions(step), state.G.d) ? tr('tooFast') : '');
  drawBode(A);
  drawStep(d, st, T || state.T);
  updateTable(A, m, st);
}

// ---------- controls
/** Change the gain. from: control that made the change ('r' slider, 'n' number box), which is not rewritten. */
function setK(v, from) {
  state.K = v;
  if (from !== 'r') $('rK').value = Math.log10(v);
  if (from !== 'n') $('nK').value = +v.toPrecision(3);
  draw();
}

/** Change the added dead time. */
function setDelay(v, from) {
  state.Ld = v;
  if (from !== 'r') $('rL').value = v;
  if (from !== 'n') $('nL').value = +v.toPrecision(3);
  draw();
}

/** Read a new G(s) with dead time L0 and gain K. ej: key of the example, if it is one. */
function setG(txt, L0, K, ej) {
  try {
    const g = parseTransferFunction(txt);
    g.gr = null;
    state.G = g;
    state.L0 = L0;
    g.gr = frequencyRange();
    g.fin = finalValue(K);
    state.ej = ej || null;
    $('gin').value = txt;
    $('err').textContent = '';
    markPressed($('ej'), 'k', state.ej);
    state.T = state.TU = null;
    state.YA = null;
    state.ref = null;
    $('cl').disabled = true;
    state.K = 1;
    const l0 = loopResponse(state.G.gr.w0 * 1.3);
    const kf = 1 / Math.hypot(l0[0], l0[1]);
    $('rK').min = Math.log10(Math.min(K, Math.max(K / 100, isFinite(kf) ? kf : 0)));
    $('rK').max = Math.log10(K * 100);
    state.K = K;
    const A = analyseLoop();
    const wc = A.pm ? A.pm.wc : 1;
    const lm = roundUp(1.6 / wc);
    $('rL').max = lm;
    $('rL').step = lm / 400;
    $('nL').step = Math.min(0.1, niceStep(lm / 20));
    state.Ld = 0;
    $('rL').value = 0;
    $('nL').value = 0;
    setK(K);
  } catch (e) {
    $('err').textContent = e.message;
  }
}
exampleButtons(EXAMPLES, e => setG(e[1], e[2], e[3], e[0]));
$('gin').addEventListener('change', () => setG($('gin').value, 0, state.K));
$('rK').addEventListener('input', () => {
  const v = +(10 ** +$('rK').value).toPrecision(3);
  state.G.fin = finalValue(v);
  setK(v, 'r');
});
$('nK').addEventListener('change', () => {
  const v = parseFloat($('nK').value);
  if (v > 0) {
    state.G.fin = finalValue(v);
    setK(v, 'n');
  } else $('nK').value = state.K;
});

/** Final value of the closed-loop step response with gain K. */
function finalValue(K) {
  const g = state.G,
    n0 = lowestPower(g.d),
    m0 = lowestPower(g.n);
  if (n0 !== m0) return n0 > m0 ? 1 : 0;
  return (K * g.n[m0]) / g.d[n0] / (1 + (K * g.n[m0]) / g.d[n0]);
}
$('rL').addEventListener('input', () => setDelay(+$('rL').value, 'r'));
$('nL').addEventListener('change', () => {
  const v = parseFloat($('nL').value);
  if (Number.isFinite(v) && v >= 0) setDelay(v, 'n');
  else $('nL').value = state.Ld;
});
$('cc').addEventListener('change', draw);
// drag of ω_c (magnitude plot) and of the phase margin dot (phase plot)

/** Canvas where a drag is in progress. */
let dragged = null;

/** True if the pointer is on the draggable dot of the canvas. */
const isOnHandle = (cv, e) => {
  const h = handles[cv.id];
  if (!h) return false;
  const r = cv.getBoundingClientRect();
  return Math.hypot(e.clientX - r.left - h[0], e.clientY - r.top - h[1]) <= (e.pointerType === 'mouse' ? 10 : 20);
};

/** Take the crossover frequency to the pointer: K = 1/|G(jω)·e^(−jωL)|. */
function dragCrossover(cv, e) {
  const r = cv.getBoundingClientRect(),
    m = bodeScales[cv.id];
  if (!m) return;
  const { w0, w1 } = state.G.gr;
  const w = Math.min(w1, Math.max(w0, m.iX(e.clientX - r.left)));
  const K0 = state.K;
  state.K = 1;
  const l = loopResponse(w);
  state.K = K0;
  const g = Math.hypot(l[0], l[1]);
  if (!(g > 0)) return;
  const kmin = 10 ** +$('rK').min,
    kmax = 10 ** +$('rK').max;
  const v = +Math.min(kmax, Math.max(kmin, 1 / g)).toPrecision(4);
  state.G.fin = finalValue(v);
  setK(v);
}
for (const cv of [$('cm'), $('cf')]) {
  keepScrollUnless(cv, (px, py, touch) =>
    isOnHandle(cv, { clientX: touch.clientX, clientY: touch.clientY, pointerType: 'touch' })
  );
  cv.addEventListener('pointerdown', e => {
    if (!isOnHandle(cv, e)) return;
    dragged = cv;
    cv.setPointerCapture(e.pointerId);
    cv.style.cursor = 'grabbing';
    e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    if (dragged === cv) {
      dragCrossover(cv, e);
      return;
    }
    if (e.pointerType === 'mouse') cv.style.cursor = isOnHandle(cv, e) ? 'grab' : '';
  });
  const end = () => {
    if (dragged === cv) {
      dragged = null;
      cv.style.cursor = '';
    }
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
}
$('fx').addEventListener('click', () => {
  if (state.cur) {
    state.ref = state.cur;
    $('cl').disabled = false;
    draw();
  }
});
$('cl').addEventListener('click', () => {
  state.ref = null;
  $('cl').disabled = true;
  draw();
});
window.onLang = () => draw();
applyI18n();
setG(EXAMPLES[0][1], EXAMPLES[0][2], EXAMPLES[0][3], 'a');
redrawOnResize([$('cy'), $('cm')], draw);

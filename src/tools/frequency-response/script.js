/* @include dom examples format canvas pointer polynomial complex transfer-function plant */

// ---------- state
/** Examples: [key, G(s), dead time]. */
const EXAMPLES = [
  ['p1', '1/(s+1)', 0],
  ['p2', '1/(s^2+0.4s+1)', 0],
  ['p3', '1/(s(s+1))', 0],
  ['p4', '(s+1)/((0.1s+1)(10s+1))', 0],
  ['p5', '1/(s+1)', 1],
  ['p6', '(1-s)/(1+s)', 0]
];

/**
 * Current state. G: transfer function {n, d}; L: dead time; w: frequency ω; ej: example; tr: show the initial
 * transient; grid: frequency grid (see buildGrid); sweep: automatic sweep in progress; NY: limits of the Nyquist plot;
 * TW: time window.
 */
const state = { G: null, L: 0, w: 1, ej: 'p1', tr: false, grid: null, sweep: null, NY: null, YA: null };

/** G(jω) with dead time, as [real, imaginary]. */
function frequencyResponse(w) {
  const ev = p => {
    let re = 0,
      im = 0,
      pr = 1,
      pi = 0;
    for (const c of p) {
      re += c * pr;
      im += c * pi;
      const t = -pi * w;
      pi = pr * w;
      pr = t;
    }
    return [re, im];
  };
  if (isUnbounded(w)) return [Infinity, 0];
  const [a, b] = ev(state.G.n),
    [c, d] = ev(state.G.d),
    den = c * c + d * d || 1e-300;
  let re = (a * c + b * d) / den,
    im = (b * c - a * d) / den;
  if (state.L > 0) {
    const ca = Math.cos(w * state.L),
      sa = -Math.sin(w * state.L);
    [re, im] = [re * ca - im * sa, re * sa + im * ca];
  }
  return [re, im];
}

/** True if G(s) has a pole at jω: the output grows without limit and G(jω) is not defined. */
function isUnbounded(w) {
  const d = state.G.d,
    value = polyEval(d, [0, w]);
  return Math.hypot(...value) <= 1e-14 * d.reduce((sum, v, i) => sum + Math.abs(v) * w ** i, 0);
}

/** Phase of G without dead time, between −π and π. */
function rationalPhase(w) {
  const g = complexDiv(polyEval(state.G.n, [0, w]), polyEval(state.G.d, [0, w]));
  return Math.atan2(g[1], g[0]);
}

/**
 * Frequency grid from w0 to w1 with modulus m and continuous phase ph at each point; pr is the phase without the dead
 * time, which could turn several times between two points.
 */
function buildGrid() {
  const rs = polyRoots(state.G.d)
    .concat(polyRoots(state.G.n))
    .map(([re, im]) => Math.hypot(re, im))
    .filter(m => m > 1e-9);
  let lo = rs.length ? Math.min(...rs) : 1,
    hi = rs.length ? Math.max(...rs) : 1;
  const hp = hi;
  if (state.L > 0) hi = Math.max(hi, 10 / state.L);
  const w0 = 10 ** Math.floor(Math.log10(lo / 30));
  let w1 = 10 ** Math.ceil(Math.log10(hi * 30));
  if (state.L > 0)
    w1 = Math.min(w1, Math.max(10 ** Math.ceil(Math.log10(5 / state.L)), 10 ** Math.ceil(Math.log10(3 * hp))));
  const N = 800,
    pts = [];
  const ratio = Math.log(w1 / w0) / N,
    ws = [];
  for (let i = 0; i <= N; i++) ws.push(w0 * (w1 / w0) ** (i / N));
  // at high frequencies, points close enough to follow the dead time
  const first = state.L > 0 ? 1.5 / state.L / ratio : Infinity;
  if (first < w1) {
    while (ws.length && ws[ws.length - 1] > first) ws.pop();
    for (let w = first; w < w1; w += Math.max(1.5 / state.L, w1 / 20000)) ws.push(w);
    ws.push(w1);
  }
  let prev = null,
    off = 0;
  for (const w of ws) {
    if (isUnbounded(w)) continue;
    const g = frequencyResponse(w),
      m = Math.hypot(g[0], g[1]);
    let ph = rationalPhase(w);
    if (prev !== null) {
      while (ph + off - prev > Math.PI) off -= 2 * Math.PI;
      while (ph + off - prev < -Math.PI) off += 2 * Math.PI;
    }
    ph += off;
    prev = ph;
    pts.push({ w, re: g[0], im: g[1], m, ph: ph - w * state.L, pr: ph });
  }
  // initial phase in (−360°, 0°], unless it clearly starts with phase lead
  const s0 = pts[0].ph;
  let k = 0;
  if (s0 > 1e-6 + Math.PI / 2) k = -Math.ceil((s0 - Math.PI / 2) / (2 * Math.PI));
  else if (s0 < -2 * Math.PI) k = Math.floor(-s0 / (2 * Math.PI));
  k -= unstableTurns(state.G.n, state.G.d);
  for (const p of pts) {
    p.ph += 2 * Math.PI * k;
    p.pr += 2 * Math.PI * k;
  }
  state.grid = { w0, w1, pts };
}

/** Phase of G(jω) in radians, on the same branch as the continuous phase of the grid. */
function phaseAt(w) {
  const raw = rationalPhase(w),
    P = state.grid.pts;
  let i = 0;
  while (i < P.length - 1 && P[i + 1].w < w) i++;
  const ref = P[Math.min(i, P.length - 1)].pr;
  return raw + 2 * Math.PI * Math.round((ref - raw) / (2 * Math.PI)) - w * state.L;
}

// ---------- format and drawing
/** Number as shown in the texts of this tool. */
const formatValue = v => formatNumber(v, 4);

// ---------- time response
/** Input and output for the current ω: {T: window, P: period, M: amplitude ratio, ph: phase, inp, out}. */
function timeData() {
  const w = state.w,
    P = (2 * Math.PI) / w,
    g = frequencyResponse(w),
    M = Math.hypot(g[0], g[1]),
    ph = phaseAt(w);
  // fixed window while it holds between 2 and 12 periods; otherwise, back to 4 periods
  if (!state.TW || state.TW / P < 2 || state.TW / P > 12) state.TW = 4 * P;
  let T = state.TW;
  if (state.tr) {
    let slow = Infinity;
    for (const [re] of polyRoots(state.G.d)) if (re < -1e-9) slow = Math.min(slow, -re);
    if (Number.isFinite(slow)) T = Math.max(T, 6 / slow + state.L);
    T = Math.min(T, 40 * P);
  }
  const N = Math.min(8000, Math.max(1200, Math.ceil((T / P) * 80)));
  const dt = T / N,
    inp = [],
    out = [];
  if (!state.tr) {
    for (let i = 0; i <= N; i++) {
      const t = i * dt;
      inp.push([t, Math.sin(w * t)]);
      if (Number.isFinite(M)) out.push([t, M * Math.sin(w * t + ph)]); // if not, there is no steady state
    }
  } else {
    const pl = makePlant(state.G.n, state.G.d);
    const fast = Math.max(1e-6, ...polyRoots(state.G.d).map(([re, im]) => Math.hypot(re, im)), w);
    const sub = Math.max(1, Math.ceil((dt * fast) / 0.25)),
      h = dt / sub;
    const ys = [pl.out(pl.x, 0)];
    let t = 0;
    for (let i = 1; i <= N; i++) {
      if (sub > 50) {
        pl.jump(Math.sin(w * t), Math.sin(w * (t + dt)), dt);
        t += dt;
      } else for (let j = 0; j < sub; j++) {
        pl.step(Math.sin(w * (t + h / 2)), h);
        t += h;
      }
      ys.push(pl.out(pl.x, Math.sin(w * i * dt)));
    }
    const nd = Math.round(state.L / dt);
    for (let i = 0; i <= N; i++) {
      inp.push([i * dt, Math.sin(w * i * dt)]);
      out.push([i * dt, i - nd >= 0 ? ys[i - nd] : 0]);
    }
  }
  return { T, P, M, ph, inp, out };
}

/** Draw the sine wave plot and return its data. */
function drawTime() {
  const D = timeData(),
    [x, W, H] = prepareCanvas($('ct'));
  const L = 44,
    R = 10,
    Tp = 10,
    B = 24;
  let A = Math.max(1, Number.isFinite(D.M) ? D.M : 1);
  if (state.tr) for (const [, y] of D.out) if (Number.isFinite(y)) A = Math.max(A, Math.abs(y));
  A *= 1.3;
  const X = t => L + (t / D.T) * (W - L - R),
    Y = v => Tp + ((A - v) / (2 * A)) * (H - Tp - B);
  const line = cssColor('--line'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cR = cssColor('--cR'),
    cB = cssColor('--cB');
  x.font = '12px Geist,system-ui,sans-serif';
  const st = niceStep(D.T / 8);
  for (let t = 0; t <= D.T + 1e-12; t += st) {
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
  const sy = niceStep((2 * A) / 5);
  for (let v = Math.ceil(-A / sy) * sy; v <= A + 1e-12; v += sy) {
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
  const path = (z, c, w, dash) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.setLineDash(dash || []);
    x.beginPath();
    z.forEach(([t, y], i) => (i ? x.lineTo(X(t), Y(y)) : x.moveTo(X(t), Y(y))));
    x.stroke();
    x.setLineDash([]);
  };
  path(D.inp, cR, 2);
  path(D.out, acc, 2.4);
  // marks: amplitudes and delay between peaks (in steady state)
  if (!state.tr && Number.isFinite(D.M)) {
    const w = state.w,
      nP = Math.floor(D.T / D.P);
    let del = D.ph <= 0 ? (-D.ph % (2 * Math.PI)) / w : -D.ph / w;
    const kmax = Math.floor((D.T - Math.max(del, 0) - Math.PI / 2 / w) / D.P);
    const k = Math.max(0, Math.min(kmax, Math.floor(nP / 2) - 1));
    const tin = (Math.PI / 2 + 2 * Math.PI * k) / w;
    const tout = tin + del;
    x.setLineDash([4, 4]);
    x.lineWidth = 1;
    x.strokeStyle = cR;
    x.beginPath();
    x.moveTo(L, Y(1));
    x.lineTo(W - R, Y(1));
    x.stroke();
    x.strokeStyle = acc;
    x.beginPath();
    x.moveTo(L, Y(D.M));
    x.lineTo(W - R, Y(D.M));
    x.stroke();
    x.setLineDash([]);
    const dot = (t, v, c) => {
      x.fillStyle = c;
      x.beginPath();
      x.arc(X(t), Y(v), 4, 0, 7);
      x.fill();
    };
    dot(tin, 1, cR);
    dot(tout, D.M, acc);
    const ya = Math.min(Y(1), Y(D.M)) - 12;
    x.strokeStyle = cB;
    x.fillStyle = cB;
    x.lineWidth = 1.3;
    x.beginPath();
    x.moveTo(X(tin), ya);
    x.lineTo(X(tout), ya);
    x.stroke();
    for (const [t, s] of [
      [tin, -1],
      [tout, 1]
    ])
      if (Math.abs(X(tout) - X(tin)) > 8) {
        x.beginPath();
        x.moveTo(X(t), ya);
        x.lineTo(X(t) + 6 * s, ya - 4);
        x.lineTo(X(t) + 6 * s, ya + 4);
        x.closePath();
        x.fill();
      }
    x.setLineDash([2, 3]);
    x.beginPath();
    x.moveTo(X(tin), ya);
    x.lineTo(X(tin), Y(1));
    x.moveTo(X(tout), ya);
    x.lineTo(X(tout), Y(D.M));
    x.stroke();
    x.setLineDash([]);
    x.font = '12px Geist,system-ui,sans-serif';
    x.textAlign = 'left';
    x.fillText('Δt', Math.max(X(tin), X(tout)) + 8, ya + 4);
  }
  x.restore();
  $('leg').innerHTML =
    `<span><span class="sw" style="border-color:var(--cR)"></span>${tr('lin')}</span><span><span class="sw" style="border-color:var(--acc)"></span>${tr('lout')}</span>`;
  return D;
}

// ---------- Bode plot
/** Scale of the last Bode plot, to convert pixels into frequencies. */
let bodeScale = null;

/** Draw the magnitude and phase plots. */
function drawBode() {
  const G = state.grid,
    P = G.pts,
    lw0 = Math.log10(G.w0),
    lw1 = Math.log10(G.w1);
  const line = cssColor('--line'),
    line2 = cssColor('--line2'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB');
  const db = P.map(p => 20 * Math.log10(Math.max(p.m, 1e-300)));
  let dmax = Math.max(...db),
    dmin = Math.min(...db);
  dmin = Math.max(dmin, dmax - 100);
  if (dmax - dmin < 20) {
    const c = (dmax + dmin) / 2;
    dmax = c + 10;
    dmin = c - 10;
  }
  let s = niceStep((dmax - dmin) / 4 || 10);
  const D0 = Math.floor(dmin / s) * s,
    D1 = Math.ceil(dmax / s) * s + (Math.ceil(dmax / s) * s - dmax < s * 0.2 ? s : 0);
  const ph = P.map(p => (p.ph * 180) / Math.PI);
  let p0 = Math.min(...ph),
    p1 = Math.max(...ph);
  const ps = [45, 90, 180, 360, 720, 1440].find(v => (p1 - p0) / v <= 5) || 2880;
  const F0 = Math.floor(p0 / ps) * ps - (p0 - Math.floor(p0 / ps) * ps < 10 ? ps : 0),
    F1 = Math.ceil(p1 / ps) * ps + (Math.ceil(p1 / ps) * ps - p1 < 10 ? ps : 0);
  const L = 46,
    R = 10;
  const one = (cv, vals, lo, hi, stp, lab, cur) => {
    const [x, W, H] = prepareCanvas(cv),
      Tp = 6,
      B = cv.id === 'cf' ? 22 : 8;
    const X = w => L + ((Math.log10(w) - lw0) / (lw1 - lw0)) * (W - L - R),
      Y = v => Tp + ((hi - v) / (hi - lo)) * (H - Tp - B);
    bodeScale = { X, L, R, W, lw0, lw1 };
    x.font = '11.5px Geist,system-ui,sans-serif';
    for (let e = Math.floor(lw0); e <= lw1; e++) {
      for (let k = 1; k < 10; k++) {
        const w = k * 10 ** e;
        if (w < G.w0 || w > G.w1) continue;
        x.strokeStyle = k === 1 ? line : line2;
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(X(w), Tp);
        x.lineTo(X(w), H - B);
        x.stroke();
      }
      if (cv.id === 'cf' && 10 ** e >= G.w0 * 0.999) {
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
    x.strokeStyle = acc;
    x.lineWidth = 2.2;
    x.beginPath();
    P.forEach((p, i) => {
      const y = Y(vals[i]);
      i ? x.lineTo(X(p.w), y) : x.moveTo(X(p.w), y);
    });
    x.stroke();
    x.strokeStyle = cB;
    x.lineWidth = 1.2;
    x.setLineDash([4, 3]);
    x.beginPath();
    x.moveTo(X(state.w), Tp);
    x.lineTo(X(state.w), H - B);
    x.stroke();
    x.setLineDash([]);
    x.fillStyle = cB;
    x.beginPath();
    x.arc(X(state.w), Y(cur), 5, 0, 7);
    x.fill();
    x.restore();
  };
  const g = frequencyResponse(state.w);
  one($('cm'), db, D0, D1, s, '|G| (dB)', 20 * Math.log10(Math.hypot(g[0], g[1])));
  one($('cf'), ph, F0, F1, ps, '∠G (°)', (phaseAt(state.w) * 180) / Math.PI);
}

// ---------- Nyquist plot
/** Limits of the Nyquist plot. */
function nyquistLimits() {
  const P = state.grid.pts;
  const rs = polyRoots(state.G.d)
    .map(([re, im]) => Math.hypot(re, im))
    .filter(m => m > 1e-9);
  const integ = polyRoots(state.G.d).some(([re, im]) => Math.hypot(re, im) < 1e-9);
  const wc = integ ? 0.3 * (rs.length ? Math.min(...rs) : 1) : 0;
  let x0 = 0,
    x1 = 0,
    y0 = 0,
    y1 = 0;
  for (const p of P)
    if (p.w >= wc) {
      x0 = Math.min(x0, p.re);
      x1 = Math.max(x1, p.re);
      y0 = Math.min(y0, p.im, -p.im);
      y1 = Math.max(y1, p.im, -p.im);
    }
  const sp = Math.max(x1 - x0, y1 - y0, 1e-6);
  return { x0: x0 - 0.1 * sp, x1: x1 + 0.1 * sp, y0: y0 - 0.1 * sp, y1: y1 + 0.1 * sp };
}

/** Scale of the last Nyquist plot. */
let nyquistScale = null;

/** Draw the Nyquist plot with the vector G(jω). */
function drawNyquist() {
  const [x, W, H] = prepareCanvas($('cn'));
  const D = state.NY || (state.NY = nyquistLimits());
  const p = 10;
  const sc = Math.min((W - 2 * p) / (D.x1 - D.x0), (H - 2 * p) / (D.y1 - D.y0));
  const cx = W / 2 - ((D.x0 + D.x1) / 2) * sc,
    cy = H / 2 + ((D.y0 + D.y1) / 2) * sc,
    X = v => cx + v * sc,
    Y = v => cy - v * sc;
  nyquistScale = { X, Y };
  const line = cssColor('--line'),
    line2 = cssColor('--line2'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB'),
    cR = cssColor('--cR');
  x.fillStyle = cssColor('--bg');
  x.fillRect(0, 0, W, H);
  const xr0 = -cx / sc,
    xr1 = (W - cx) / sc,
    yr0 = (cy - H) / sc,
    yr1 = cy / sc;
  const st = niceStep((xr1 - xr0) / 6);
  x.strokeStyle = line2;
  x.lineWidth = 1;
  for (let v = Math.ceil(xr0 / st) * st; v <= xr1; v += st) {
    x.beginPath();
    x.moveTo(X(v), 0);
    x.lineTo(X(v), H);
    x.stroke();
  }
  for (let v = Math.ceil(yr0 / st) * st; v <= yr1; v += st) {
    x.beginPath();
    x.moveTo(0, Y(v));
    x.lineTo(W, Y(v));
    x.stroke();
  }
  x.strokeStyle = mute;
  x.beginPath();
  x.moveTo(0, Y(0));
  x.lineTo(W, Y(0));
  x.moveTo(X(0), 0);
  x.lineTo(X(0), H);
  x.stroke();
  x.fillStyle = mute;
  x.font = '11px Geist,system-ui,sans-serif';
  x.textAlign = 'center';
  for (let v = Math.ceil(xr0 / st) * st; v <= xr1; v += st)
    if (Math.abs(v) > st / 2) x.fillText(tickLabel(v), X(v), Y(0) + 13);
  x.textAlign = 'right';
  x.fillText('Re', W - 4, Y(0) - 5);
  x.textAlign = 'left';
  x.fillText('Im', X(0) + 5, 12);
  const P = state.grid.pts;
  x.strokeStyle = cR;
  x.lineWidth = 1.2;
  x.setLineDash([4, 4]);
  x.beginPath();
  P.forEach((q, i) => (i ? x.lineTo(X(q.re), Y(-q.im)) : x.moveTo(X(q.re), Y(-q.im))));
  x.stroke();
  x.setLineDash([]);
  x.strokeStyle = acc;
  x.lineWidth = 2.2;
  x.beginPath();
  P.forEach((q, i) => (i ? x.lineTo(X(q.re), Y(q.im)) : x.moveTo(X(q.re), Y(q.im))));
  x.stroke();
  // arrows in the direction of increasing ω
  x.fillStyle = acc;
  for (const f of [0.35, 0.6]) {
    const i = Math.floor(f * (P.length - 1)),
      a = P[i],
      b = P[i + 3];
    const ang = Math.atan2(Y(b.im) - Y(a.im), X(b.re) - X(a.re));
    if (!Number.isFinite(ang)) continue;
    const px = X(a.re),
      py = Y(a.im);
    if (px < 0 || px > W || py < 0 || py > H) continue;
    x.save();
    x.translate(px, py);
    x.rotate(ang);
    x.beginPath();
    x.moveTo(6, 0);
    x.lineTo(-5, -5);
    x.lineTo(-5, 5);
    x.closePath();
    x.fill();
    x.restore();
  }
  // vector G(jω)
  const g = frequencyResponse(state.w),
    M = Math.hypot(g[0], g[1]),
    ph = phaseAt(state.w);
  x.strokeStyle = cB;
  x.fillStyle = cB;
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(X(0), Y(0));
  x.lineTo(X(g[0]), Y(g[1]));
  x.stroke();
  const ang = Math.atan2(Y(g[1]) - Y(0), X(g[0]) - X(0));
  x.save();
  x.translate(X(g[0]), Y(g[1]));
  x.rotate(ang);
  x.beginPath();
  x.moveTo(0, 0);
  x.lineTo(-10, -5);
  x.lineTo(-10, 5);
  x.closePath();
  x.fill();
  x.restore();
  // arc of the angle
  const ra = Math.min(34, 0.4 * M * sc);
  if (ra > 8) {
    const a = Math.atan2(g[1], g[0]);
    x.lineWidth = 1.2;
    x.beginPath();
    x.arc(X(0), Y(0), ra, 0, -a, a > 0);
    x.stroke();
    x.font = '12px Geist,system-ui,sans-serif';
    x.textAlign = 'left';
    x.fillText('φ', X(0) + ra * Math.cos(-a / 2) + 4, Y(0) + ra * Math.sin(-a / 2) + 4);
  }
  x.font = '12px Geist,system-ui,sans-serif';
  x.textAlign = 'left';
  x.fillText('|G|', (X(0) + X(g[0])) / 2 + 6, (Y(0) + Y(g[1])) / 2 - 6);
  x.fillStyle = ink;
  x.font = '11px Geist,system-ui,sans-serif';
  x.textAlign = 'right';
  x.fillText('ω = ' + formatValue(P[0].w), X(P[0].re) - 4, Y(P[0].im) + 16);
}

// ---------- table
/** Table of values at the current ω. */
function updateTable(D) {
  const g = frequencyResponse(state.w),
    M = Math.hypot(g[0], g[1]),
    ph = phaseAt(state.w);
  if (!Number.isFinite(M)) {
    $('kt').innerHTML = `<tr><td>|G(jω)|</td><td>∞</td></tr><tr><td colspan="2"><small>${tr('unb')}</small></td></tr>`;
    return;
  }
  $('kt').innerHTML =
    `<tr><td>|G(jω)|</td><td>${formatValue(M)} &nbsp;(${formatValue(20 * Math.log10(M))} dB)</td></tr><tr><td>φ = ∠G(jω)</td><td>${formatValue((ph * 180) / Math.PI)}°</td></tr>` +
    `<tr><td>Re G(jω)</td><td>${formatValue(g[0])}</td></tr><tr><td>Im G(jω)</td><td>${formatValue(g[1])}</td></tr>` +
    `<tr><td>${tr('per')}</td><td>${formatValue((2 * Math.PI) / state.w)} s</td></tr><tr><td>Δt = −φ/ω</td><td>${formatValue(-ph / state.w)} s</td></tr>`;
}

/** Redraw everything. */
function draw() {
  if (!state.G) return;
  const D = drawTime();
  drawBode();
  drawNyquist();
  updateTable(D);
}

// ---------- controls
/** Change ω. from: control that made the change ('r' slider, 'n' number box), which is not rewritten. */
function setFrequency(w, from) {
  const asked = w;
  w = Math.min(state.grid.w1, Math.max(state.grid.w0, w));
  if (w !== asked) from = from === 'n' ? null : from; // the box shows the limit used in the calculations
  state.w = w;
  if (from !== 'r') $('rW').value = Math.log10(w);
  if (from !== 'n') $('nW').value = +w.toPrecision(3);
  draw();
}

/** Range of the ω slider. */
function setSliderRange() {
  const r = $('rW');
  r.min = Math.log10(state.grid.w0);
  r.max = Math.log10(state.grid.w1);
}

/** Read a new G(s) with dead time L. ej: key of the example, if it is one. */
function setG(txt, L, ej) {
  try {
    const g = parseTransferFunction(txt);
    state.G = g;
    state.L = L;
    $('nL').value = L;
    state.ej = ej || null;
    $('gin').value = txt;
    $('err').textContent = '';
    markPressed($('ej'), 'k', state.ej);
    stopSweep();
    buildGrid();
    state.NY = null;
    state.TW = null;
    setSliderRange();
    setFrequency(1);
  } catch (e) {
    $('err').textContent = e.message;
  }
}
exampleButtons(EXAMPLES, e => setG(e[1], e[2], e[0]));
$('gin').addEventListener('change', () => setG($('gin').value, state.L));
$('nL').addEventListener('change', () => {
  const v = parseFloat($('nL').value);
  if (Number.isFinite(v) && v >= 0) setG((state.txt = $('gin').value), v, null);
  else $('nL').value = state.L;
});
$('rW').addEventListener('input', () => {
  stopSweep();
  setFrequency(10 ** +$('rW').value, 'r');
});
$('nW').addEventListener('change', () => {
  const v = parseFloat($('nW').value);
  if (v > 0) {
    stopSweep();
    setFrequency(v, 'n');
  } else $('nW').value = +state.w.toPrecision(3);
});
$('tr').addEventListener('change', e => {
  state.tr = e.target.checked;
  draw();
});
// sweep

/** Stop the automatic sweep of ω. */
function stopSweep() {
  if (state.sweep) {
    cancelAnimationFrame(state.sweep.id);
    state.sweep = null;
    $('sw').setAttribute('aria-pressed', false);
    $('sw').textContent = tr('swp');
  }
}
$('sw').addEventListener('click', () => {
  if (state.sweep) {
    stopSweep();
    return;
  }
  const l0 = Math.log10(state.grid.w0),
    l1 = Math.log10(state.grid.w1);
  let lw = Math.log10(state.w);
  if (lw >= l1 - 0.01) lw = l0;
  const sp = (l1 - l0) / 14;
  let last = performance.now();
  state.sweep = {};
  $('sw').setAttribute('aria-pressed', true);
  $('sw').textContent = tr('stop');
  const f = now => {
    lw += (sp * (now - last)) / 1000;
    last = now;
    if (lw >= l1) {
      setFrequency(10 ** l1);
      stopSweep();
      return;
    }
    setFrequency(10 ** lw);
    state.sweep.id = requestAnimationFrame(f);
  };
  state.sweep.id = requestAnimationFrame(f);
});

/**
 * Choose ω by clicking or dragging on a plot. With the finger, dragging must start close to the current point (near);
 * a short tap elsewhere jumps there; otherwise the page scrolls.
 */
function pickFrequencyOn(cv, near, pick) {
  let dn = false,
    tap = null;
  keepScrollUnless(cv, (px, py, touch) => near(touch));
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && !near(e)) {
      tap = { x: e.clientX, y: e.clientY, t: performance.now() };
      return;
    }
    dn = true;
    cv.setPointerCapture(e.pointerId);
    pick(e);
  });
  cv.addEventListener('pointermove', e => {
    if (dn) pick(e);
  });
  cv.addEventListener('pointerup', e => {
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 && performance.now() - tap.t < 500) pick(e);
    tap = null;
    dn = false;
  });
  cv.addEventListener('pointercancel', () => {
    tap = null;
    dn = false;
  });
}
for (const id of ['cm', 'cf']) {
  const cv = $(id);
  const pick = e => {
    if (!bodeScale) return;
    const r = cv.getBoundingClientRect(),
      px = e.clientX - r.left;
    const u = (px - bodeScale.L) / (bodeScale.W - bodeScale.L - bodeScale.R);
    stopSweep();
    setFrequency(10 ** (bodeScale.lw0 + u * (bodeScale.lw1 - bodeScale.lw0)));
  };
  const near = e => {
    if (!bodeScale) return false;
    const r = cv.getBoundingClientRect(),
      px = e.clientX - r.left,
      mx =
        bodeScale.L +
        ((Math.log10(state.w) - bodeScale.lw0) / (bodeScale.lw1 - bodeScale.lw0)) *
          (bodeScale.W - bodeScale.L - bodeScale.R);
    return Math.abs(px - mx) < 18;
  };
  pickFrequencyOn(cv, near, pick);
}
// click on the Nyquist curve
{
  const cv = $('cn');
  const pick = e => {
    if (!nyquistScale) return;
    const r = cv.getBoundingClientRect(),
      px = e.clientX - r.left,
      py = e.clientY - r.top;
    let best = null,
      bd = 1e9;
    for (const p of state.grid.pts) {
      const d = Math.hypot(nyquistScale.X(p.re) - px, nyquistScale.Y(p.im) - py);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best && bd < 30) {
      stopSweep();
      setFrequency(best.w);
    }
  };
  const near = e => {
    if (!nyquistScale) return false;
    const r = cv.getBoundingClientRect(),
      px = e.clientX - r.left,
      py = e.clientY - r.top;
    let cur = null,
      bw = 1e9;
    for (const p of state.grid.pts) {
      const d = Math.abs(Math.log(p.w / state.w));
      if (d < bw) {
        bw = d;
        cur = p;
      }
    }
    return cur && Math.hypot(nyquistScale.X(cur.re) - px, nyquistScale.Y(cur.im) - py) < 20;
  };
  pickFrequencyOn(cv, near, pick);
}
window.onLang = () => {
  if (!state.sweep) $('sw').textContent = tr('swp');
  draw();
};
applyI18n();
setG(EXAMPLES[0][1], 0, 'p1');
redrawOnResize([$('ct'), $('cn')], draw);

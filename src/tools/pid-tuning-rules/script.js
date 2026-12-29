/* @include dom canvas pointer random */

/**
 * "Real" processes, unknown to the student: K·e^(−Ls)/∏(T_i·s + 1), with t in minutes, operating point, durations and
 * default steps.
 */
const PROCESSES = {
  h: { K: 0.8, T: [8, 1], L: 2, pv0: 10, u0: 30, u1: 45, dur: 50, cl: 80, dsp: 10, ld: -10 },
  i: { K: 1.5, T: [10, 3, 1], L: 0.5, pv0: 5, u0: 30, u1: 40, dur: 70, cl: 80, dsp: 5, ld: -5 },
  f: { K: -0.75, T: [3, 2], L: 6, pv0: 92.5, u0: 30, u1: 45, dur: 50, cl: 120, dsp: -5, ld: 10 }
};

/** Time of the step in the test (min). */
const STEP_TIME = 5;

/**
 * Current state. proc: process; u0, u1: initial and final OP of the test; nz: noise; seed: seed of the noise; data:
 * test data [t, measured PV, PV, OP]; G: construction of the student (lines y0, y1 and points A, B of the tangent);
 * yr: vertical range of the test; M: model K, L, T written by the student; showM, showS: show the model and the
 * solution; sol: correct solution; dsp, ld: set-point step and load; sel: selected rules; tl: load time (fraction of
 * the window); ghost: rules hidden from the legend; my: controller of the user.
 */
const state = {
  proc: 'h',
  u0: 30,
  u1: 45,
  nz: 0,
  seed: 1,
  data: [],
  G: null,
  yr: [0, 100],
  M: { K: NaN, L: NaN, T: NaN },
  showM: true,
  showS: false,
  sol: null,
  dsp: 10,
  ld: -10,
  str: 'std',
  sel: new Set(['zn_pi', 'am_pi', 'la_pi']),
  tl: 0.5,
  ghost: new Set(),
  my: { on: false, K: NaN, Ti: NaN, Td: NaN }
};

// ---------- simulation of the process
/** Simulate the process with input uOf(t) or, if ctl is given, in closed loop. Rows [t, PV, OP]. */
function simulateProcess(P, uOf, dt, n, ctl) {
  const x = P.T.map(() => P.K * uOf(0)),
    nd = Math.max(1, Math.round(P.L / dt)),
    buf = new Array(nd).fill(uOf(0));
  let y = P.pv0 + x[x.length - 1];
  const out = [];
  for (let k = 0; k <= n; k++) {
    const t = k * dt;
    const u = ctl ? ctl(t, y) : uOf(t);
    out.push([t, y, u]);
    buf.push(u + (ctl ? ctl.load(t) : 0));
    const ui = buf.shift();
    x[0] += (dt * (P.K * ui - x[0])) / P.T[0];
    for (let i = 1; i < x.length; i++) x[i] += (dt * (x[i - 1] - x[i])) / P.T[i];
    y = P.pv0 + x[x.length - 1];
  }
  return out;
}

/** Step test with noise, and its correct solution. */
function runTest() {
  const P = PROCESSES[state.proc],
    dt = 0.01,
    n = Math.round(P.dur / dt);
  const raw = simulateProcess(P, t => (t < STEP_TIME ? state.u0 : state.u1), dt, n);
  const g = gaussian(seededRandom(state.seed));
  state.data = [];
  for (let k = 0; k < raw.length; k += 5) {
    const [t, y, u] = raw[k];
    state.data.push([t, y + state.nz * g(), y, u]);
  }
  // correct solution from the curve without noise
  const y0 = P.pv0 + P.K * state.u0,
    y1 = P.pv0 + P.K * state.u1,
    K = (y1 - y0) / (state.u1 - state.u0);
  let im = 0,
    sm = 0;
  for (let k = 1; k < raw.length - 1; k++) {
    const s = (raw[k + 1][1] - raw[k - 1][1]) / (2 * dt);
    if (Math.abs(s) > Math.abs(sm)) {
      sm = s;
      im = k;
    }
  }
  const ts = raw[im][0],
    ys = raw[im][1],
    t1 = ts - (ys - y0) / sm,
    t2 = ts + (y1 - ys) / sm;
  let t63 = NaN;
  const y63 = y0 + 0.632 * (y1 - y0);
  for (const [t, y] of raw)
    if ((y - y63) * (y1 - y0) >= 0) {
      t63 = t;
      break;
    }
  state.sol = { y0, y1, K, L: t1 - STEP_TIME, T: t2 - t1, T63: t63 - t1, ts, ys, sm, t1, t2, t63 };
  // vertical range, fixed for each test
  let lo = Math.min(y0, y1),
    hi = Math.max(y0, y1);
  const pad = Math.max(3, 0.25 * (hi - lo) + 2 * state.nz);
  state.yr = [Math.floor((lo - pad) / 5) * 5, Math.ceil((hi + pad) / 5) * 5];
}

/** Initial construction, rough on purpose. */
function resetConstruction() {
  const P = PROCESSES[state.proc],
    [a, b] = state.yr,
    s = state.sol;
  state.G = {
    y0: s.y0 + (s.y1 - s.y0) * 0.12,
    y1: s.y1 - (s.y1 - s.y0) * 0.15,
    A: { t: STEP_TIME + 0.25 * (P.dur - STEP_TIME), y: s.y0 + 0.35 * (s.y1 - s.y0) },
    B: { t: STEP_TIME + 0.45 * (P.dur - STEP_TIME), y: s.y0 + 0.7 * (s.y1 - s.y0) }
  };
}

// ---------- tuning rules
/** Tuning rules: [key, name, controller, colour, (K, L, T) => [KP, TI, TD]], for the standard PID. */
const RULES = [
  ['zn_pi', 'Ziegler-Nichols', 'PI', '--cB', (K, L, T) => [(0.9 * T) / (K * L), 3.3 * L]],
  ['zn_pid', 'Ziegler-Nichols', 'PID', '--cB', (K, L, T) => [(1.2 * T) / (K * L), 2 * L, 0.5 * L]],
  [
    'am_pi',
    'AMIGO',
    'PI',
    '--cGr',
    (K, L, T) => [
      0.15 / K + ((0.35 - (L * T) / (L + T) ** 2) * T) / (K * L),
      0.35 * L + (13 * L * T * T) / (T * T + 12 * L * T + 7 * L * L)
    ]
  ],
  [
    'am_pid',
    'AMIGO',
    'PID',
    '--cGr',
    (K, L, T) => [(0.2 + (0.45 * T) / L) / K, (L * (0.4 * L + 0.8 * T)) / (L + 0.1 * T), (0.5 * L * T) / (0.3 * L + T)]
  ],
  [
    'la_pi',
    'Lambda',
    'PI',
    '--cP',
    (K, L, T) => {
      const l = T;
      return [T / (K * (L + l)), T];
    }
  ],
  [
    'la_pid',
    'Lambda',
    'PID',
    '--cP',
    (K, L, T) => {
      const l = T;
      return [(L / 2 + T) / (K * (L / 2 + l)), T + L / 2, (L * T) / (L + 2 * T)];
    }
  ],
  ['sk_pi', 'SIMC', 'PI', '--acc', (K, L, T) => [T / (K * 2 * L), Math.min(T, 8 * L)]],
  [
    'sk_pid',
    'SIMC',
    'PID',
    '--acc',
    (K, L, T) => {
      const kc = T / (K * 2 * L),
        ti = Math.min(T, 8 * L),
        td = L / 3;
      return [kc * (1 + td / ti), ti + td, (ti * td) / (ti + td)];
    }
  ]
];

/** Line style of each controller. */
const DASHES = { PI: [], PID: [7, 4] };

/** True if the student has written a valid model. */
function isModelValid() {
  const { K, L, T } = state.M;
  return Number.isFinite(K) && K !== 0 && L > 0 && T > 0;
}

/** Parameters given by all the rules for the current model. */
function ruleParameters() {
  return isModelValid() ? Object.fromEntries(RULES.map(r => [r[0], r[4](state.M.K, state.M.L, state.M.T)])) : null;
}

// ---------- closed loop
/** Closed-loop response with the parameters p = [KP, TI, TD] on the real process. */
function closedLoop(p) {
  const P = PROCESSES[state.proc],
    dt = 0.01,
    n = Math.round(P.cl / dt),
    [Kp, Ti, Td] = p,
    N = 10,
    u0 = state.u0,
    yop = P.pv0 + P.K * u0,
    tl = state.tl * P.cl;
  let I = 0,
    Df = 0,
    xp = null;
  const sp = t => (t < 1 ? yop : yop + state.dsp);
  const ctl = (t, y) => {
    const e = sp(t) - y,
      x = e;
    if (xp === null) xp = x;
    if (Td) {
      const a = Td / (Td + N * dt);
      Df = a * Df + ((Kp * Td * N) / (Td + N * dt)) * (x - xp);
    }
    xp = x;
    const u = u0 + Kp * e + I + Df;
    if (Ti) I += ((Kp * dt) / Ti) * e;
    return Math.min(100, Math.max(0, u));
  };
  ctl.load = t => (t >= tl ? state.ld : 0);
  const out = simulateProcess(P, () => u0, dt, n, ctl);
  const r = [];
  for (let k = 0; k < out.length; k += 5) r.push(out[k]);
  r.sp = sp;
  return r;
}

/**
 * Maximum sensitivity Ms = max |1/(1 + C·G)|, with the real process and a PID with derivative filter N = 10. Returns
 * null if the closed loop is unstable (Nyquist criterion; the processes are stable).
 */
function maxSensitivity(p) {
  const P = PROCESSES[state.proc],
    [Kp, Ti, Td] = p,
    N = 10,
    Ts = [].concat(P.T);
  /** 1 + C·G at the frequency w: [real, imaginary]. */
  const returnDifference = w => {
    let gr = P.K * Math.cos(-w * P.L),
      gi = P.K * Math.sin(-w * P.L);
    for (const T of Ts) {
      const d = 1 + w * w * T * T,
        ar = 1 / d,
        ai = (-w * T) / d,
        nr = gr * ar - gi * ai;
      gi = gr * ai + gi * ar;
      gr = nr;
    }
    let cr = Kp,
      ci = Ti ? -Kp / (Ti * w) : 0;
    if (Td) {
      const a = Td / N,
        d = 1 + w * w * a * a;
      cr += (Kp * Td * w * w * a) / d;
      ci += (Kp * Td * w) / d;
    }
    return [1 + cr * gr - ci * gi, cr * gi + ci * gr];
  };
  const sensitivity = w => 1 / Math.hypot(...returnDifference(w));
  const points = 1600,
    wmin = 1e-4,
    ratio = 200 / Math.min(...Ts.concat([P.L || 1])) / wmin,
    frequency = i => wmin * Math.pow(ratio, i / points);
  let best = 0,
    peak = 0,
    turn = 0, // angle turned by 1 + C·G
    last = null;
  for (let i = 0; i <= points; i++) {
    const [re, im] = returnDifference(frequency(i)),
      m = 1 / Math.hypot(re, im),
      angle = Math.atan2(im, re);
    if (last !== null) turn += Math.atan2(Math.sin(angle - last), Math.cos(angle - last));
    last = angle;
    if (m > best) {
      best = m;
      peak = i;
    }
  }
  // in a stable loop it turns 90° with integral action and 0° without it
  if (Math.abs(turn - (Ti ? Math.PI / 2 : 0)) > 0.5) return null;
  // refine the maximum between the neighbouring points
  let a = Math.log(frequency(Math.max(0, peak - 1))),
    b = Math.log(frequency(Math.min(points, peak + 1)));
  for (let i = 0; i < 40; i++) {
    const m1 = a + (b - a) / 3,
      m2 = b - (b - a) / 3;
    if (sensitivity(Math.exp(m1)) < sensitivity(Math.exp(m2))) a = m1;
    else b = m2;
  }
  return Math.max(best, sensitivity(Math.exp((a + b) / 2)));
}

// ---------- drawing
/** Axes of a plot, with functions to convert between values and pixels (X, Y, iX, iY). */
function drawAxes(cv, t0, t1, ylo, yhi, ylab, { xlab = false, minor = false, yst } = {}) {
  const [x, W, H] = prepareCanvas(cv);
  const L = 46,
    R = 10,
    T = 8,
    B = xlab ? 26 : 6;
  const f = {
    x,
    W,
    H,
    L,
    R,
    T,
    B,
    X: t => L + ((t - t0) / (t1 - t0)) * (W - L - R),
    Y: v => T + ((yhi - v) / (yhi - ylo)) * (H - T - B),
    t0,
    t1,
    ylo,
    yhi,
    iX: px => t0 + ((px - L) / (W - L - R)) * (t1 - t0),
    iY: py => yhi - ((py - T) / (H - T - B)) * (yhi - ylo)
  };
  x.font = '12px Geist,system-ui,sans-serif';
  const line = cssColor('--line'),
    line2 = cssColor('--line2'),
    mute = cssColor('--mute');
  const st = t1 - t0 <= 60 ? 5 : 10,
    ys = yst || (yhi - ylo > 60 ? 20 : yhi - ylo > 30 ? 10 : 5);
  if (minor) {
    x.strokeStyle = line2;
    x.lineWidth = 1;
    for (let t = Math.ceil(t0); t <= t1; t += st / 5) {
      x.beginPath();
      x.moveTo(f.X(t), T);
      x.lineTo(f.X(t), H - B);
      x.stroke();
    }
    for (let v = Math.ceil(ylo); v <= yhi; v += ys / 5) {
      x.beginPath();
      x.moveTo(L, f.Y(v));
      x.lineTo(W - R, f.Y(v));
      x.stroke();
    }
  }
  for (let t = Math.ceil(t0 / st) * st; t <= t1 + 1e-9; t += st) {
    x.strokeStyle = line;
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(f.X(t), T);
    x.lineTo(f.X(t), H - B);
    x.stroke();
    if (xlab) {
      x.fillStyle = mute;
      x.textAlign = 'center';
      x.fillText(t.toFixed(0), f.X(t), H - B + 15);
    }
  }
  for (let v = Math.ceil(ylo / ys) * ys; v <= yhi + 1e-9; v += ys) {
    x.strokeStyle = line;
    x.beginPath();
    x.moveTo(L, f.Y(v));
    x.lineTo(W - R, f.Y(v));
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(v, L - 5, f.Y(v) + 4);
  }
  x.save();
  x.translate(12, (T + H - B) / 2);
  x.rotate(-Math.PI / 2);
  x.textAlign = 'center';
  x.fillStyle = mute;
  x.fillText(ylab, 0, 0);
  x.restore();
  if (xlab) {
    x.textAlign = 'right';
    x.fillStyle = mute;
    x.fillText('t (min)', W - R, H - 2);
  }
  return f;
}

/** Draw column i of the points. */
function drawPath(f, pts, i, c, w, dash) {
  const x = f.x;
  x.save();
  x.beginPath();
  x.rect(f.L, f.T, f.W - f.L - f.R, f.H - f.T - f.B);
  x.clip();
  x.strokeStyle = c;
  x.lineWidth = w;
  x.setLineDash(dash || []);
  x.beginPath();
  pts.forEach((p, k) => {
    const px = f.X(p[0]),
      py = f.Y(p[i]);
    k ? x.lineTo(px, py) : x.moveTo(px, py);
  });
  x.stroke();
  x.restore();
}

/** Horizontal line at the value v. */
function drawHorizontal(f, v, c, w, dash) {
  const x = f.x;
  x.strokeStyle = c;
  x.lineWidth = w;
  x.setLineDash(dash || []);
  x.beginPath();
  x.moveTo(f.L, f.Y(v));
  x.lineTo(f.W - f.R, f.Y(v));
  x.stroke();
  x.setLineDash([]);
}
let testAxes = null;
/** Time of the reading cursor of the test (touch screens), or null if it is not shown. */
let readingTime = null;

/** Sample of the test at the reading cursor: [t, measured PV, PV, OP]. */
function readingSample() {
  const { data } = state,
    step = data[1][0] - data[0][0];
  return data[Math.min(data.length - 1, Math.max(0, Math.round(readingTime / step)))];
}

/** Write the values at the reading cursor. */
function showReading() {
  if (readingTime === null) {
    $('hov').textContent = '';
    return;
  }
  const [t, pv, , op] = readingSample();
  $('hov').textContent = `t = ${t.toFixed(1)} min · PV = ${pv.toFixed(1)} % · OP = ${+op.toFixed(1)} %`;
}

/** Vertical line of the reading cursor on one of the plots of the test, with a dot on the curve (column i). */
function drawReading(f, i, color) {
  if (readingTime === null) return;
  const x = f.x,
    sample = readingSample(),
    px = f.X(sample[0]);
  x.strokeStyle = cssColor('--cP');
  x.lineWidth = 1.5;
  x.beginPath();
  x.moveTo(px, f.T);
  x.lineTo(px, f.H - f.B);
  x.stroke();
  x.fillStyle = color;
  x.strokeStyle = cssColor('--card');
  x.beginPath();
  x.arc(px, f.Y(sample[i]), 5, 0, 7);
  x.fill();
  x.stroke();
}

/** Draw the step test, the construction of the student and, if selected, the model and the solution. */
function drawTest() {
  const P = PROCESSES[state.proc],
    G = state.G,
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    blue = cssColor('--cB'),
    grn = cssColor('--cGr'),
    pur = cssColor('--cP'),
    mute = cssColor('--mute');
  const f = drawAxes($('c1'), 0, P.dur, state.yr[0], state.yr[1], 'PV (%)', { minor: true, yst: 5 });
  testAxes = f;
  const x = f.x;
  drawPath(f, state.data, 1, blue, 1.6);
  if (state.showM && isModelValid()) {
    const { K, L, T } = state.M,
      y0 = state.sol.y0,
      du = state.u1 - state.u0;
    const pts = [];
    for (let t = 0; t <= P.dur; t += 0.05) {
      const tt = t - STEP_TIME - L;
      pts.push([t, y0 + (tt > 0 ? K * du * (1 - Math.exp(-tt / T)) : 0)]);
    }
    drawPath(f, pts, 1, cssColor('--cM'), 1.6, [6, 4]);
  }
  if (state.showS) {
    const s = state.sol;
    drawHorizontal(f, s.y0, grn, 1.2, [3, 3]);
    drawHorizontal(f, s.y1, grn, 1.2, [3, 3]);
    drawPath(
      f,
      [
        [s.t1 - 3, s.y0 - 3 * s.sm],
        [s.t2 + 3, s.y1 + 3 * s.sm]
      ],
      1,
      grn,
      1.6,
      [3, 3]
    );
    x.fillStyle = grn;
    for (const [t, y] of [
      [s.t1, s.y0],
      [s.t2, s.y1],
      [s.t63, s.y0 + 0.632 * (s.y1 - s.y0)]
    ]) {
      x.beginPath();
      x.arc(f.X(t), f.Y(y), 3.5, 0, 7);
      x.fill();
    }
  }
  // construction of the student
  x.save();
  x.beginPath();
  x.rect(f.L, f.T, f.W - f.L - f.R, f.H - f.T - f.B);
  x.clip();
  drawHorizontal(f, G.y0, ink, 1.4);
  drawHorizontal(f, G.y1, ink, 1.4);
  const y63 = G.y0 + 0.632 * (G.y1 - G.y0);
  drawHorizontal(f, y63, mute, 1, [2, 4]);
  x.fillStyle = mute;
  x.textAlign = 'left';
  x.fillText('63 %', f.L + 4, f.Y(y63) - 4);
  const m = (G.B.y - G.A.y) / (G.B.t - G.A.t);
  x.strokeStyle = acc;
  x.lineWidth = 1.6;
  x.beginPath();
  x.moveTo(f.X(0), f.Y(G.A.y + m * (0 - G.A.t)));
  x.lineTo(f.X(P.dur), f.Y(G.A.y + m * (P.dur - G.A.t)));
  x.stroke();
  if (Number.isFinite(m) && m !== 0)
    for (const yy of [G.y0, G.y1]) {
      const t = G.A.t + (yy - G.A.y) / m;
      x.strokeStyle = acc;
      x.setLineDash([3, 3]);
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(f.X(t), f.Y(yy));
      x.lineTo(f.X(t), f.H - f.B);
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = acc;
      x.beginPath();
      x.arc(f.X(t), f.Y(yy), 3, 0, 7);
      x.fill();
    }
  // handles
  for (const p of [G.A, G.B]) {
    x.fillStyle = cssColor('--card');
    x.strokeStyle = acc;
    x.lineWidth = 2;
    x.beginPath();
    x.arc(f.X(p.t), f.Y(p.y), 6, 0, 7);
    x.fill();
    x.stroke();
  }
  for (const v of [G.y0, G.y1]) {
    x.fillStyle = ink;
    x.fillRect(f.W - f.R - 16, f.Y(v) - 5, 12, 10);
  }
  drawReading(f, 1, blue);
  x.restore();
  // OP
  const lo = Math.min(state.u0, state.u1),
    hi = Math.max(state.u0, state.u1),
    pad = Math.max(5, (hi - lo) * 0.4);
  const yb0 = Math.max(-5, Math.floor((lo - pad) / 5) * 5),
    yb1 = Math.min(105, Math.ceil((hi + pad) / 5) * 5);
  const fb = drawAxes($('c1b'), 0, P.dur, yb0, yb1, 'OP (%)', {
    xlab: true,
    yst: Math.max(5, Math.ceil((yb1 - yb0) / 2 / 5) * 5)
  });
  drawPath(fb, state.data, 3, cssColor('--cG'), 2);
  drawReading(fb, 3, cssColor('--cG'));
  // time of the step, when it is not one of the labels of the axis
  if (P.dur > 60) {
    fb.x.fillStyle = cssColor('--mute');
    fb.x.textAlign = 'center';
    fb.x.fillText(STEP_TIME, fb.X(STEP_TIME), fb.H - fb.B + 15);
    fb.x.strokeStyle = cssColor('--mute');
    fb.x.lineWidth = 1;
    fb.x.beginPath();
    fb.x.moveTo(fb.X(STEP_TIME), fb.H - fb.B);
    fb.x.lineTo(fb.X(STEP_TIME), fb.H - fb.B + 4);
    fb.x.stroke();
  }
}

/** Simulate the selected controllers, draw their responses and show their performance indices. */
function drawClosedLoop() {
  const P = PROCESSES[state.proc],
    p = ruleParameters();
  let runs = [];
  if (p)
    for (const r of RULES)
      if (state.sel.has(r[0])) {
        const q = p[r[0]];
        if (q.every(Number.isFinite) && !(q[1] <= 0) && !(q[2] < 0)) runs.push([r, closedLoop(q)]);
      }
  {
    const q = userParameters();
    if (state.my.on && q) runs.push([userRule(), closedLoop(q)]);
  }
  const yop = P.pv0 + P.K * state.u0;
  let lo = Math.min(yop, yop + state.dsp),
    hi = Math.max(yop, yop + state.dsp);
  for (const [, d] of runs)
    for (const q of d) {
      if (q[1] < lo) lo = q[1];
      if (q[1] > hi) hi = q[1];
    }
  lo = Math.max(-20, lo);
  hi = Math.min(120, hi);
  const span = hi - lo,
    ys = span > 40 ? 10 : 5;
  const f = (pvAxes = drawAxes(
    $('c2'),
    0,
    P.cl,
    Math.floor((lo - 1) / ys) * ys,
    Math.ceil((hi + 1) / ys) * ys,
    'PV (%)',
    { yst: ys }
  ));
  const spts = [];
  for (let t = 0; t <= P.cl; t += 0.05) spts.push([t, t < 1 ? yop : yop + state.dsp]);
  drawPath(f, spts, 1, cssColor('--cS'), 1.4, [6, 4]);
  let olo = state.u0,
    ohi = state.u0;
  for (const [, d] of runs)
    for (const q of d) {
      if (q[2] < olo) olo = q[2];
      if (q[2] > ohi) ohi = q[2];
    }
  const osp = Math.max(ohi - olo, 4),
    ost = osp > 60 ? 20 : osp > 30 ? 10 : osp > 12 ? 5 : 2;
  const o0 = Math.max(0, Math.floor((olo - 0.1 * osp) / ost) * ost),
    o1 = Math.min(100, Math.ceil((ohi + 0.1 * osp) / ost) * ost);
  const fb = (opAxes = drawAxes($('c2b'), 0, P.cl, o0, o1, 'OP (%)', { xlab: true, yst: ost }));
  for (const [r, d] of runs) {
    drawPath(f, d, 1, cssColor(r[3]), 1.8, DASHES[r[2]]);
    drawPath(fb, d, 2, cssColor(r[3]), 1.6, DASHES[r[2]]);
  }
  drawLoadLine(f, true);
  drawLoadLine(fb, false);
  {
    const x = f.x,
      hx = f.X(1),
      hy = f.Y(yop + state.dsp);
    x.fillStyle = cssColor('--ink');
    x.strokeStyle = cssColor('--card');
    x.lineWidth = 2;
    x.beginPath();
    x.arc(hx, hy, drag.k === 'sp' ? 8 : 6.5, 0, 7);
    x.fill();
    x.stroke();
    handles.sp = [hx, hy];
  }
  const msg = runs.length ? '' : !p ? tr('msgM') : tr('msgR');
  if (msg) {
    const x = f.x;
    x.font = '13px Geist,system-ui,sans-serif';
    x.textAlign = 'center';
    const w = x.measureText(msg).width + 20,
      cx = (f.L + f.W - f.R) / 2,
      cy = (f.T + f.H - f.B) / 2;
    x.fillStyle = cssColor('--card');
    x.fillRect(cx - w / 2, cy - 14, w, 26);
    x.fillStyle = cssColor('--mute');
    x.fillText(msg, cx, cy + 4);
  }
  // performance indices: IAE and TV for the set-point and load changes
  {
    const tl = state.tl * P.cl;
    const rows = runs.map(([r, d]) => {
      let ia = 0,
        ib = 0,
        va = 0,
        vb = 0;
      for (let k = 1; k < d.length; k++) {
        const [t, y, u] = d[k],
          h = t - d[k - 1][0],
          e = Math.abs(d.sp(t) - y) * h,
          dv = Math.abs(u - d[k - 1][2]);
        if (t < tl) {
          ia += e;
          va += dv;
        } else {
          ib += e;
          vb += dv;
        }
      }
      return [
        r,
        ia,
        ib,
        va,
        vb,
        maxSensitivity(r[0] === 'my' ? userParameters() : r[4](state.M.K, state.M.L, state.M.T))
      ];
    });
    const td = 'style="padding:3px 6px;text-align:right;border-top:1px solid var(--line2)"',
      th = 'style="padding:3px 6px;text-align:right;color:var(--mute);font-weight:600;font-size:12px"';
    $('idx').innerHTML = rows.length
      ? `<tr><th style="text-align:left;padding:3px 6px;color:var(--mute);font-size:12px">${tr('ixT')}</th><th ${th}>IAE ${tr('ixSp')}</th><th ${th}>IAE ${tr('ixLd')}</th><th ${th}>TV ${tr('ixSp')}</th><th ${th}>TV ${tr('ixLd')}</th><th ${th}>M<sub>s</sub></th></tr>` +
        rows
          .map(
            ([r, a, b, c, d, ms]) =>
              `<tr><td style="padding:3px 6px;border-top:1px solid var(--line2)"><span class="sw" style="border-color:var(${r[3]});border-top-style:${r[2] === 'PID' ? 'dashed' : 'solid'}"></span>${ruleName(r)}</td><td ${td}>${formatValue(a)}</td><td ${td}>${formatValue(b)}</td><td ${td}>${formatValue(c)}</td><td ${td}>${formatValue(d)}</td><td ${td}>${ms < 50 ? formatValue(ms) : '∞'}</td></tr>`
          )
          .join('')
      : '';
    $('idxN').innerHTML = rows.length ? tr('ixN') : '';
  }
  // legend with check boxes: visible rules and those unticked in the legend itself (in grey, to be able to tick them again)
  {
    const items = runs.map(([r]) => [r, true]);
    for (const k of state.ghost) {
      const r = k === 'my' ? userRule() : RULES.find(q => q[0] === k);
      if (r && !runs.some(([q]) => q[0] === k)) items.push([r, false]);
    }
    const ord = [...RULES.map(r => r[0]), 'my'];
    items.sort((a, b) => ord.indexOf(a[0][0]) - ord.indexOf(b[0][0]));
    $('leg2').innerHTML =
      `<span><span class="sw" style="border-color:var(--cS);border-top-style:dashed"></span>${tr('sp')}</span>` +
      items
        .map(
          ([r, on]) =>
            `<label class="${on ? '' : 'off'}"><input type="checkbox" data-lr="${r[0]}" ${on ? 'checked' : ''}><span class="sw" style="border-color:var(${r[3]});border-top-style:${r[2] === 'PID' ? 'dashed' : 'solid'}"></span>${ruleName(r)}</label>`
        )
        .join('');
  }
}

/** Number as text. */
const formatValue = v => {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v),
    s = a >= 100 ? a.toFixed(0) : a >= 10 ? a.toFixed(1) : a.toFixed(2);
  return (v < 0 ? '−' : '') + s;
};

// ---------- «My PID»: controller of the user
/** Parameters written by the user (standard form; empty TI: no integral action, empty TD: PI), or null. */
function userParameters() {
  const { K, Ti, Td } = state.my;
  if (!Number.isFinite(K) || K === 0) return null;
  const ti = Number.isFinite(Ti) && Ti > 0 ? Ti : 0,
    td = Number.isFinite(Td) && Td > 0 ? Td : 0;
  return [K, ti, td];
}

/** The controller of the user as if it were a rule. */
function userRule() {
  const q = userParameters();
  return ['my', tr('my'), q && q[2] > 0 ? 'PID' : 'PI', '--ink', () => userParameters()];
}

/** Name of a rule. */
function ruleName(r) {
  return r[0] === 'my' ? tr('my') : `${r[1] === 'Ziegler-Nichols' ? 'Z-N' : r[1]} ${r[2]}`;
}

/** HTML of a box of the user's controller. The ids of this table are used in the links of the Share button. */
const userInput = (k, v) =>
  `<input type="number" class="myv" id="my-${k}" data-my="${k}" step="any" ${k === 'K' ? '' : 'min="0"'} ${state.my.on ? '' : 'disabled'} value="${Number.isFinite(v) ? v : ''}">`;

/** Table of controllers. */
function updateTuningTable() {
  const p = ruleParameters();
  $('tb').innerHTML =
    RULES.map(r => {
      const q = p ? p[r[0]] : [];
      return `<tr><td><label><input type="checkbox" id="r-${r[0]}" data-r="${r[0]}" ${state.sel.has(r[0]) ? 'checked' : ''}><span class="sw" style="border-color:var(${r[3]});border-top-style:${r[2] === 'PID' ? 'dashed' : 'solid'}"></span>${r[1] === 'Ziegler-Nichols' ? 'Z-N' : r[1]} ${r[2]}${r[0] === 'sk_pid' ? tr('variant') : ''}</label></td><td>${p ? formatValue(q[0]) : '—'}</td><td>${p && q[1] !== undefined ? formatValue(q[1]) : '—'}</td><td>${p && q[2] !== undefined ? formatValue(q[2]) : '—'}</td></tr>`;
    }).join('') +
    `<tr><td><label><input type="checkbox" id="r-my" data-r="my" ${state.my.on ? 'checked' : ''}><span class="sw" style="border-color:var(--ink)"></span>${tr('my')}</label></td><td>${userInput('K', state.my.K)}</td><td>${userInput('Ti', state.my.Ti)}</td><td>${userInput('Td', state.my.Td)}</td></tr>`;
}

/** Text with the correct values. */
function updateSolution() {
  const s = state.sol;
  $('sol').innerHTML =
    `K = <b>${formatValue(s.K)}</b> · L = <b>${formatValue(s.L)}</b> min · τ = <b>${formatValue(s.T)}</b> min (${tr('tan')}) · τ = <b>${formatValue(s.T63)}</b> min (63 %)<br><small>${tr('green')}</small> <button type="button" class="btn" id="useS" style="margin-top:4px;min-height:26px">${tr('useS')}</button>`;
}

/** Redraw everything. */
function drawAll() {
  drawTest();
  drawClosedLoop();
}

// ---------- drag on the closed loop (set-point step, time and value of the load)
let pvAxes = null,
  opAxes = null;
/** Positions of the draggable elements in the last drawing, in canvas pixels. */
const handles = { sp: null, lab: null };
/** Drag in progress on the closed loop: k is the element (null if none). */
const drag = { k: null };

/** Line at the load time and, if lab, the draggable label with its value. */
function drawLoadLine(f, lab) {
  const P = PROCESSES[state.proc],
    x = f.x,
    lx = f.X(state.tl * P.cl),
    c = cssColor('--ink');
  x.save();
  x.strokeStyle = c;
  x.globalAlpha = drag.k === 'tl' ? 0.9 : 0.55;
  x.lineWidth = drag.k === 'tl' ? 2 : 1.2;
  x.setLineDash([5, 4]);
  x.beginPath();
  x.moveTo(lx, f.T);
  x.lineTo(lx, f.H - f.B);
  x.stroke();
  x.restore();
  if (!lab) return;
  const v = +state.ld.toFixed(1),
    txt = `${tr('ld').replace(/\s*\(%\)/, '')} ${v > 0 ? '+' : ''}${v} % ↕`;
  x.font = '600 12px Geist,system-ui,sans-serif';
  const w = x.measureText(txt).width + 12,
    h = 20;
  let bx = lx + 6;
  if (bx + w > f.W - f.R) bx = lx - 6 - w;
  const by = f.T + 6;
  x.fillStyle = cssColor('--card');
  x.globalAlpha = 0.92;
  x.fillRect(bx, by, w, h);
  x.globalAlpha = 1;
  x.strokeStyle = drag.k === 'ld' ? cssColor('--acc') : c;
  x.lineWidth = 1;
  x.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
  x.fillStyle = c;
  x.textAlign = 'left';
  x.fillText(txt, bx + 6, by + 14.5);
  handles.lab = [bx, by, w, h];
}

/**
 * Draggable element of the closed loop at a point: 'sp' (set-point step), 'ld' (load label), 'tl' (load line) or null.
 */
function loopDraggableAt(cv, px, py) {
  const f = cv.id === 'c2' ? pvAxes : opAxes;
  if (!f) return null;
  const P = PROCESSES[state.proc];
  if (cv.id === 'c2') {
    const h = handles.sp;
    if (h && Math.hypot(px - h[0], py - h[1]) < 14) return 'sp';
    const b = handles.lab;
    if (b && px >= b[0] - 4 && px <= b[0] + b[2] + 4 && py >= b[1] - 4 && py <= b[1] + b[3] + 4) return 'ld';
  }
  if (Math.abs(px - f.X(state.tl * P.cl)) < 9 && py > f.T && py < f.H - f.B) return 'tl';
  return null;
}
for (const cv of [$('c2'), $('c2b')]) {
  keepScrollUnless(cv, (px, py) => loopDraggableAt(cv, px, py));
  cv.addEventListener('pointerdown', e => {
    const [px, py] = canvasPoint(cv, e),
      k = loopDraggableAt(cv, px, py);
    if (!k) return;
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    const f = cv.id === 'c2' ? pvAxes : opAxes;
    drag.k = k;
    drag.cv = cv;
    drag.py = py;
    drag.v0 = k === 'sp' ? state.dsp : state.ld;
    drag.ppu = (f.H - f.T - f.B) / (f.yhi - f.ylo);
    drawClosedLoop();
  });
  cv.addEventListener('pointermove', e => {
    const [px, py] = canvasPoint(cv, e);
    if (drag.k && drag.cv === cv) {
      const f = cv.id === 'c2' ? pvAxes : opAxes;
      if (drag.k === 'sp') {
        let v = drag.v0 + (drag.py - py) / drag.ppu;
        v = Math.round(Math.min(50, Math.max(-50, v)) * 2) / 2;
        if (v !== state.dsp) {
          state.dsp = v;
          $('dsp').value = v;
          drawClosedLoop();
        }
      } else if (drag.k === 'ld') {
        let v = drag.v0 + ((drag.py - py) / 4) * 0.5;
        v = Math.round(Math.min(50, Math.max(-50, v)) * 2) / 2;
        if (v !== state.ld) {
          state.ld = v;
          $('ld').value = v;
          drawClosedLoop();
        }
      } else {
        const P = PROCESSES[state.proc],
          tl = Math.min(0.85, Math.max(0.3, f.iX(px) / P.cl));
        if (tl !== state.tl) {
          state.tl = tl;
          drawClosedLoop();
        }
      }
      return;
    }
    const k = loopDraggableAt(cv, px, py);
    cv.style.cursor = k === 'sp' || k === 'ld' ? 'ns-resize' : k === 'tl' ? 'ew-resize' : '';
  });
  const end = () => {
    if (drag.k) {
      drag.k = null;
      drawClosedLoop();
    }
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
}

// ---------- drag on the test
/**
 * Drag in progress on the test, or null: k is the element (see testDraggableAt); for the tangent, t0, A and B are the
 * initial times of the pointer and of its two points; dx and dy, the distance from the finger to the element.
 */
let testDrag = null;

/** Distance in pixels from a point to each draggable element of the test. */
function testDistances(px, py) {
  const f = testAxes,
    { A, B, y0, y1 } = state.G;
  const ax = f.X(A.t),
    ay = f.Y(A.y),
    bx = f.X(B.t),
    by = f.Y(B.y);
  const inside = py > f.T && py < f.H - f.B;
  return {
    A: Math.hypot(ax - px, ay - py),
    B: Math.hypot(bx - px, by - py),
    y0: Math.abs(f.Y(y0) - py),
    y1: Math.abs(f.Y(y1) - py),
    T: inside ? Math.abs((by - ay) * px - (bx - ax) * py + bx * ay - by * ax) / Math.hypot(bx - ax, by - ay) : Infinity
  };
}

/**
 * Draggable element of the test at a point: 'A', 'B' (points of the tangent), 'y0', 'y1' (lines), 'T' (the tangent
 * itself, which moves without changing its slope) or null. With touch = true, if there is nothing right under the
 * finger, the closest element within 20 pixels is taken.
 */
function testDraggableAt(px, py, touch) {
  if (!testAxes) return null;
  const distance = testDistances(px, py);
  for (const k of ['A', 'B']) if (distance[k] < 14) return k;
  if (touch) {
    if (isOnReading(px)) return null;
    const closest = Object.keys(distance).reduce((a, b) => (distance[b] < distance[a] ? b : a));
    return distance[closest] < 20 ? closest : null;
  }
  for (const k of ['y0', 'y1', 'T']) if (distance[k] < 8) return k;
  return null;
}

/** Is the horizontal position px on the reading cursor? */
const isOnReading = px => readingTime !== null && Math.abs(testAxes.X(readingTime) - px) < 16;

keepScrollUnless($('c1'), (px, py) => testDraggableAt(px, py, true) || isOnReading(px));
keepScrollUnless($('c1b'), isOnReading);

/**
 * Finger on the test: start is its first position; time, that of the cursor if it is being dragged (else null);
 * G, copy of the construction, to undo the small movements of a tap.
 */
let touchReading = null;

// Touch screens have no pointer to read the curve: a tap places a cursor that can be dragged.
for (const id of ['c1', 'c1b']) {
  const canvas = $(id);
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !e.isPrimary || !testAxes) return;
    const start = canvasPoint(canvas, e),
      onCircle = id === 'c1' && ['A', 'B'].includes(testDraggableAt(...start, true));
    touchReading = {
      start,
      time: isOnReading(start[0]) && !onCircle ? readingTime : null,
      moved: false,
      G: JSON.stringify(state.G)
    };
    if (touchReading.time !== null) canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (!touchReading) return;
    const [px, py] = canvasPoint(canvas, e),
      { start, time } = touchReading;
    if (Math.hypot(px - start[0], py - start[1]) > 6) touchReading.moved = true;
    if (time === null || !touchReading.moved) return;
    readingTime = Math.min(testAxes.t1, Math.max(testAxes.t0, time + testAxes.iX(px) - testAxes.iX(start[0])));
    drawTest();
    showReading();
  });
  canvas.addEventListener('pointerup', e => {
    if (!touchReading) return;
    if (!touchReading.moved) {
      state.G = JSON.parse(touchReading.G);
      readingTime = Math.min(testAxes.t1, Math.max(testAxes.t0, testAxes.iX(touchReading.start[0])));
      drawTest();
    }
    touchReading = null;
    showReading();
  });
  canvas.addEventListener('pointercancel', () => (touchReading = null));
}

$('c1').addEventListener('pointerdown', e => {
  const [px, py] = canvasPoint($('c1'), e),
    touch = e.pointerType === 'touch',
    k = testDraggableAt(px, py, touch);
  if (!k) return;
  $('c1').setPointerCapture(e.pointerId);
  e.preventDefault();
  const f = testAxes,
    G = state.G;
  testDrag = { k, dx: 0, dy: 0 };
  if (k === 'T') Object.assign(testDrag, { t0: f.iX(px), A: G.A.t, B: G.B.t });
  else if (touch) {
    // the element follows the finger without jumping to it
    if (k === 'A' || k === 'B') testDrag.dx = f.X(G[k].t) - px;
    testDrag.dy = f.Y(k === 'A' || k === 'B' ? G[k].y : G[k]) - py;
  }
});
$('c1').addEventListener('pointermove', e => {
  let [px, py] = canvasPoint($('c1'), e);
  const f = testAxes;
  if (!f || (touchReading && !testDrag)) return;
  if (testDrag) {
    px += testDrag.dx;
    py += testDrag.dy;
  }
  const t = Math.min(f.t1, Math.max(f.t0, f.iX(px))),
    y = Math.min(f.yhi, Math.max(f.ylo, f.iY(py)));
  $('hov').textContent = `t = ${t.toFixed(1)} min · PV = ${y.toFixed(1)} %`;
  if (!testDrag) {
    const k = testDraggableAt(px, py, false);
    $('c1').style.cursor =
      k === 'A' || k === 'B' ? 'grab' : k === 'T' ? 'ew-resize' : k ? 'ns-resize' : 'crosshair';
    return;
  }
  const k = testDrag.k;
  if (k === 'T') {
    const lo = f.t0 - Math.min(testDrag.A, testDrag.B),
      hi = f.t1 - Math.max(testDrag.A, testDrag.B),
      d = Math.min(hi, Math.max(lo, f.iX(px) - testDrag.t0));
    state.G.A.t = testDrag.A + d;
    state.G.B.t = testDrag.B + d;
  } else if (k === 'A' || k === 'B') {
    const other = state.G[k === 'A' ? 'B' : 'A'];
    if (Math.abs(t - other.t) > 0.2) state.G[k].t = t;
    state.G[k].y = y;
  } else state.G[k] = y;
  drawTest();
});
for (const type of ['pointerup', 'pointercancel']) $('c1').addEventListener(type, () => (testDrag = null));
$('c1').addEventListener('pointerleave', () => {
  if (!testDrag) showReading();
});

// ---------- controls
/** Read the model from its boxes. */
function readModel() {
  state.M = { K: parseFloat($('mK').value), L: parseFloat($('mL').value), T: parseFloat($('mT').value) };
  state.ghost.clear();
  updateTuningTable();
  drawAll();
}
['mK', 'mL', 'mT'].forEach(id => $(id).addEventListener('input', readModel));
$('showM').addEventListener('change', e => {
  state.showM = e.target.checked;
  drawTest();
});
$('showS').addEventListener('change', e => {
  state.showS = e.target.checked;
  $('sol').classList.toggle('on', state.showS);
  drawTest();
});
$('sol').addEventListener('click', e => {
  if (e.target.id !== 'useS') return;
  const s = state.sol;
  $('mK').value = +s.K.toFixed(3);
  $('mL').value = +s.L.toFixed(2);
  $('mT').value = +s.T63.toFixed(2);
  readModel();
});
$('tb').addEventListener('change', e => {
  const k = e.target.dataset.r;
  if (!k) return;
  state.ghost.clear();
  if (k === 'my') {
    state.my.on = e.target.checked;
    document.querySelectorAll('#tb input.myv').forEach(i => (i.disabled = !state.my.on));
  } else e.target.checked ? state.sel.add(k) : state.sel.delete(k);
  drawClosedLoop();
});
$('tb').addEventListener('input', e => {
  const k = e.target.dataset.my;
  if (!k) return;
  state.my[k] = parseFloat(e.target.value);
  drawClosedLoop();
});
// without integral action the box of TI is empty
$('tb').addEventListener('change', e => {
  if (e.target.dataset.my === 'Ti' && !(parseFloat(e.target.value) > 0)) {
    e.target.value = '';
    state.my.Ti = NaN;
  }
});
$('leg2').addEventListener('change', e => {
  const k = e.target.dataset.lr;
  if (!k) return;
  const on = e.target.checked;
  if (k === 'my') state.my.on = on;
  else on ? state.sel.add(k) : state.sel.delete(k);
  on ? state.ghost.delete(k) : state.ghost.add(k);
  const cb = document.querySelector(`#tb input[data-r="${k}"]`);
  if (cb) cb.checked = on;
  if (k === 'my') document.querySelectorAll('#tb input.myv').forEach(i => (i.disabled = !on));
  drawClosedLoop();
});

/** Link a number box to state[key]; after() is called after a change. */
function linkNumber(id, key, after) {
  $(id).addEventListener('change', () => {
    const v = parseFloat($(id).value);
    if (Number.isFinite(v)) {
      state[key] = v;
      after();
    } else $(id).value = state[key];
  });
}

/** Repeat the test. keepG: keep the construction of the student. */
function newTest(keepG) {
  runTest();
  if (!keepG) resetConstruction();
  updateSolution();
  drawAll();
  showReading();
}
linkNumber('u0', 'u0', () => {
  state.u0 = Math.min(100, Math.max(0, state.u0));
  $('u0').value = state.u0;
  newTest();
});
linkNumber('u1', 'u1', () => {
  state.u1 = Math.min(100, Math.max(0, state.u1));
  $('u1').value = state.u1;
  newTest();
});
linkNumber('nz', 'nz', () => {
  state.nz = Math.min(2, Math.max(0, state.nz));
  $('nz').value = state.nz;
  newTest(true);
});
linkNumber('dsp', 'dsp', drawClosedLoop);
linkNumber('ld', 'ld', drawClosedLoop);
$('rerun').addEventListener('click', () => {
  state.seed++;
  newTest(true);
});
$('resetG').addEventListener('click', () => {
  resetConstruction();
  drawTest();
});

/** Choose a process. */
function setProcess(k) {
  state.proc = k;
  const P = PROCESSES[k];
  state.u0 = P.u0;
  state.u1 = P.u1;
  state.dsp = P.dsp;
  state.ld = P.ld;
  state.tl = 0.5;
  state.ghost.clear();
  readingTime = null;
  $('u0').value = state.u0;
  $('u1').value = state.u1;
  $('dsp').value = state.dsp;
  $('ld').value = state.ld;
  $('pdesc').textContent = tr('d' + k);
  $('mK').value = $('mL').value = $('mT').value = '';
  state.M = { K: NaN, L: NaN, T: NaN };
  newTest();
  updateTuningTable();
}
$('proc').addEventListener('change', e => setProcess(e.target.value));
window.onLang = () => {
  $('pdesc').textContent = tr('d' + state.proc);
  updateTuningTable();
  updateSolution();
  drawAll();
};
applyI18n();
$('nz').value = state.nz;
setProcess('h');
redrawOnResize([$('c1')], drawAll);

/* @include dom format pointer polynomial transfer-function */

/**
 * Factors of a polynomial: lowest non-zero coefficient k, zeros at the origin n0 and list f of {c: corner, o: order,
 * rhp: right half-plane, xi}.
 */
function asymptoticFactors(p) {
  const rs = polyRoots(p),
    f = [];
  let n0 = 0;
  const used = new Array(rs.length).fill(false);
  rs.forEach((r, i) => {
    if (used[i]) return;
    const m = Math.hypot(r[0], r[1]);
    if (m < 1e-9) {
      n0++;
      used[i] = true;
      return;
    }
    if (Math.abs(r[1]) < 1e-6 * Math.max(1, m)) {
      f.push({ c: Math.abs(r[0]), o: 1, rhp: r[0] > 0 });
      used[i] = true;
      return;
    }
    let j = -1,
      best = 1e9;
    rs.forEach((q, k) => {
      if (k !== i && !used[k]) {
        const d = Math.hypot(q[0] - r[0], q[1] + r[1]);
        if (d < best) {
          best = d;
          j = k;
        }
      }
    });
    used[i] = true;
    if (j >= 0) used[j] = true;
    f.push({ c: m, o: 2, rhp: r[0] > 0, xi: Math.abs(r[0]) / m });
  });
  let k = 0;
  for (const x of polyTrim(p)) {
    if (Math.abs(x) > 1e-14) {
      k = x;
      break;
    }
  }
  return { k, n0, f };
}

/** Asymptotic phase of a first-order factor: from 0 to 1 between one decade below and one above the corner. */
const phaseRamp = x => Math.min(Math.max((x + 1) / 2, 0), 1);

/** The same for a factor of order o, with the option for complex factors. */
const factorRamp = (x, o, xi) =>
  o === 2 && state.xiRule ? Math.min(Math.max((x + xi) / (2 * xi), 0), 1) : phaseRamp(x);

/** Value of a polynomial at jω. */
function evaluateAt(p, w) {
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
}

// ---------- state
/**
 * Current state. tipo: controller ('P', 'PI', 'PD' or 'PID'); v: its parameters; G: process (see setG); L: dead time
 * (not used, 0); rng: ranges of the parameters; w: frequencies; vis: curves shown (G, C, L, asymptotic a, exact r);
 * yl: vertical axes; xiRule: the asymptotic phase of complex factors depends on ξ; init: the parameters have been
 * adapted to the process.
 */
const state = {
  tipo: 'PID',
  v: { Kp: 1, Ti: 1, Td: 0.1 },
  G: null,
  L: 0,
  rng: { Kp: [0.01, 100], Ti: [0.1, 10], Td: [0.1, 10] },
  w: [],
  vis: { G: true, C: true, L: true, a: true, r: true },
  yl: null
};

/** Parameters of each controller. */
const PARAMETERS = { P: ['Kp'], PI: ['Kp', 'Ti'], PD: ['Kp', 'Td'], PID: ['Kp', 'Ti', 'Td'] };

/** Names of the parameters of a controller. */
const parameterLabels = t => (t === 'PID' ? { Kp: 'Kc', Ti: 'τi', Td: 'τd' } : { Kp: 'Kp', Ti: 'Ti', Td: 'Td' });

/** Examples: [G(s)]. */
const EXAMPLES = [
  ['40/((s+1)(s+5)(s+20))', 0],
  ['4/(s(s+2))', 0],
  ['2/((5s+1)(s+1)(0.2s+1))', 0],
  ['25/((s+1)(s^2+3s+25))', 0]
];

/** Read G(s) from its box: polynomials, gain K, integrators nint, factors fn and fd, and corners r. */
function setG() {
  try {
    const g = parseRational($('gin').value);
    const L = 0;
    const fn = asymptoticFactors(g.n),
      fd = asymptoticFactors(g.d);
    const cs = fn.f.concat(fd.f).map(x => x.c);
    const r = cs.length ? cs : [1];
    state.G = { n: g.n, d: g.d, K: fn.k / fd.k, nint: fd.n0 - fn.n0, fn: fn.f, fd: fd.f, r };
    const hasC = fn.f.concat(fd.f).some(x => x.o === 2);
    $('xirow').style.display = hasC ? 'grid' : 'none';
    if (!hasC) {
      state.xiRule = false;
      $('xir').checked = false;
    }
    state.L = L;
    $('err').textContent = '';
    const rmin = Math.min(...r),
      rmax = Math.max(...r);
    state.rng.Ti = [0.1 / rmax, 10 / rmin];
    state.rng.Td = [0.1 / rmax, 10 / rmin];
    if (!state.init) {
      state.v.Ti = 1 / rmin;
      state.v.Td = 1 / rmax;
      state.init = true;
    }
    for (const k of ['Ti', 'Td']) {
      state.rng[k] = [Math.min(state.rng[k][0], state.v[k]), Math.max(state.rng[k][1], state.v[k])];
    }
    buildParameterControls();
    setFrequencies();
    state.yl = null;
    draw(true);
  } catch (e) {
    $('err').textContent = e.message;
  }
}

/** Frequency grid, from the corners of the process and the range of the controller. */
function setFrequencies() {
  let q = state.G.r.slice();
  for (const k of ['Ti', 'Td'])
    if (PARAMETERS[state.tipo].includes(k)) q.push(1 / state.rng[k][0], 1 / state.rng[k][1]);
  const lo = Math.pow(10, Math.ceil(Math.log10(Math.min(...q) / 10)) - 1),
    hi = Math.pow(10, Math.floor(Math.log10(Math.max(...q) * 10)) + 1);
  state.w = [];
  for (let i = 0; i <= 700; i++) state.w.push(lo * Math.pow(hi / lo, i / 700));
}

/** Exact magnitude of the open loop at a frequency, in dB. */
function loopMagnitude(w) {
  const { n, d } = state.G,
    { Kp, Ti, Td } = state.v;
  let g = (Kp * Math.hypot(...evaluateAt(n, w))) / Math.hypot(...evaluateAt(d, w));
  if (state.tipo.includes('I')) g *= Math.hypot(1, 1 / (w * Ti));
  if (state.tipo.includes('D')) g *= Math.hypot(1, w * Td);
  return 20 * Math.log10(g);
}

/** Extend the frequency grid, by decades, if the gain takes the crossover out of it. */
function extendFrequencies() {
  const count = state.w.length - 1,
    first = state.w[0],
    last = state.w[count];
  let lo = first,
    hi = last;
  const slope = (a, b) => loopMagnitude(b) - loopMagnitude(a); // far from the corners, to see how the curve ends
  if (slope(1e3 * hi, 1e6 * hi) < -1) for (let i = 0; i < 20 && loopMagnitude(hi) >= 0; i++) hi *= 10;
  const start = slope(1e-3 * lo, 1e-6 * lo);
  if (Math.abs(start) > 1) for (let i = 0; i < 20 && loopMagnitude(lo) * start <= 0; i++) lo /= 10;
  if (lo === first && hi === last) return;
  const points = Math.round((count * Math.log(hi / lo)) / Math.log(last / first));
  state.w = [];
  for (let i = 0; i <= points; i++) state.w.push(lo * Math.pow(hi / lo, i / points));
}

// ---------- curves
/** Bode curves of the process: mA, fA (asymptotic magnitude and phase) and mR, fR (exact ones). */
function processCurves() {
  const G = state.G,
    out = { mA: [], fA: [], mR: [], fR: [] };
  const base = -90 * G.nint + (G.K < 0 ? -180 : 0) - 360 * unstableTurns(G.n, G.d);
  state.w.forEach(w => {
    const lw = Math.log10(w);
    let m = 20 * Math.log10(Math.abs(G.K)) - 20 * G.nint * lw,
      f = base;
    for (const z of G.fn) {
      const x = lw - Math.log10(z.c);
      m += 20 * z.o * Math.max(x, 0);
      f += (z.rhp ? -1 : 1) * 90 * z.o * factorRamp(x, z.o, z.xi);
    }
    for (const p of G.fd) {
      const x = lw - Math.log10(p.c);
      m -= 20 * p.o * Math.max(x, 0);
      f += (p.rhp ? 1 : -1) * 90 * p.o * factorRamp(x, p.o, p.xi);
    }
    f -= (w * state.L * 180) / Math.PI;
    out.mA.push(m);
    out.fA.push(f);
  });
  let prev = null;
  state.w.forEach((w, i) => {
    const [a, b] = evaluateAt(G.n, w),
      [c, d] = evaluateAt(G.d, w);
    const den = c * c + d * d;
    const re = (a * c + b * d) / den,
      im = (b * c - a * d) / den;
    out.mR.push(10 * Math.log10(re * re + im * im));
    let f = (Math.atan2(im, re) * 180) / Math.PI - (w * state.L * 180) / Math.PI;
    if (prev === null) {
      f += 360 * Math.round((out.fA[0] - f) / 360);
    } else {
      f += 360 * Math.round((prev - f) / 360);
    }
    prev = f;
    out.fR.push(f);
  });
  return out;
}

/** Bode curves of the controller, with the same fields. */
function controllerCurves() {
  const t = state.tipo,
    v = state.v,
    o = { mA: [], fA: [], mR: [], fR: [] };
  state.w.forEach(w => {
    let mA = 20 * Math.log10(v.Kp),
      fA = 0,
      mR = mA,
      fR = 0;
    if (t.includes('I')) {
      const x = Math.log10(w * v.Ti);
      mA -= 20 * Math.min(x, 0);
      fA += -90 + 90 * phaseRamp(x);
      mR += 10 * Math.log10(1 + 1 / (w * v.Ti) ** 2);
      fR += (Math.atan(w * v.Ti) * 180) / Math.PI - 90;
    }
    if (t.includes('D')) {
      const x = Math.log10(w * v.Td);
      mA += 20 * Math.max(x, 0);
      fA += 90 * phaseRamp(x);
      mR += 10 * Math.log10(1 + (w * v.Td) ** 2);
      fR += (Math.atan(w * v.Td) * 180) / Math.PI;
    }
    o.mA.push(mA);
    o.fA.push(fA);
    o.mR.push(mR);
    o.fR.push(fR);
  });
  return o;
}

/** Phase and gain margins from the magnitude m and phase f curves. */
function stabilityMargins(m, f) {
  const w = state.w,
    mf = [],
    mg = [];
  for (let i = 0; i < w.length - 1; i++) {
    if ((m[i] > 0 && m[i + 1] <= 0) || (m[i] < 0 && m[i + 1] >= 0)) {
      const t = -m[i] / (m[i + 1] - m[i]);
      const wc = 10 ** (Math.log10(w[i]) + t * Math.log10(w[i + 1] / w[i]));
      const fc = f[i] + t * (f[i + 1] - f[i]);
      const ref = -180 + 360 * Math.round((fc + 180) / 360);
      mf.push({ w: wc, MF: fc - ref, f: fc });
    }
    // the phase may cross −180° (or −180° ± 360°) downwards or upwards, as with unstable processes. The asymptotic one
    // may also reach it from above and stay there
    const turn = v => Math.floor((v + 180) / 360);
    const ref = -180 + 360 * Math.max(turn(f[i]), turn(f[i + 1]));
    if (f[i] !== f[i + 1] && ((f[i] - ref) * (f[i + 1] - ref) < 0 || (f[i + 1] === ref && f[i] > ref))) {
      const t = (ref - f[i]) / (f[i + 1] - f[i]);
      const wp = 10 ** (Math.log10(w[i]) + t * Math.log10(w[i + 1] / w[i]));
      const mp = m[i] + t * (m[i + 1] - m[i]);
      mg.push({ w: wp, MG: -mp, m: mp, ref });
    }
  }
  const MF = mf.length ? mf.reduce((a, b) => (b.MF < a.MF ? b : a)) : null,
    MG = mg.length ? mg.reduce((a, b) => (Math.abs(b.MG) < Math.abs(a.MG) ? b : a)) : null;
  return { MF, MG, all: mf };
}

// ---------- drawing
const magnitudeCanvas = $('cm'),
  phaseCanvas = $('cf');
let curves = null,
  readingFrequency = null;

/** Limits and step of a vertical axis. mag: in dB (if not, in degrees). */
function niceAxis(lo, hi, mag) {
  const r = Math.max(hi - lo, 1);
  const p = mag ? (r <= 60 ? 10 : r <= 160 ? 20 : 40) : r <= 360 ? 45 : r <= 720 ? 90 : 180;
  let a = p * Math.floor(lo / p),
    b = p * Math.ceil(hi / p);
  if (a === b) {
    a -= p;
    b += p;
  }
  return [a, b, p];
}

/** Recalculate and redraw. reajustar: adjust the vertical axes too; if not, they only grow. */
function draw(reajustar) {
  if (!state.G) return;
  extendFrequencies();
  const g = processCurves(),
    c = controllerCurves(),
    l = {
      mA: g.mA.map((x, i) => x + c.mA[i]),
      fA: g.fA.map((x, i) => x + c.fA[i]),
      mR: g.mR.map((x, i) => x + c.mR[i]),
      fR: g.fR.map((x, i) => x + c.fR[i])
    };
  curves = {
    g,
    c,
    l,
    Ma: stabilityMargins(l.mA, l.fA),
    Mr: stabilityMargins(l.mR, l.fR),
    Mm: stabilityMargins(
      g.mA.map((x, i) => x + c.mR[i]),
      g.fA.map((x, i) => x + c.fR[i])
    )
  };
  if (reajustar || !state.yl) {
    const vis = ['g', 'c', 'l'].filter((k, i) => state.vis[['G', 'C', 'L'][i]]);
    const set = (a, b) => {
      let ys = [];
      for (const k of vis) {
        if (state.vis.a) ys = ys.concat(curves[k][a]);
        if (state.vis.r) ys = ys.concat(curves[k][b]);
      }
      ys = ys.filter(Number.isFinite);
      if (!ys.length) ys = [0, 1];
      return [Math.min(...ys), Math.max(...ys)];
    };
    const [m0, m1] = set('mA', 'mR'),
      [f0, f1] = set('fA', 'fR');
    state.yl = { m: niceAxis(Math.max(m0, m1 - 200) - 5, m1 + 5, true), f: niceAxis(f0 - 5, f1 + 5, false) };
  } else {
    const vis = ['g', 'c', 'l'].filter((k, i) => state.vis[['G', 'C', 'L'][i]]);
    const ext = (a, b) => {
      let ys = [];
      for (const k of vis) {
        if (state.vis.a) ys = ys.concat(curves[k][a]);
        if (state.vis.r) ys = ys.concat(curves[k][b]);
      }
      ys = ys.filter(Number.isFinite);
      return ys.length ? [Math.min(...ys), Math.max(...ys)] : null;
    };
    const em = ext('mA', 'mR'),
      ef = ext('fA', 'fR');
    if (em && em[1] + 5 > state.yl.m[1]) {
      const lo = Math.min(state.yl.m[0], Math.max(em[0], em[1] - 200) - 5);
      state.yl.m = niceAxis(lo, em[1] + 5, true);
    }
    if (ef && (ef[1] + 5 > state.yl.f[1] || ef[0] - 5 < state.yl.f[0]))
      state.yl.f = niceAxis(Math.min(state.yl.f[0], ef[0] - 5), Math.max(state.yl.f[1], ef[1] + 5), false);
  }
  plotBode(magnitudeCanvas, 'm');
  plotBode(phaseCanvas, 'f');
  updateResults();
}

/** Draw one plot. which: 'm' (magnitude) or 'f' (phase). */
function plotBode(cv, which) {
  const dpr = window.devicePixelRatio || 1,
    W = cv.clientWidth,
    H = cv.clientHeight;
  cv.width = W * dpr;
  cv.height = H * dpr;
  const x = cv.getContext('2d');
  x.scale(dpr, dpr);
  const ink = cssColor('--ink'),
    mute = cssColor('--mute'),
    line = cssColor('--line'),
    acc = cssColor('--acc');
  const L = 56,
    Rr = 12,
    T = 10,
    B = 34,
    w = state.w,
    lo = Math.log10(w[0]),
    hi = Math.log10(w[w.length - 1]);
  const [y0, y1, p] = state.yl[which];
  const X = v => L + ((Math.log10(v) - lo) / (hi - lo)) * (W - L - Rr),
    Y = v => T + ((y1 - v) / (y1 - y0)) * (H - T - B);
  x.clearRect(0, 0, W, H);
  x.font = '12px Geist,system-ui,sans-serif';
  x.lineWidth = 1;
  for (let d = Math.floor(lo); d <= Math.ceil(hi); d++)
    for (let k = 1; k < 10; k++) {
      const v = k * 10 ** d;
      if (v < w[0] || v > w[w.length - 1]) continue;
      x.strokeStyle = line;
      x.globalAlpha = k === 1 ? 1 : 0.45;
      x.beginPath();
      x.moveTo(X(v), T);
      x.lineTo(X(v), H - B);
      x.stroke();
      if (k === 1) {
        x.globalAlpha = 1;
        x.fillStyle = mute;
        x.textAlign = 'center';
        x.fillText('10' + superscript(d), X(v), H - B + 16);
      }
    }
  x.globalAlpha = 1;
  for (let v = y0; v <= y1 + 1e-9; v += p) {
    x.strokeStyle = line;
    x.beginPath();
    x.moveTo(L, Y(v));
    x.lineTo(W - Rr, Y(v));
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(v + (which === 'm' ? '' : '°'), L - 6, Y(v) + 4);
  }
  x.textAlign = 'center';
  x.fillStyle = mute;
  if (which === 'f') x.fillText('ω (rad/s)', (L + W) / 2, H - 4);
  x.save();
  x.translate(14, (T + H - B) / 2);
  x.rotate(-Math.PI / 2);
  x.fillText(which === 'm' ? tr('mag') : tr('ph'), 0, 0);
  x.restore();
  const ref =
    which === 'm'
      ? [0]
      : (() => {
          const a = [];
          for (let v = -180; v >= y0; v -= 360) a.push(v);
          for (let v = 180; v <= y1; v += 360) a.push(v);
          return a;
        })();
  x.strokeStyle = ink;
  x.setLineDash([5, 4]);
  ref.forEach(v => {
    if (v < y0 || v > y1) return;
    x.beginPath();
    x.moveTo(L, Y(v));
    x.lineTo(W - Rr, Y(v));
    x.stroke();
  });
  x.setLineDash([]);
  x.save();
  x.beginPath();
  x.rect(L, T, W - L - Rr, H - T - B);
  x.clip();
  const cols = { g: cssColor('--cG'), c: cssColor('--cC'), l: acc };
  for (const [k, K] of [
    ['g', 'G'],
    ['c', 'C'],
    ['l', 'L']
  ]) {
    if (!state.vis[K]) continue;
    for (const [s, flag] of [
      ['A', 'a'],
      ['R', 'r']
    ]) {
      if (!state.vis[flag]) continue;
      const ys = curves[k][(which === 'm' ? 'm' : 'f') + s];
      x.strokeStyle = cols[k];
      x.lineWidth = s === 'A' ? 2.2 : 1.6;
      x.setLineDash(s === 'A' ? [] : [6, 4]);
      x.beginPath();
      ys.forEach((v, i) => {
        const px = X(w[i]),
          py = Y(v);
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      });
      x.stroke();
    }
  }
  x.setLineDash([]);
  if (state.vis.L)
    for (const [M, fill] of [
      [curves.Ma, true],
      [curves.Mr, false]
    ]) {
      if (!state.vis[fill ? 'a' : 'r'] || !M.MF) continue;
      const m = M.MF;
      const py = which === 'm' ? Y(0) : Y(m.f);
      x.beginPath();
      x.arc(X(m.w), py, 5, 0, 7);
      x.lineWidth = 1.6;
      x.strokeStyle = acc;
      x.fillStyle = fill ? acc : cssColor('--card');
      x.fill();
      x.stroke();
    }
  if (readingFrequency) {
    x.strokeStyle = mute;
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(X(readingFrequency), T);
    x.lineTo(X(readingFrequency), H - B);
    x.stroke();
  }
  x.restore();
  cv._m = { L, Rr, W, lo, hi, T, B, H, y0, y1 };
  drawHandles(cv, which, x, X, Y);
}

// ---------- controls on the plot: gain (↕) and corners of the controller (↔)
/**
 * handles: Draggable elements of each plot in the last drawing.
 * drag: Drag in progress.
 * touchStart: Start of a touch that is not on a draggable element.
 */
let handles = { cm: [], cf: [] },
  drag = null,
  touchStart = null;

/** Magnitude and phase of the controller at w. asy: asymptotic. */
function controllerAt(w, asy) {
  const t = state.tipo,
    v = state.v;
  let m = 20 * Math.log10(v.Kp),
    f = 0;
  if (t.includes('I')) {
    const x = Math.log10(w * v.Ti);
    if (asy) {
      m -= 20 * Math.min(x, 0);
      f += -90 + 90 * phaseRamp(x);
    } else {
      m += 10 * Math.log10(1 + 1 / (w * v.Ti) ** 2);
      f += (Math.atan(w * v.Ti) * 180) / Math.PI - 90;
    }
  }
  if (t.includes('D')) {
    const x = Math.log10(w * v.Td);
    if (asy) {
      m += 20 * Math.max(x, 0);
      f += 90 * phaseRamp(x);
    } else {
      m += 10 * Math.log10(1 + (w * v.Td) ** 2);
      f += (Math.atan(w * v.Td) * 180) / Math.PI;
    }
  }
  return [m, f];
}

/** Draw the draggable elements: gain (↕) and corners of the controller (↔). */
function drawHandles(cv, which, x, X, Y) {
  const hs = (handles[cv.id] = []);
  if (!state.vis.C || !(state.vis.a || state.vis.r)) return;
  const asy = state.vis.a,
    t = state.tipo,
    v = state.v,
    e = parameterLabels(t),
    m = cv._m;
  const w0 = state.w[0] * 1.6,
    w1 = state.w[state.w.length - 1] / 1.6,
    cl = w => Math.min(w1, Math.max(w0, w)),
    inX = w => w >= state.w[0] && w <= state.w[state.w.length - 1];
  const cC = cssColor('--cC'),
    card = cssColor('--card'),
    ink = cssColor('--ink');
  x.font = '11.5px Geist,system-ui,sans-serif';
  // corners
  const cs = [];
  if (t.includes('I')) cs.push(['Ti', t === 'PID' ? '1/τᵢ' : '1/Tᵢ']);
  if (t.includes('D')) cs.push(['Td', t === 'PID' ? '1/τd' : '1/Td']);
  for (const [k, lab] of cs) {
    const w = 1 / v[k];
    if (!inX(w)) continue;
    const [mg, fs] = controllerAt(w, asy),
      py = Y(which === 'm' ? mg : fs),
      px = X(w);
    if (py < m.T - 2 || py > m.H - m.B + 2) continue;
    x.fillStyle = cC;
    x.strokeStyle = card;
    x.lineWidth = 2;
    x.beginPath();
    x.arc(px, py, 6, 0, 7);
    x.fill();
    x.stroke();
    x.fillStyle = cC;
    x.textAlign = 'center';
    x.fillText(lab + ' ↔', px, which === 'm' ? py + 19 : py - 11);
    hs.push({ k, t: 'w', x: px, y: py });
  }
  if (which !== 'm') return;
  // gain: label at the right end of the curve of the controller
  const txt = `${e.Kp} ↕`,
    tw = x.measureText(txt).width + 12,
    px = m.W - m.Rr - tw / 2 - 3,
    wk = 10 ** (m.lo + ((px - m.L) / (m.W - m.L - m.Rr)) * (m.hi - m.lo));
  const py = Math.min(m.H - m.B - 12, Math.max(m.T + 12, Y(controllerAt(wk, asy)[0])));
  x.fillStyle = card;
  x.strokeStyle = cC;
  x.lineWidth = 1.5;
  x.beginPath();
  x.rect(px - tw / 2, py - 11, tw, 22);
  x.fill();
  x.stroke();
  x.fillStyle = cC;
  x.textAlign = 'center';
  x.fillText(txt, px, py + 4);
  hs.push({ k: 'Kp', t: 'k', x: px, y: py, hw: tw / 2, hh: 11 });
}

/** Draggable element at the pointer. tch: larger margin for fingers. */
function handleAt(cv, ev, tch) {
  const r = cv.getBoundingClientRect(),
    px = ev.clientX - r.left,
    py = ev.clientY - r.top,
    pad = tch ? 10 : 3;
  let best = null,
    bd = 1e9;
  for (const h of handles[cv.id] || []) {
    let d;
    if (h.t === 'k') {
      if (Math.abs(px - h.x) <= h.hw + pad && Math.abs(py - h.y) <= h.hh + pad) d = 50;
      else continue;
    } else {
      d = Math.hypot(px - h.x, py - h.y);
      if (d > (tch ? 22 : 10)) continue;
    }
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  return best;
}

/** Change a parameter within its range and update its controls. */
function setParameter(k, val) {
  const [a, b] = state.rng[k];
  val = Math.min(b, Math.max(a, val));
  state.v[k] = val;
  const r = $('r' + k),
    n = $('n' + k);
  if (r) r.value = Math.log10(val);
  if (n) n.value = +val.toPrecision(4);
  draw(false);
}

/** Move the element being dragged. */
function dragHandle(ev) {
  const cv = drag.cv,
    m = cv._m,
    r = cv.getBoundingClientRect();
  if (drag.h.t === 'k') {
    const dy = ev.clientY - drag.y0,
      ddb = (-dy * (m.y1 - m.y0)) / (m.H - m.T - m.B);
    drag.y0 = ev.clientY;
    setParameter('Kp', state.v.Kp * 10 ** (ddb / 20));
  } else {
    const px = Math.min(m.W - m.Rr, Math.max(m.L, ev.clientX - r.left)),
      w = 10 ** (m.lo + ((px - m.L) / (m.W - m.L - m.Rr)) * (m.hi - m.lo));
    setParameter(drag.h.k, 1 / w);
  }
}

/** Number as text, with decimal comma in Spanish. */
const formatValue = (v, n = 3) =>
  Number.isFinite(v) ? (+v.toPrecision(n)).toString().replace('.', LANG === 'es' ? ',' : '.') : '—';

/** Margins and equivalent standard PID. */
function updateResults() {
  const t = state.tipo,
    v = state.v,
    e = parameterLabels(t);
  const row = (k, M) => {
    const nm = tr(k),
      en = LANG !== 'es',
      cap = nm.charAt(0).toUpperCase() + nm.slice(1),
      pm = en ? `${cap} ${tr('PM')}` : `${tr('PM')} ${nm}`,
      lt = en ? `${cap} ${tr('L')}` : `${tr('L')} ${nm}`;
    return (
      `<div>` +
      (M.MF
        ? `<p class="big ${k === 'asy' ? 'a' : k === 're' ? 'rr' : 'mm'}">${pm} = ${formatValue(M.MF.MF, 3)}°</p><p>ω<sub>c</sub> = ${formatValue(M.MF.w, 4)} rad/s${M.MG ? ` · ${tr('GM')} = ${formatValue(M.MG.MG, 3)} dB ${tr('at')} ${formatValue(M.MG.w, 4)} rad/s` : ` · ${tr('GM')} = ∞`}</p>`
        : `<p class="big">${lt}: ${tr('noCross')}</p>`) +
      `</div>`
    );
  };
  if (t === 'PID' && $('std')) {
    const KP = v.Kp * (1 + v.Td / v.Ti),
      TI = v.Ti + v.Td,
      TD = (v.Ti * v.Td) / (v.Ti + v.Td);
    $('std').innerHTML =
      `${tr('std')}K<sub>P</sub> = ${formatValue(KP, 4)}, T<sub>I</sub> = ${formatValue(TI, 4)} s, T<sub>D</sub> = ${formatValue(TD, 4)} s`;
  }
  $('out').innerHTML = `${row('asy', curves.Ma)}${row('re', curves.Mr)}${row('mixd', curves.Mm)}`;
}

// ---------- controls
/** Buttons to choose the controller, and its formula. */
function buildControllerButtons() {
  $('seg').innerHTML = ['P', 'PI', 'PD', 'PID']
    .map(t => `<button type="button" data-t="${t}" aria-pressed="${t === state.tipo}">${t}</button>`)
    .join('');
  const f = {
    P: 'C(s) = K<sub>p</sub>',
    PI: 'C(s) = K<sub>p</sub>(1 + 1/(T<sub>i</sub>s))',
    PD: 'C(s) = K<sub>p</sub>(1 + T<sub>d</sub>s)',
    PID: 'C(s) = K<sub>c</sub>(1 + 1/(τ<sub>i</sub>s))(1 + τ<sub>d</sub>s) &nbsp;<small>(' + tr('ser') + ')</small>'
  };
  $('cform').innerHTML = f[state.tipo];
}

/** Sliders and boxes of the parameters. */
function buildParameterControls() {
  const e = parameterLabels(state.tipo);
  $('pars').innerHTML =
    PARAMETERS[state.tipo]
      .map(k => {
        const [a, b] = state.rng[k];
        return `<div class="par"><b>${e[k]}</b><input type="range" id="r${k}" min="${Math.log10(a)}" max="${Math.log10(b)}" step="0.001" value="${Math.log10(state.v[k])}" aria-label="${e[k]}"><input type="number" id="n${k}" value="${+state.v[k].toPrecision(4)}" step="any" min="0" aria-label="${e[k]}"></div>`;
      })
      .join('') +
    (state.tipo === 'PID' ? '<p id="std" style="margin:8px 0 0;font-size:13px;color:var(--mute)"></p>' : '');
  PARAMETERS[state.tipo].forEach(k => {
    const r = $('r' + k),
      n = $('n' + k);
    r.addEventListener('input', () => {
      state.v[k] = 10 ** +r.value;
      n.value = +state.v[k].toPrecision(4);
      draw(false);
    });
    r.addEventListener('change', () => draw(true));
    n.addEventListener('change', () => {
      const v = parseFloat(n.value);
      if (!(v > 0)) {
        n.value = +state.v[k].toPrecision(4);
        return;
      }
      state.v[k] = v;
      if (v < state.rng[k][0] || v > state.rng[k][1]) {
        state.rng[k] = [Math.min(state.rng[k][0], v), Math.max(state.rng[k][1], v)];
        buildParameterControls();
        setFrequencies();
      } else r.value = Math.log10(v);
      draw(true);
    });
  });
}
$('seg').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  state.tipo = b.dataset.t;
  buildControllerButtons();
  buildParameterControls();
  setFrequencies();
  draw(true);
});
$('ex').innerHTML = EXAMPLES.map((e, i) => `<button type="button" data-i="${i}">${e[0]}</button>`).join('');
$('ex').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  $('gin').value = EXAMPLES[+b.dataset.i][0];
  state.init = false;
  setG();
});
$('gin').addEventListener('change', () => {
  state.init = false;
  setG();
});
$('xir').addEventListener('change', ev => {
  state.xiRule = ev.target.checked;
  draw(true);
});

/** Legend: [key, text, colour]. */
const LEGEND = [
  ['G', 'lG', '--cG'],
  ['C', 'lC', '--cC'],
  ['L', 'lL', '--acc'],
  ['a', 'lA', null],
  ['r', 'lR', null]
];
$('leg').innerHTML = LEGEND.map(
  ([k, t, c]) =>
    `<label><input type="checkbox" data-k="${k}" checked> ${c ? `<span class="sw" style="border-color:var(${c})"></span>` : `<span class="sw ${k === 'r' ? 'dash' : ''}" style="border-color:var(--ink)"></span>`}<span data-i18n="${t}"></span></label>`
).join('');
$('leg').addEventListener('change', ev => {
  const k = ev.target.dataset.k;
  if (!k) return;
  state.vis[k] = ev.target.checked;
  draw(true);
});

/** Reading line at the pointer, with the values of the curves. */
function moveReadingLine(ev) {
  const cv = ev.currentTarget,
    m = cv._m;
  if (!m || !curves) return;
  const r = cv.getBoundingClientRect();
  const px = ev.clientX - r.left;
  if (px < m.L || px > m.W - m.Rr) {
    readingFrequency = null;
  } else {
    readingFrequency = 10 ** (m.lo + ((px - m.L) / (m.W - m.L - m.Rr)) * (m.hi - m.lo));
  }
  plotBode(magnitudeCanvas, 'm');
  plotBode(phaseCanvas, 'f');
  if (!readingFrequency) {
    $('tip').textContent = '';
    return;
  }
  const i = Math.min(
    state.w.length - 1,
    Math.max(
      0,
      Math.round(
        (Math.log10(readingFrequency / state.w[0]) / Math.log10(state.w[state.w.length - 1] / state.w[0])) *
          (state.w.length - 1)
      )
    )
  );
  const p = (k, n) =>
    `${n}: ${formatValue(curves[k].mA[i], 3)} dB, ${formatValue(curves[k].fA[i], 4)}° (${tr('tipRe')} ${formatValue(curves[k].mR[i], 3)} dB, ${formatValue(curves[k].fR[i], 4)}°)`;
  $('tip').innerHTML =
    `ω = ${formatValue(state.w[i], 3)} rad/s<br>` +
    [
      ['g', 'G'],
      ['c', 'C'],
      ['l', tr('L')]
    ]
      .map(([k, n]) => p(k, n))
      .join('<br>');
}
for (const cv of [magnitudeCanvas, phaseCanvas]) {
  keepScrollUnless(cv, (px, py, touch) => handleAt(cv, touch, true));
  cv.addEventListener('pointerdown', ev => {
    const h = handleAt(cv, ev, ev.pointerType !== 'mouse');
    if (h) {
      drag = { cv, h, y0: ev.clientY, v0: state.v.Kp };
      cv.setPointerCapture(ev.pointerId);
      cv.style.cursor = h.t === 'k' ? 'ns-resize' : 'ew-resize';
      readingFrequency = null;
      $('tip').textContent = '';
      ev.preventDefault();
      return;
    }
    if (ev.pointerType !== 'mouse') touchStart = { x: ev.clientX, y: ev.clientY, h: false };
  });
  cv.addEventListener('pointermove', ev => {
    if (drag) {
      if (drag.cv === cv) dragHandle(ev);
      return;
    }
    if (ev.pointerType !== 'mouse') {
      if (!touchStart) return;
      const dx = ev.clientX - touchStart.x,
        dy = ev.clientY - touchStart.y;
      if (!touchStart.h) {
        if (Math.abs(dx) > 6 && Math.abs(dx) > 1.5 * Math.abs(dy)) touchStart.h = true;
        else return;
      }
      moveReadingLine(ev);
      return;
    }
    if (ev.pointerType === 'mouse') {
      const h = handleAt(cv, ev, false);
      cv.style.cursor = h ? (h.t === 'k' ? 'ns-resize' : 'ew-resize') : '';
    }
    moveReadingLine(ev);
  });
  const end = () => {
    if (drag && drag.cv === cv) {
      drag = null;
      cv.style.cursor = '';
      draw(true);
    }
  };
  cv.addEventListener('pointerup', ev => {
    if (
      touchStart &&
      !touchStart.h &&
      ev.pointerType !== 'mouse' &&
      Math.hypot(ev.clientX - touchStart.x, ev.clientY - touchStart.y) < 8
    )
      moveReadingLine(ev);
    touchStart = null;
    end();
  });
  cv.addEventListener('pointercancel', () => {
    touchStart = null;
    end();
  });
  cv.addEventListener('pointerleave', ev => {
    if (drag || ev.pointerType !== 'mouse') return;
    readingFrequency = null;
    plotBode(magnitudeCanvas, 'm');
    plotBode(phaseCanvas, 'f');
    $('tip').textContent = '';
  });
}
redrawOnResize([magnitudeCanvas], () => {
  if (curves) {
    plotBode(magnitudeCanvas, 'm');
    plotBode(phaseCanvas, 'f');
  }
});
applyI18n();
window.onLang = () => {
  buildControllerButtons();
  setG();
};
buildControllerButtons();
setG();

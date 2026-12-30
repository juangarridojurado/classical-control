/* @include dom examples format canvas pointer polynomial complex transfer-function */

// ---------- evaluation of G
/** G(s)·e^(−sL) at the complex number s. */
function plantAt(s) {
  let g = complexDiv(polyEval(state.G.n, s), polyEval(state.G.d, s));
  if (state.L > 0) {
    const m = Math.exp(-s[0] * state.L),
      a = -s[1] * state.L;
    g = complexMul(g, [m * Math.cos(a), m * Math.sin(a)]);
  }
  return g;
}

/** G(jω) with dead time, as [real, imaginary]. */
const frequencyResponse = w => plantAt([0, w]);

// ---------- state
/** Examples: [key, G(s), dead time, initial K]. */
const EXAMPLES = [
  ['a', '1/(s(s+1)(s+2))', 0, 2],
  ['b', '(s+1)/(s^2(0.1s+1))', 0, 1],
  ['c', '(s+2)/((s-1)(s+5))', 0, 4],
  ['d', '1/(s+1)', 1, 1],
  ['e', '(s+1)^2/s^3', 0, 2],
  ['f', '0.38(s^2+0.1s+0.55)/(s(s+1)(s^2+0.06s+0.5))', 0, 1]
];

/**
 * Current state. G: transfer function {n, d}; L: dead time; K: gain; w: marked frequency; ej: example; mv: keep the
 * curve of G and move the point −1/K; grid: frequency grid (see buildGrid); ND: limits of the Nyquist plot; info: see
 * systemInfo.
 */
const state = { G: null, L: 0, K: 1, w: 1, ej: 'a', mv: false, grid: null, ND: null, info: null };

/**
 * Data of G: n0 poles at the origin, P unstable poles, bad (poles on the jω axis), lo and hi (slowest and fastest
 * singularities), c = lim s^n0·G(s) and m0 zeros at the origin.
 */
function systemInfo() {
  const rd = polyRoots(state.G.d);
  let n0 = 0,
    P = 0,
    bad = false;
  for (const [re, im] of rd) {
    const m = Math.hypot(re, im);
    if (m < 1e-9) n0++;
    else if (Math.abs(re) < 1e-9 * (1 + m)) bad = true;
    else if (re > 0) P++;
  }
  const nz = rd
    .map(([re, im]) => Math.hypot(re, im))
    .filter(m => m > 1e-9)
    .concat(
      polyRoots(state.G.n)
        .map(([re, im]) => Math.hypot(re, im))
        .filter(m => m > 1e-9)
    );
  // c = lim s^n0·G(s) (real), for the closure at infinity
  const m0 = lowestPower(state.G.n);
  const c = state.G.n[m0] / state.G.d[n0];
  return { n0, P, bad, lo: nz.length ? Math.min(...nz) : 1, hi: nz.length ? Math.max(...nz) : 1, c, m0 };
}

/**
 * Frequency grid from w0 to w1 with modulus m and continuous phase ph at each point; pr is the phase without the dead
 * time. range: wider limits than those given by the poles, zeros and dead time.
 */
function buildGrid(range) {
  const I = state.info;
  let hi = I.hi;
  if (state.L > 0) hi = Math.max(hi, 10 / state.L);
  let w0 = 10 ** Math.floor(Math.log10(I.lo / 30));
  let w1 = 10 ** Math.ceil(Math.log10(hi * 30));
  if (state.L > 0)
    w1 = Math.min(w1, Math.max(10 ** Math.ceil(Math.log10(5 / state.L)), 10 ** Math.ceil(Math.log10(3 * I.hi))));
  const ratio = Math.log(w1 / w0) / 1200, // of two consecutive frequencies
    ws = [],
    pts = [];
  if (range) ({ w0, w1 } = range);
  const N = Math.round(Math.log(w1 / w0) / ratio);
  for (let i = 0; i <= N; i++) ws.push(w0 * (w1 / w0) ** (i / N));
  const first = state.L > 0 ? 1.5 / state.L / ratio : Infinity;
  if (first < w1) {
    // at high frequencies, points close enough to follow the phase of the dead time
    while (ws.length && ws[ws.length - 1] > first) ws.pop();
    for (let w = first; w < w1; w += 1.5 / state.L) ws.push(w);
    ws.push(w1);
  }
  let prev = null,
    off = 0;
  for (const w of ws) {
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

/** Phase of G without dead time, between −π and π. */
function rationalPhase(w) {
  const g = complexDiv(polyEval(state.G.n, [0, w]), polyEval(state.G.d, [0, w]));
  return Math.atan2(g[1], g[0]);
}

/**
 * Extend the grid, by decades, if the gain takes the crossover out of it. It does not shrink until G changes, so that
 * the plots do not jump while the gain is dragged. With dead time, the number of turns of the curve is limited.
 */
function extendGrid() {
  const { n, d } = state.G,
    { n0, m0 } = state.info,
    gain = w => state.K * Math.hypot(...frequencyResponse(w));
  let { w0, w1 } = state.grid;
  for (let i = 0; i < 30 && n.length < d.length && gain(w1) >= 1 && !(10 * w1 * state.L > 3e4); i++) w1 *= 10;
  for (let i = 0; i < 30 && ((n0 > m0 && gain(w0) <= 1) || (m0 > n0 && gain(w0) >= 1)); i++) w0 /= 10;
  if (w0 !== state.grid.w0 || w1 !== state.grid.w1) buildGrid({ w0, w1 });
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

// ---------- encirclements of −1
/**
 * Clockwise encirclements N of −1 by K·G along the Nyquist contour, adding the angle of 1 + K·G in small steps. minF:
 * smallest |1 + K·G| found.
 */
function countEncirclements(K) {
  const I = state.info,
    eps = 1e-4 * I.lo,
    R = 1e4 * I.hi * (1 + (state.L > 0 ? 1 : 0));
  const F = s => {
    const g = plantAt(s);
    return [1 + K * g[0], K * g[1]];
  };
  let tot = 0,
    minF = Infinity;
  const ang = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]);
  const seg = (p, t0, t1, f0, f1, dp) => {
    const d = ang(f0, f1);
    // on the jω axis, the phase of the dead time may turn several times between two points
    const turns =
      state.L > 0 &&
      Math.max(Math.hypot(f0[0] - 1, f0[1]), Math.hypot(f1[0] - 1, f1[1])) > 0.5 &&
      Math.abs(p(t1)[1] - p(t0)[1]) * state.L > 1.5;
    if ((Math.abs(d) < 0.4 && dp > 3 && !turns) || dp > 26) return d;
    const tm = (t0 + t1) / 2,
      fm = F(p(tm));
    minF = Math.min(minF, Math.hypot(fm[0], fm[1]));
    return seg(p, t0, tm, f0, fm, dp + 1) + seg(p, tm, t1, fm, f1, dp + 1);
  };
  const run = (p, n) => {
    let fp = F(p(0));
    for (let i = 1; i <= n; i++) {
      const f = F(p(i / n));
      minF = Math.min(minF, Math.hypot(f[0], f[1]));
      tot += seg(p, (i - 1) / n, i / n, fp, f, 0);
      fp = f;
    }
  };
  run(t => [0, -R * (eps / R) ** t], 300);
  if (I.n0 > 0)
    run(t => {
      const th = -Math.PI / 2 + Math.PI * t;
      return [eps * Math.cos(th), eps * Math.sin(th)];
    }, 200);
  else run(t => [0, -eps + 2 * eps * t], 4);
  run(t => [0, eps * (R / eps) ** t], 300);
  run(t => {
    const th = Math.PI / 2 - Math.PI * t;
    return [R * Math.cos(th), R * Math.sin(th)];
  }, 200);
  return { N: -Math.round(tot / (2 * Math.PI)), minF };
}

/** Padé approximation of order n of the dead time: {num, den}. */
function padeDelay(n) {
  const c = [];
  let f = k => {
    let r = 1;
    for (let i = 2; i <= k; i++) r *= i;
    return r;
  };
  for (let k = 0; k <= n; k++) c.push((f(2 * n - k) * f(n)) / (f(2 * n) * f(k) * f(n - k)));
  const num = c.map((v, k) => v * (-state.L) ** k),
    den = c.map((v, k) => v * state.L ** k);
  return { num, den };
}

/**
 * Number of closed-loop poles in the right half-plane (Z) and on the axis (ax). With dead time, a 6th-order Padé
 * approximation is used.
 */
function closedLoopPoles(K) {
  let n = state.G.n,
    d = state.G.d;
  if (state.L > 0) {
    const p = padeDelay(6);
    n = polyMul(n, p.num);
    d = polyMul(d, p.den);
  }
  const ch = polyAdd(d, polyScale(n, K));
  const rs = polyRoots(ch);
  return {
    Z: rs.filter(([re, im]) => re > 1e-7 * (1 + Math.hypot(re, im))).length,
    ax: rs.filter(([re, im]) => Math.abs(re) <= 1e-7 * (1 + Math.hypot(re, im))).length
  };
}

// ---------- margins of K·G
/** Root of f between the frequencies a and b, by bisection on a logarithmic scale. */
function bisect(f, a, b) {
  let fa = f(a);
  for (let i = 0; i < 60; i++) {
    const m = Math.sqrt(a * b),
      fm = f(m);
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m;
      fa = fm;
    } else b = m;
  }
  return Math.sqrt(a * b);
}

/**
 * Points {w, m} where G starts (ω = 0) or ends (ω = ∞) on the negative real axis, with modulus m. The frequency grid
 * does not contain them, but the stability may also change there.
 */
function endCrossings() {
  const { n, d } = state.G,
    I = state.info,
    out = [];
  if (I.n0 === 0 && I.m0 === 0 && I.c < 0) out.push({ w: 0, m: -I.c });
  if (state.L === 0 && n.length === d.length) {
    const end = n[n.length - 1] / d[d.length - 1];
    if (end < 0) out.push({ w: Infinity, m: -end });
  }
  return out;
}

/**
 * Phase margin, in degrees, for a phase in degrees at the crossover: distance down to −180°. With a phase above 90°, which
 * several zeros may give, −1 is reached before, at 180°, and the margin is the distance to it.
 */
const phaseMargin = phase => phase + 180 - 360 * Math.max(0, Math.ceil((phase - 90 - 1e-6) / 360));

/** Margins of K·G: gain gm {w, m}, phase pm {w, pm} and sensitivity ms {w, d}. */
function stabilityMargins(K) {
  const P = state.grid.pts,
    out = { gm: null, pm: null, ms: null };
  // crossings with −180° (mod 360°)
  const cr = endCrossings().map(p => ({ w: p.w, m: K * p.m }));
  for (let i = 1; i < P.length; i++) {
    const k0 = Math.floor((P[i - 1].ph + Math.PI) / (2 * Math.PI)),
      k1 = Math.floor((P[i].ph + Math.PI) / (2 * Math.PI));
    if (k0 !== k1) {
      const tgt = -Math.PI + 2 * Math.PI * Math.max(k0, k1);
      const w = bisect(w => phaseAt(w) - tgt, P[i - 1].w, P[i].w);
      const g = frequencyResponse(w);
      cr.push({ w, m: K * Math.hypot(g[0], g[1]) });
    }
  }
  if (cr.length) {
    cr.sort((a, b) => Math.abs(Math.log(a.m)) - Math.abs(Math.log(b.m)));
    out.gm = cr[0];
    out.gmAll = cr;
  }
  // crossings with |K·G| = 1
  const pc = [];
  for (let i = 1; i < P.length; i++) {
    const a = Math.log(K * P[i - 1].m),
      b = Math.log(K * P[i].m);
    if (Math.sign(a) !== Math.sign(b) && Number.isFinite(a) && Number.isFinite(b)) {
      const w = bisect(
        w => {
          const g = frequencyResponse(w);
          return Math.log(K * Math.hypot(g[0], g[1]));
        },
        P[i - 1].w,
        P[i].w
      );
      pc.push({ w, pm: phaseMargin((phaseAt(w) * 180) / Math.PI) });
    }
  }
  if (pc.length) {
    // with two unstable poles the phase goes up from −360°: the margin that counts is the closest to −180°
    const turns = unstableTurns(state.G.n, state.G.d);
    pc.sort((a, b) => (turns ? Math.abs(a.pm) - Math.abs(b.pm) : a.pm - b.pm));
    out.pm = pc[0];
  }
  // sensitivity margin: smallest distance from K·G(jω) to −1
  let bi = 0,
    bd = Infinity;
  P.forEach((p, i) => {
    const d = Math.hypot(1 + K * p.re, K * p.im);
    if (d < bd) {
      bd = d;
      bi = i;
    }
  });
  let a = P[Math.max(0, bi - 1)].w,
    b = P[Math.min(P.length - 1, bi + 1)].w;
  const dist = w => {
    const g = frequencyResponse(w);
    return Math.hypot(1 + K * g[0], K * g[1]);
  };
  for (let i = 0; i < 60; i++) {
    const m1 = a * (b / a) ** (1 / 3),
      m2 = a * (b / a) ** (2 / 3);
    if (dist(m1) < dist(m2)) b = m2;
    else a = m1;
  }
  const ws = Math.sqrt(a * b);
  out.ms = { w: ws, d: dist(ws) };
  // crossover beyond the grid (see extendGrid): the smallest distance is not known
  out.isOutside = state.G.n.length < state.G.d.length && K * P[P.length - 1].m >= 1;
  if (out.isOutside) out.ms = null;
  // K·G ends at 0 when it has more poles than zeros: the distance to −1 is never larger than 1
  else if (out.ms.d >= 1 && state.G.n.length < state.G.d.length) out.ms = { w: state.grid.w1, d: 1, end: true };
  return out;
}

// ---------- format and drawing
/** Number as shown in the texts of this tool. */
const formatValue = v => formatNumber(v, 3, { missing: '—' });

/** Scale of the last Nyquist plot. */
let nyquistScale = null;

/** The plane shows K·G/Kv: Kv = 1 (curve K·G, point −1) or Kv = K (curve G, point −1/K). */
const drawingGain = () => (state.mv ? state.K : 1);

/** Limits of the Nyquist plot. */
function nyquistLimits() {
  const P = state.grid.pts,
    I = state.info,
    k = state.K / drawingGain();
  let x0 = -1 / drawingGain(),
    x1 = 0,
    y = 0;
  // with integrators, show the area of interest: up to 2 (or 1.5 times the farthest crossing with the negative real axis)
  let cap = Infinity;
  if (I.n0) {
    cap = 2;
    for (const v of I.kcr) cap = Math.max(cap, (1.5 * state.K) / v);
  }
  cap /= drawingGain();
  for (const p of P)
    if (k * p.m <= cap) {
      x0 = Math.min(x0, k * p.re);
      x1 = Math.max(x1, k * p.re);
      y = Math.max(y, Math.abs(k * p.im));
    }
  x0 = Math.min(x0, -1.2 / drawingGain());
  x1 = Math.max(x1, 0.3 / drawingGain());
  const sp = Math.max(x1 - x0, 2 * y, 1e-6);
  return { x0: x0 - 0.08 * sp, x1: x1 + 0.08 * sp, y: y + 0.08 * sp };
}

/** Draw the Nyquist plot with the margins M. */
function drawNyquist(M) {
  const [x, W, H] = prepareCanvas($('cn'));
  let D = state.ND;
  const nd = nyquistLimits();
  if (!D || (!drag.k && (nd.x0 < D.x0 || nd.x1 > D.x1 || nd.y > D.y || nd.x1 - nd.x0 < 0.35 * (D.x1 - D.x0))))
    D = state.ND = nd;
  const p = 10,
    sc = Math.min((W - 2 * p) / (D.x1 - D.x0), (H - 2 * p) / (2 * D.y)),
    cx = W / 2 - ((D.x0 + D.x1) / 2) * sc,
    cy = H / 2,
    X = v => cx + v * sc,
    Y = v => cy - v * sc;
  nyquistScale = { X, Y, cx, sc };
  const line2 = cssColor('--line2'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB'),
    cR = cssColor('--cR'),
    cA = cssColor('--cA');
  x.fillStyle = cssColor('--bg');
  x.fillRect(0, 0, W, H);
  const xr0 = -cx / sc,
    xr1 = (W - cx) / sc,
    yr = H / 2 / sc,
    st = niceStep((xr1 - xr0) / 6);
  x.strokeStyle = line2;
  x.lineWidth = 1;
  for (let v = Math.ceil(xr0 / st) * st; v <= xr1; v += st) {
    x.beginPath();
    x.moveTo(X(v), 0);
    x.lineTo(X(v), H);
    x.stroke();
  }
  for (let v = Math.ceil(-yr / st) * st; v <= yr; v += st) {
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
  const kv = drawingGain(),
    k = state.K / kv,
    crit = -1 / kv,
    Pp = state.grid.pts,
    I = state.info;
  // unit circle (scaled) and margins
  if ($('sm').checked) {
    x.strokeStyle = mute;
    x.setLineDash([3, 4]);
    x.lineWidth = 1;
    x.beginPath();
    x.arc(X(0), Y(0), sc / kv, 0, 7);
    x.stroke();
    x.setLineDash([]);
  }
  if ($('ss').checked && M.ms) {
    const r = M.ms.d / kv;
    x.strokeStyle = cA;
    x.fillStyle = cA;
    x.lineWidth = 1.4;
    x.beginPath();
    x.arc(X(crit), Y(0), r * sc, 0, 7);
    x.stroke();
    const g = frequencyResponse(M.ms.w);
    x.beginPath();
    x.moveTo(X(crit), Y(0));
    x.lineTo(X(k * g[0]), Y(k * g[1]));
    x.stroke();
    x.beginPath();
    x.arc(X(k * g[0]), Y(k * g[1]), 3.5, 0, 7);
    x.fill();
    x.font = '12px Geist,system-ui,sans-serif';
    x.textAlign = 'left';
    x.fillText('1/Mₛ', (X(crit) + X(k * g[0])) / 2 + 5, (Y(0) + Y(k * g[1])) / 2 + (g[1] > 0 ? -6 : 14));
  }
  // curve for ω < 0 (mirror image) and ω > 0
  const path = (sgn, c, w, dash) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.setLineDash(dash || []);
    x.beginPath();
    let on = false;
    for (const q of Pp) {
      const a = X(k * q.re),
        b = Y(sgn * k * q.im);
      if (Math.abs(a) > 1e5 || Math.abs(b) > 1e5) {
        on = false;
        continue;
      }
      on ? x.lineTo(a, b) : x.moveTo(a, b);
      on = true;
    }
    x.stroke();
    x.setLineDash([]);
  };
  path(-1, cR, 1.6, [5, 4]);
  path(1, acc, 2.3);
  const arrow = (i, sgn, c) => {
    const a = Pp[i],
      b = Pp[Math.min(i + 4, Pp.length - 1)];
    const ax = X(k * a.re),
      ay = Y(sgn * k * a.im),
      bx = X(k * b.re),
      by = Y(sgn * k * b.im);
    if (ax < 0 || ax > W || ay < 0 || ay > H) return;
    let ang = Math.atan2(by - ay, bx - ax);
    if (sgn < 0) ang += Math.PI;
    if (!Number.isFinite(ang)) return;
    x.save();
    x.fillStyle = c;
    x.translate(ax, ay);
    x.rotate(ang);
    x.beginPath();
    x.moveTo(6, 0);
    x.lineTo(-5, -5);
    x.lineTo(-5, 5);
    x.closePath();
    x.fill();
    x.restore();
  };
  // arrows at visible points of the curve
  const vis = [];
  Pp.forEach((q, i) => {
    const a = X(k * q.re),
      b = Y(k * q.im);
    if (a > 10 && a < W - 10 && b > 10 && b < H - 10) vis.push(i);
  });
  if (vis.length > 8)
    for (const f of [0.3, 0.7]) {
      const i = vis[Math.floor(f * (vis.length - 1))];
      arrow(i, 1, acc);
      arrow(i, -1, cR);
    }
  // closure at infinity with integrators: arc of −n·180° (from ω = 0⁻ to ω = 0⁺)
  if (I.n0 > 0) {
    const ph0 = Math.atan2(0, k * I.c) - (I.n0 * Math.PI) / 2,
      Rv = (0.47 * Math.max(W, H)) / sc;
    x.strokeStyle = mute;
    x.lineWidth = 1.3;
    x.setLineDash([2, 4]);
    x.beginPath();
    const A0 = ph0 + I.n0 * Math.PI,
      A1 = ph0;
    for (let j = 0; j <= 120; j++) {
      const th = A0 + ((A1 - A0) * j) / 120,
        a = X(Rv * Math.cos(th)),
        b = Y(Rv * Math.sin(th));
      j ? x.lineTo(a, b) : x.moveTo(a, b);
    }
    x.stroke();
    x.setLineDash([]);
    const th = (A0 + A1) / 2;
    const a = X(0.97 * Rv * Math.cos(th)),
      b = Y(0.97 * Rv * Math.sin(th));
    x.fillStyle = mute;
    x.font = '11.5px Geist,system-ui,sans-serif';
    x.textAlign = 'center';
    if (a > 20 && a < W - 20 && b > 14 && b < H - 6) x.fillText(tr('arcL').replace('{n}', I.n0 * 180), a, b);
  }
  // gain and phase margins
  if ($('sm').checked) {
    x.font = '12px Geist,system-ui,sans-serif';
    if (M.gm) {
      const xr = (-k * M.gm.m) / state.K;
      x.strokeStyle = cB;
      x.fillStyle = cB;
      x.lineWidth = 2.2;
      x.beginPath();
      x.moveTo(X(xr), Y(0) - 5);
      x.lineTo(X(xr), Y(0) + 5);
      x.stroke();
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(X(xr), Y(0) - 9);
      x.lineTo(X(crit), Y(0) - 9);
      x.stroke();
      x.textAlign = 'center';
      x.fillText(tr('gmS'), (X(xr) + X(crit)) / 2, Y(0) - 14);
    }
    if (M.pm) {
      const g = frequencyResponse(M.pm.w),
        gx = k * g[0],
        gy = k * g[1];
      x.strokeStyle = cB;
      x.fillStyle = cB;
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(X(0), Y(0));
      x.lineTo(X(gx), Y(gy));
      x.stroke();
      const a = Math.atan2(gy, gx),
        r = Math.min((0.55 * sc) / kv, 60);
      x.beginPath();
      x.arc(X(0), Y(0), r, Math.PI, -a, gy < 0);
      x.lineWidth = 2;
      x.stroke();
      x.textAlign = 'center';
      const am = (Math.PI + (a < 0 ? a + 2 * Math.PI : a)) / 2;
      x.fillText(tr('pmS'), X(0) + (r + 14) * Math.cos(-am), Y(0) + (r + 14) * Math.sin(-am) + 4);
    }
  }
  // critical point
  x.strokeStyle = ink;
  x.lineWidth = 2.4;
  const cxp = X(crit),
    cyp = Y(0);
  x.beginPath();
  x.moveTo(cxp - 6, cyp - 6);
  x.lineTo(cxp + 6, cyp + 6);
  x.moveTo(cxp + 6, cyp - 6);
  x.lineTo(cxp - 6, cyp + 6);
  x.stroke();
  x.fillStyle = ink;
  x.font = '600 12px Geist,system-ui,sans-serif';
  x.textAlign = 'center';
  x.fillText(state.mv ? '−1/K' : '−1', cxp, cyp + (M.gm && $('sm').checked ? 22 : -10));
  // point at the current frequency
  const g = frequencyResponse(state.w);
  x.fillStyle = cB;
  x.beginPath();
  x.arc(X(k * g[0]), Y(k * g[1]), 5, 0, 7);
  x.fill();
  x.font = '11.5px Geist,system-ui,sans-serif';
  x.textAlign = 'left';
  x.fillText('ω = ' + formatValue(state.w), X(k * g[0]) + 7, Y(k * g[1]) - 7);
}

// ---------- Bode plot of K·G with the margins
/**
 * bodeScale: Horizontal scale of the last Bode plot.
 * magnitudeRange: Vertical range of the last magnitude plot.
 * gainLabelBox: Position of the gain label.
 */
let bodeScale = null,
  magnitudeRange = null,
  gainLabelBox = null;
/** Drag in progress: k is 'kb' (gain label), 'kn' (point −1/K) or null. */
const drag = { k: null };

/** Label «K = … ↕» on the 0 dB line of the magnitude plot: dragging it up increases K. */
function drawGainLabel(x, y0, t, b) {
  const c = cssColor('--ink'),
    txt = `K = ${+state.K.toPrecision(3)} ↕`;
  x.font = '600 12px Geist,system-ui,sans-serif';
  const w = x.measureText(txt).width + 12,
    h = 20,
    bx = bodeScale.W - bodeScale.R - w - 4;
  const by = Math.max(t + 1, Math.min(b - h - 1, y0 - h - 3));
  x.fillStyle = cssColor('--card');
  x.globalAlpha = 0.92;
  x.fillRect(bx, by, w, h);
  x.globalAlpha = 1;
  x.strokeStyle = drag.k === 'kb' ? cssColor('--acc') : c;
  x.lineWidth = 1;
  x.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
  x.fillStyle = c;
  x.textAlign = 'left';
  x.fillText(txt, bx + 6, by + 14.5);
  gainLabelBox = [bx, by, w, h, t, b];
}

/** Draw the Bode plot of K·G with the margins M. */
function drawBode(M) {
  const G = state.grid,
    P = G.pts,
    lw0 = Math.log10(G.w0),
    lw1 = Math.log10(G.w1),
    K = state.K,
    gmVisible = M.gm && M.gm.w > 0 && Number.isFinite(M.gm.w); // ω = 0 and ω = ∞ are out of the plot
  const line = cssColor('--line'),
    line2 = cssColor('--line2'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB');
  const off = 0,
    db = P.map(p => 20 * Math.log10(Math.max(K * p.m, 1e-300)) - off);
  let dmax = Math.max(...db, 5 - off),
    dmin = Math.min(...db, -5 - off);
  dmax = Math.min(dmax, dmin + 140);
  if (dmax - dmin < 20) {
    const c = (dmax + dmin) / 2;
    dmax = c + 10;
    dmin = c - 10;
  }
  let s = niceStep((dmax - dmin) / 4),
    D0 = Math.floor(dmin / s) * s,
    D1 = Math.ceil(dmax / s) * s;
  if (drag.k === 'kb' && drag.rng) [D0, D1, s] = drag.rng;
  magnitudeRange = { D0, D1, s };
  const ph = P.map(p => (p.ph * 180) / Math.PI);
  let p0 = Math.min(...ph, -180),
    p1 = Math.max(...ph, -90);
  const ps = [45, 90, 180, 360, 720, 1440].find(v => (p1 - p0) / v <= 5) || 2880;
  const F0 = Math.floor(p0 / ps) * ps,
    F1 = Math.ceil(p1 / ps) * ps;
  const L = 46,
    R = 10;
  const one = (cv, vals, lo, hi, stp, lab, ref, cur, mark) => {
    const [x, W, H] = prepareCanvas(cv),
      Tp = 6,
      B = cv.id === 'cf' ? 22 : 8;
    const X = w => L + ((Math.log10(w) - lw0) / (lw1 - lw0)) * (W - L - R),
      Y = v => Tp + ((hi - v) / (hi - lo)) * (H - Tp - B);
    bodeScale = { L, R, W, lw0, lw1 };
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
    for (const r of ref) {
      x.strokeStyle = ink;
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(L, Y(r));
      x.lineTo(W - R, Y(r));
      x.stroke();
    }
    x.strokeStyle = acc;
    x.lineWidth = 2.2;
    x.beginPath();
    P.forEach((p, i) => {
      const y = Y(vals[i]);
      i ? x.lineTo(X(p.w), y) : x.moveTo(X(p.w), y);
    });
    x.stroke();
    if (mark) mark(x, X, Y, Tp, H - B);
    x.strokeStyle = cB;
    x.lineWidth = 1;
    x.setLineDash([4, 3]);
    x.beginPath();
    x.moveTo(X(state.w), Tp);
    x.lineTo(X(state.w), H - B);
    x.stroke();
    x.setLineDash([]);
    x.fillStyle = cB;
    x.beginPath();
    x.arc(X(state.w), Y(cur), 4.5, 0, 7);
    x.fill();
    if (cv.id === 'cm') {
      const xw = X(state.w),
        rt = xw > W - R - 90;
      x.font = '11.5px Geist,system-ui,sans-serif';
      x.textAlign = rt ? 'right' : 'left';
      x.fillText('ω = ' + formatValue(state.w), xw + (rt ? -6 : 6), Tp + 13);
    }
    x.restore();
  };
  const g = frequencyResponse(state.w),
    sm = $('sm').checked;
  const vline = (x, X, w, t, b) => {
    x.strokeStyle = mute;
    x.setLineDash([2, 3]);
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(X(w), t);
    x.lineTo(X(w), b);
    x.stroke();
    x.setLineDash([]);
  };
  const arr = (x, X, Y, w, a, b, lab) => {
    x.strokeStyle = cB;
    x.fillStyle = cB;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(X(w), Y(a));
    x.lineTo(X(w), Y(b));
    x.stroke();
    const d = Y(b) > Y(a) ? 1 : -1;
    x.beginPath();
    x.moveTo(X(w), Y(b));
    x.lineTo(X(w) - 4, Y(b) - 7 * d);
    x.lineTo(X(w) + 4, Y(b) - 7 * d);
    x.closePath();
    x.fill();
    x.font = '12px Geist,system-ui,sans-serif';
    x.textAlign = 'left';
    x.fillText(lab, X(w) + 6, (Y(a) + Y(b)) / 2 + 4);
  };
  // reference phase: the multiple of 360° from −180° closest to the curve
  const pc = M.pm ? (phaseAt(M.pm.w) * 180) / Math.PI : null,
    ref180 = pc != null ? -180 + 360 * Math.round((pc + 180) / 360) : -180;
  one(
    $('cm'),
    db,
    D0,
    D1,
    s,
    '|K·G| (dB)',
    [-off],
    20 * Math.log10(K * Math.hypot(g[0], g[1])) - off,
    (x, X, Y, t, b) => {
      if (sm) {
        if (M.pm) vline(x, X, M.pm.w, t, b);
        if (gmVisible) {
          vline(x, X, M.gm.w, t, b);
          arr(x, X, Y, M.gm.w, 20 * Math.log10(M.gm.m) - off, -off, tr('gmS'));
        }
      }
      drawGainLabel(x, Y(-off), t, b);
    }
  );
  one(
    $('cf'),
    ph,
    F0,
    F1,
    ps,
    '∠G (°)',
    [ref180],
    (phaseAt(state.w) * 180) / Math.PI,
    sm
      ? (x, X, Y, t, b) => {
          if (gmVisible) vline(x, X, M.gm.w, t, b);
          if (M.pm) {
            vline(x, X, M.pm.w, t, b);
            arr(x, X, Y, M.pm.w, ref180, pc, tr('pmS'));
          }
        }
      : null
  );
}

// ---------- results
/** Nyquist criterion, verdict and table of margins. */
function updateResults(M) {
  const I = state.info,
    W = countEncirclements(state.K),
    C = closedLoopPoles(state.K);
  const Z = W.N + I.P;
  const on = W.minF < 2e-3;
  const sg = v => String(v).replace('-', '−');
  $('nz').innerHTML = on
    ? `N = ? &nbsp; P = ${I.P}`
    : `N = ${sg(W.N)} &nbsp; P = ${I.P} &nbsp; ⇒ &nbsp; Z = N + P = ${sg(Z)}`;
  const vd = $('vd');
  if (on) {
    vd.className = 'verd cr';
    vd.textContent = tr('vCr');
  } else if (Z === 0) {
    vd.className = 'verd st';
    vd.textContent = tr('vSt');
  } else {
    vd.className = 'verd un';
    vd.textContent = tr('vUn').replace('{z}', Z);
  }
  let n = `<p class="note">${tr('nN')}</p>`;
  // the Padé approximation is only good for frequencies up to about 6/L: with more gain than 1 there, it says nothing
  const isPadeValid = !state.L || state.grid.pts.every(p => p.w * state.L < 6 || state.K * p.m < 0.9);
  n += isPadeValid
    ? `<p class="note">${tr(state.L > 0 ? 'chkP' : 'chk').replace('{z}', C.Z)}${C.Z === Z || on ? ' ✓' : ' ✗'}</p>`
    : `<p class="note">${tr('chkN')}</p>`;
  $('nn').innerHTML = n;
  const gm = M.gm,
    pm = M.pm,
    ms = M.ms,
    touches = ms && ms.d < 1e-6 * (1 + state.K); // the curve passes through −1
  $('mt').innerHTML =
    `<tr><td>${tr('gm')}</td><td>${gm ? formatValue(1 / gm.m) + ' <small>(' + formatValue(-20 * Math.log10(gm.m)) + ' dB)</small>' : '∞'}</td></tr>` +
    `<tr><td>ω<sub>180</sub></td><td>${gm ? formatValue(gm.w) + ' rad/s' : '—'}</td></tr>` +
    `<tr><td>${tr('pm')}</td><td>${pm ? formatValue(pm.pm) + '°' : '—'}</td></tr>` +
    `<tr><td>ω<sub>c</sub></td><td>${pm ? formatValue(pm.w) + ' rad/s' : M.isOutside ? `&gt; ${formatValue(state.grid.w1)} rad/s` : '—'}</td></tr>` +
    `<tr><td>${tr('sm1')}</td><td>${touches ? '0' : ms ? formatValue(ms.d) : '—'} <small>(M<sub>s</sub> = ${touches ? '∞' : ms ? formatValue(1 / ms.d) : '—'})</small></td></tr>` +
    `<tr><td>ω<sub>s</sub></td><td>${!ms ? '—' : ms.end ? '∞' : formatValue(ms.w) + ' rad/s'}</td></tr>` +
    (gm && gm.m < 1 && I.P === 0 ? '' : '') +
    `<tr><td colspan="2"><small>${tr('kcr')} ${state.info.kcr.length ? state.info.kcr.slice(0, 10).map(v => formatValue(v)).join(', ') + (state.info.kcr.length > 10 ? ', …' : '') : '—'}</small></td></tr>`;
}

/** Recalculate the margins and redraw everything. */
function draw() {
  if (!state.G) return;
  extendGrid();
  const M = stabilityMargins(state.K);
  drawNyquist(M);
  drawBode(M);
  updateResults(M);
}

// ---------- controls
/** Change the marked frequency. */
function setFrequency(w, from) {
  w = Math.min(state.grid.w1, Math.max(state.grid.w0, w));
  state.w = w;
  draw();
}

/** Change the gain. from: control that made the change ('r' slider, 'n' number box), which is not rewritten. */
function setK(v, from) {
  state.K = v;
  if (from !== 'r') $('rK').value = Math.log10(v);
  if (from !== 'n') $('nK').value = +v.toPrecision(4);
  draw();
}

/** Read a new G(s) with dead time L and gain K. ej: key of the example, if it is one. */
function setG(txt, L, K, ej) {
  try {
    const g = parseTransferFunction(txt);
    state.G = g;
    state.L = L;
    const I = systemInfo();
    if (I.bad) {
      state.G = null;
      throw Error(tr('eAx'));
    }
    if (state.L > 0 && g.n.length === g.d.length) {
      state.G = null;
      throw Error(tr('eBip'));
    }
    state.info = I;
    $('nL').value = L;
    state.ej = ej || null;
    $('gin').value = txt;
    $('err').textContent = '';
    markPressed($('ej'), 'k', state.ej);
    buildGrid();
    state.ND = null;
    // critical gains: crossings of G with the negative real axis
    const P = state.grid.pts,
      kc = endCrossings().map(p => 1 / p.m);
    for (let i = 1; i < P.length; i++) {
      const k0 = Math.floor((P[i - 1].ph + Math.PI) / (2 * Math.PI)),
        k1 = Math.floor((P[i].ph + Math.PI) / (2 * Math.PI));
      if (k0 !== k1) {
        const tgt = -Math.PI + 2 * Math.PI * Math.max(k0, k1);
        const w = bisect(w => phaseAt(w) - tgt, P[i - 1].w, P[i].w);
        const q = frequencyResponse(w);
        kc.push(1 / Math.hypot(q[0], q[1]));
      }
    }
    I.kcr = kc.sort((a, b) => a - b);
    const lo = Math.min(0.01, kc.length ? Math.min(...kc) / 100 : 0.01),
      hi = Math.max(100, kc.length ? Math.max(...kc) * 100 : 100);
    $('rK').min = Math.log10(Math.min(lo, K / 3));
    $('rK').max = Math.log10(Math.max(hi, K * 3));
    state.w = 1;
    setK(K);
  } catch (e) {
    $('err').textContent = e.message;
  }
}
exampleButtons(EXAMPLES, e => setG(e[1], e[2], e[3], e[0]));
$('gin').addEventListener('change', () => setG($('gin').value, state.L, state.K));
$('nL').addEventListener('change', () => {
  const v = parseFloat($('nL').value);
  if (v === state.L) return;
  if (Number.isFinite(v) && v >= 0) setG($('gin').value, v, state.K);
  else $('nL').value = state.L;
});
$('rK').addEventListener('input', () => setK(+(10 ** +$('rK').value).toPrecision(3), 'r'));
$('nK').addEventListener('change', () => {
  const v = parseFloat($('nK').value);
  if (v > 0) setK(v, 'n');
  else $('nK').value = state.K;
});
$('mv').addEventListener('change', e => {
  state.mv = e.target.checked;
  state.ND = null;
  draw();
});
$('sm').addEventListener('change', draw);
$('ss').addEventListener('change', draw);
// interaction with the plots

/** Gain limited to the range of the slider. */
const limitGain = v => Math.min(10 ** +$('rK').max, Math.max(10 ** +$('rK').min, v));

/**
 * Pointer events of a plot. hitDrag(x, y): draggable element under the pointer ('w' for the current ω); pick(x, y):
 * choose ω; startDrag and moveDrag: drag the other elements. With the finger, dragging must start on something
 * draggable; a short tap elsewhere takes ω there; otherwise the page scrolls. With the mouse, click or drag anywhere.
 */
function connectPointer(cv, hitDrag, pick, startDrag, moveDrag) {
  let mode = null,
    tap = null;
  keepScrollUnless(cv, hitDrag);
  cv.addEventListener('pointerdown', e => {
    const [px, py] = canvasPoint(cv, e),
      h = hitDrag(px, py);
    if (e.pointerType === 'touch' && !h) {
      tap = { x: e.clientX, y: e.clientY, t: performance.now() };
      return;
    }
    cv.setPointerCapture(e.pointerId);
    e.preventDefault();
    if (h && h !== 'w') {
      mode = h;
      startDrag(h, px, py);
    } else {
      mode = 'w';
      pick(px, py);
    }
  });
  cv.addEventListener('pointermove', e => {
    const [px, py] = canvasPoint(cv, e);
    if (mode === 'w') pick(px, py);
    else if (mode) moveDrag(px, py);
    else {
      const h = hitDrag(px, py);
      cv.style.cursor = h === 'kb' ? 'ns-resize' : h === 'kn' ? 'ew-resize' : 'pointer';
    }
  });
  const end = e => {
    if (
      tap &&
      e.type === 'pointerup' &&
      Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 &&
      performance.now() - tap.t < 500
    )
      pick(...canvasPoint(cv, e));
    tap = null;
    if (mode && mode !== 'w') {
      mode = null;
      drag.k = null;
      drag.rng = null;
      draw();
    }
    mode = null;
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
}
for (const id of ['cm', 'cf']) {
  const cv = $(id);
  const pick = px => {
    if (!bodeScale) return;
    const u = (px - bodeScale.L) / (bodeScale.W - bodeScale.L - bodeScale.R);
    setFrequency(10 ** (bodeScale.lw0 + u * (bodeScale.lw1 - bodeScale.lw0)));
  };
  const hit = (px, py) => {
    if (!bodeScale) return null;
    const b = gainLabelBox;
    if (id === 'cm' && b && px >= b[0] - 5 && px <= b[0] + b[2] + 5 && py >= b[1] - 5 && py <= b[1] + b[3] + 5)
      return 'kb';
    const mx =
      bodeScale.L +
      ((Math.log10(state.w) - bodeScale.lw0) / (bodeScale.lw1 - bodeScale.lw0)) *
        (bodeScale.W - bodeScale.L - bodeScale.R);
    return Math.abs(px - mx) < 18 ? 'w' : null;
  };
  connectPointer(
    cv,
    hit,
    pick,
    (h, px, py) => {
      drag.k = 'kb';
      drag.py = py;
      drag.K0 = state.K;
      drag.rng = [magnitudeRange.D0, magnitudeRange.D1, magnitudeRange.s];
      const b = gainLabelBox;
      drag.ppd = (b[5] - b[4]) / (magnitudeRange.D1 - magnitudeRange.D0);
    },
    (px, py) => {
      const ddb = (drag.py - py) / drag.ppd;
      setK(+limitGain(drag.K0 * 10 ** (ddb / 20)).toPrecision(3));
    }
  );
}
{
  const cv = $('cn');
  const pick = (px, py) => {
    if (!nyquistScale) return;
    const k = state.K / drawingGain();
    let best = null,
      bd = 1e9;
    for (const p of state.grid.pts) {
      const d = Math.hypot(nyquistScale.X(k * p.re) - px, nyquistScale.Y(k * p.im) - py);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best && bd < 30) setFrequency(best.w);
  };
  const hit = (px, py) => {
    if (!nyquistScale) return null;
    if (state.mv && Math.hypot(px - nyquistScale.X(-1 / state.K), py - nyquistScale.Y(0)) < 14) return 'kn';
    const g = frequencyResponse(state.w),
      k = state.K / drawingGain();
    return Math.hypot(nyquistScale.X(k * g[0]) - px, nyquistScale.Y(k * g[1]) - py) < 20 ? 'w' : null;
  };
  connectPointer(
    cv,
    hit,
    pick,
    () => {
      drag.k = 'kn';
    },
    px => {
      const v = (px - nyquistScale.cx) / nyquistScale.sc;
      if (v < -1e-6) setK(+limitGain(-1 / v).toPrecision(3));
    }
  );
}
window.onLang = () => draw();
applyI18n();
setG(EXAMPLES[0][1], 0, EXAMPLES[0][3], 'a');
redrawOnResize([$('cn'), $('cm')], draw);

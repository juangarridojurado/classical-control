/* @include dom canvas pointer polynomial transfer-function */

/** Roots as elements {re, im}, where im > 0 is a conjugate pair. */
function toElements(rs) {
  const used = new Array(rs.length).fill(false),
    out = [];
  rs.forEach((r, i) => {
    if (used[i]) return;
    used[i] = true;
    const m = Math.hypot(r[0], r[1]);
    if (Math.abs(r[1]) < 1e-6 * Math.max(1, m)) {
      out.push({ re: Math.abs(r[0]) < 1e-9 ? 0 : r[0], im: 0 });
      return;
    }
    let j = -1,
      b = 1e9;
    rs.forEach((q, k) => {
      if (!used[k]) {
        const d = Math.hypot(q[0] - r[0], q[1] + r[1]);
        if (d < b) {
          b = d;
          j = k;
        }
      }
    });
    if (j >= 0) used[j] = true;
    out.push({ re: r[0], im: Math.abs(r[1]) });
  });
  return out;
}

// ---------- state
/**
 * Current state. k: leading gain; Z, P: zeros and poles {re, im}, where im > 0 is a conjugate pair; az, el: azimuth
 * and elevation of the view; view: selected view; half: cut the surface along the jω axis; phase: colour by phase;
 * logw: logarithmic jω axis; w0: marked frequency (not used); dom: region of the s-plane.
 */
const state = {
  k: 1,
  Z: [],
  P: [],
  az: (-58 * Math.PI) / 180,
  el: (28 * Math.PI) / 180,
  view: '3d',
  half: false,
  phase: false,
  logw: false,
  w0: null,
  dom: null
};

/** Examples: [G(s), text]. */
const EXAMPLES = [
  ['1/(s+1)', 'e1'],
  ['10/((s+1)(s+10))', 'e2'],
  ['1/(s^2+0.4s+1)', 'e3'],
  ['(s+2)/((s+1)(s^2+2s+5))', 'e4'],
  ['1/(s(s+2))', 'e5'],
  ['(s-1)/((s+2)(s+3))', 'e6'],
  ['(s+1)/((s+2)(s+3))', 'e7']
];
$('ej').innerHTML = EXAMPLES.map(
  ([g, t], i) => `<button type="button" class="btn" data-i="${i}" title="${g}" data-i18n="${t}"></button>`
).join('');

/** Number with 3 digits. */
const shortNumber = v => {
  const r = +v.toPrecision(3);
  return String(r);
};

/** G(s) as text, from its poles and zeros. */
function transferFunctionText() {
  const fac = it => {
    if (it.im > 0) {
      const b = -2 * it.re,
        c = it.re * it.re + it.im * it.im;
      return `(s^2${b ? (b > 0 ? '+' : '-') + shortNumber(Math.abs(b)) + 's' : ''}+${shortNumber(c)})`;
    }
    if (it.re === 0) return 's';
    return `(s${it.re < 0 ? '+' : '-'}${shortNumber(Math.abs(it.re))})`;
  };
  const num = state.Z.map(fac),
    den = state.P.map(fac);
  const k = state.k;
  let n = num.join('');
  if (!n) n = shortNumber(k);
  else if (Math.abs(k - 1) > 1e-12) n = (Math.abs(k + 1) < 1e-12 ? '-' : shortNumber(k)) + n;
  let d = den.join('');
  if (!d) return n;
  const dd = den.length === 1 && !(den[0] === 's') ? d : den.length === 1 ? 's' : `(${d})`;
  const nn = num.length > 1 || (num.length === 1 && Math.abs(k - 1) > 1e-12) ? `(${n})` : n;
  return `${nn}/${dd}`;
}

/** Read G(s) from its box. */
function setFromText() {
  try {
    const g = parseRational($('gin').value);
    if (g.n.length > g.d.length) throw Error(tr('eProp'));
    if (g.d.length - 1 > 6) throw Error(tr('eOrd'));
    state.Z = toElements(polyRoots(g.n));
    state.P = toElements(polyRoots(g.d));
    state.k = g.n[g.n.length - 1] / g.d[g.d.length - 1];
    if (!state.P.length) throw Error(tr('ePole'));
    $('err').textContent = '';
    setRegion();
    drawAll();
  } catch (e) {
    $('err').textContent = e.message;
  }
}

// ---------- evaluation of G
/** Magnitude (dB) and phase (rad) of G at s = x + jy. */
function evaluateG(x, y) {
  let lm = Math.log(Math.abs(state.k)),
    ph = state.k < 0 ? Math.PI : 0;
  const acc = (re, im, sg) => {
    const dx = x - re,
      dy = y - im;
    lm += sg * 0.5 * Math.log(dx * dx + dy * dy);
    ph += sg * Math.atan2(dy, dx);
  };
  for (const z of state.Z) {
    acc(z.re, z.im, 1);
    if (z.im > 0) acc(z.re, -z.im, 1);
  }
  for (const p of state.P) {
    acc(p.re, p.im, -1);
    if (p.im > 0) acc(p.re, -p.im, -1);
  }
  return [(lm * 20) / Math.LN10, ph];
}

/**
 * Region of the s-plane and range of the logarithmic axis, from one decade below the slowest pole or zero to one above
 * the fastest.
 */
function setRegion() {
  const all = state.Z.concat(state.P);
  let m = 0,
    mr = 0;
  for (const r of all) {
    m = Math.max(m, Math.hypot(r.re, r.im));
    mr = Math.max(mr, r.re);
  }
  const Rr = Math.max(1, m) * 1.3;
  state.dom = { s0: -Rr, s1: Math.max(0.5 * Rr, mr + 0.3 * Rr), W: Rr };
  // logarithmic jω axis: from one decade below the slowest pole or zero to one above the fastest
  const wn = all.map(r => Math.hypot(r.re, r.im)).filter(v => v > 1e-9);
  const a = wn.length ? Math.min(...wn) : 1,
    b = wn.length ? Math.max(...wn) : 1;
  state.dom.l0 = Math.log10(a) - 1;
  state.dom.l1 = Math.log10(b) + 1;
  if (state.dom.l1 - state.dom.l0 < 2) state.dom.l1 = state.dom.l0 + 2;
}

/** Angle in [−π, π). */
function wrapAngle(a) {
  a = (a + Math.PI) % (2 * Math.PI);
  if (a < 0) a += 2 * Math.PI;
  return a - Math.PI;
}

// ---------- colours
/** Colours of the viridis scale. */
const VIRIDIS = [
  [68, 1, 84],
  [59, 82, 139],
  [33, 145, 140],
  [94, 201, 98],
  [253, 231, 37]
];

/** Colour of the viridis scale for t in [0, 1]. */
function viridis(t) {
  t = Math.min(1, Math.max(0, t)) * (VIRIDIS.length - 1);
  const i = Math.min(VIRIDIS.length - 2, Math.floor(t)),
    f = t - i;
  return VIRIDIS[i].map((c, k) => c + (VIRIDIS[i + 1][k] - c) * f);
}

/** Colour conversion. */
function hslToRgb(h, s, l) {
  const a = s * Math.min(l, 1 - l),
    f = n => {
      const k = (n + h / 30) % 12;
      return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
    };
  return [f(0), f(8), f(4)];
}

/** Colour of a phase. */
const phaseColor = ph => hslToRgb(((ph * 180) / Math.PI + 360) % 360, 0.75, 0.55);

// ---------- 3D surface
const GRID = 70,
  HEIGHT = 0.85;
/** Calculated surface (see buildSurface). */
let surface = null;

/** Magnitude and phase on a grid, cut along s = jω and vertical range. */
function buildSurface() {
  const { s0, s1, W } = state.dom;
  const xs = [],
    ys = [];
  for (let i = 0; i <= GRID; i++) xs.push(s0 + ((s1 - s0) * i) / GRID);
  for (let j = 0; j <= GRID; j++)
    ys.push(state.logw ? 10 ** (state.dom.l0 + ((state.dom.l1 - state.dom.l0) * j) / GRID) : -W + (2 * W * j) / GRID);
  const db = [],
    ph = [];
  for (let i = 0; i <= GRID; i++) {
    db.push([]);
    ph.push([]);
    for (let j = 0; j <= GRID; j++) {
      const [a, b] = evaluateG(xs[i], ys[j]);
      db[i].push(a);
      ph[i].push(b);
    }
  }
  // cut along jω (fine sampling), which sets the vertical scale
  const cut = [];
  for (let j = 0; j <= 600; j++) {
    const w = state.logw ? 10 ** (state.dom.l0 + ((state.dom.l1 - state.dom.l0) * j) / 600) : -W + (2 * W * j) / 600;
    const [a, b] = evaluateG(0, w);
    cut.push([w, a, b]);
  }
  const fin = cut
    .map(c => c[1])
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const lo = fin[Math.floor(fin.length * 0.02)],
    hi = fin[Math.floor(fin.length * 0.98)];
  let hmax = Math.ceil((hi + 20) / 10) * 10,
    hmin = Math.floor((lo - 20) / 10) * 10;
  if (hmax - hmin < 40) hmin = hmax - 40;
  if (state.logw && hmax - hmin > 90) hmin = hmax - 90;
  surface = { xs, ys, db, ph, cut, hmin, hmax };
}

/**
 * unitX: Real part to box coordinates [−1, 1].
 * unitY: Imaginary part to box coordinates.
 * unitZ: Magnitude in dB to height.
 */
const unitX = x => (2 * (x - state.dom.s0)) / (state.dom.s1 - state.dom.s0) - 1,
  unitY = y =>
    state.logw ? (2 * (Math.log10(y) - state.dom.l0)) / (state.dom.l1 - state.dom.l0) - 1 : y / state.dom.W,
  unitZ = d =>
    (HEIGHT *
      (Math.min(surface.hmax, Math.max(surface.hmin, Number.isFinite(d) ? d : d > 0 ? surface.hmax : surface.hmin)) -
        surface.hmin)) /
    (surface.hmax - surface.hmin);

/** Rotate a point according to the view: [horizontal, vertical, depth]. */
function project(X, Y, Z) {
  const ca = Math.cos(state.az),
    sa = Math.sin(state.az),
    ce = Math.cos(state.el),
    se = Math.sin(state.el);
  const x1 = X * ca - Y * sa,
    y1 = X * sa + Y * ca;
  return [x1, Z * ce + y1 * se, y1 * ce - Z * se];
}

/** Draw the 3D view, painting the faces from back to front. */
function drawSurface() {
  const [x, Wd, Ht] = prepareCanvas($('c3'));
  if (!surface) return;
  const { xs, ys, db, ph } = surface,
    ink = cssColor('--ink'),
    mute = cssColor('--mute'),
    line = cssColor('--line'),
    acc = cssColor('--acc');
  // screen scale from the corners of the box
  let u0 = 1e9,
    u1 = -1e9,
    v0 = 1e9,
    v1 = -1e9;
  for (const X of [-1, 1])
    for (const Y of [-1, 1])
      for (const Z of [0, HEIGHT]) {
        const [u, v] = project(X, Y, Z);
        u0 = Math.min(u0, u);
        u1 = Math.max(u1, u);
        v0 = Math.min(v0, v);
        v1 = Math.max(v1, v);
      }
  const narrow = Wd < 560,
    padL = narrow ? 50 : 60,
    padR = narrow ? 26 : 70,
    padT = narrow ? 10 : 20,
    padB = narrow ? 58 : 40,
    sc = Math.min((Wd - padL - padR) / (u1 - u0), (Ht - padT - padB) / (v1 - v0));
  const ox = padL + (Wd - padL - padR - (u1 - u0) * sc) / 2 - u0 * sc,
    oy = padT + (Ht - padT - padB - (v1 - v0) * sc) / 2 + v1 * sc;
  const P = (X, Y, Z) => {
    const [u, v, d] = project(X, Y, Z);
    return [ox + u * sc, oy - v * sc, d];
  };
  x.lineJoin = 'round';
  // base plane, axes, poles and zeros
  const base = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ].map(([X, Y]) => P(X, Y, 0));
  x.fillStyle = cssColor('--bg');
  x.strokeStyle = line;
  x.lineWidth = 1;
  x.beginPath();
  base.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])));
  x.closePath();
  x.fill();
  x.stroke();
  const seg = (a, b, c, w, dash) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.setLineDash(dash || []);
    x.beginPath();
    x.moveTo(a[0], a[1]);
    x.lineTo(b[0], b[1]);
    x.stroke();
    x.setLineDash([]);
  };
  seg(P(unitX(0), -1, 0), P(unitX(0), 1, 0), mute, 1.2, [4, 3]);
  if (!state.logw) seg(P(-1, 0, 0), P(1, 0, 0), mute, 1.2, [4, 3]);
  x.font = '13px Geist,system-ui,sans-serif';
  x.fillStyle = ink;
  x.textAlign = 'center';
  for (const z of state.Z)
    for (const yy of state.logw ? (z.im > 0 ? [z.im] : []) : z.im > 0 ? [z.im, -z.im] : [0]) {
      const p = P(unitX(z.re), unitY(z.im > 0 ? yy : 0), 0);
      x.strokeStyle = ink;
      x.lineWidth = 1.6;
      x.beginPath();
      x.arc(p[0], p[1], 5, 0, 7);
      x.stroke();
    }
  for (const p0 of state.P)
    for (const yy of state.logw ? (p0.im > 0 ? [p0.im] : []) : p0.im > 0 ? [p0.im, -p0.im] : [0]) {
      const p = P(unitX(p0.re), unitY(yy), 0);
      x.strokeStyle = ink;
      x.lineWidth = 1.8;
      x.beginPath();
      x.moveTo(p[0] - 5, p[1] - 5);
      x.lineTo(p[0] + 5, p[1] + 5);
      x.moveTo(p[0] + 5, p[1] - 5);
      x.lineTo(p[0] - 5, p[1] + 5);
      x.stroke();
    }
  // elements to be sorted by depth
  const prims = [],
    L = [0.35, -0.45, 0.82],
    ln = Math.hypot(...L);
  const imax = state.half ? xs.findIndex(v => v >= 0) : GRID;
  for (let i = 0; i < Math.max(1, imax); i++)
    for (let j = 0; j < GRID; j++) {
      const X0 = unitX(xs[i]),
        X1 = unitX(xs[i + 1]),
        Y0 = unitY(ys[j]),
        Y1 = unitY(ys[j + 1]);
      const z00 = unitZ(db[i][j]),
        z10 = unitZ(db[i + 1][j]),
        z01 = unitZ(db[i][j + 1]),
        z11 = unitZ(db[i + 1][j + 1]);
      const pts = [P(X0, Y0, z00), P(X1, Y0, z10), P(X1, Y1, z11), P(X0, Y1, z01)];
      // normal vector and shading
      const ax = X1 - X0,
        by = Y1 - Y0,
        dzx = (z10 - z00 + (z11 - z01)) / 2,
        dzy = (z01 - z00 + (z11 - z10)) / 2;
      const n = [-dzx * by, -dzy * ax, ax * by],
        nn = Math.hypot(...n);
      const sh = 0.55 + 0.45 * Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / (nn * ln));
      let c;
      if (state.phase) {
        c = phaseColor(wrapAngle(meanAngle([ph[i][j], ph[i + 1][j], ph[i][j + 1], ph[i + 1][j + 1]])));
      } else c = viridis((z00 + z10 + z01 + z11) / 4 / HEIGHT);
      const cc = `rgb(${(c[0] * sh) | 0},${(c[1] * sh) | 0},${(c[2] * sh) | 0})`;
      prims.push([(pts[0][2] + pts[1][2] + pts[2][2] + pts[3][2]) / 4, 0, pts, cc]);
    }
  // cut along jω
  const cut = surface.cut,
    X0 = unitX(0);
  for (let k = 0; k < cut.length - 1; k++) {
    const a = P(X0, unitY(cut[k][0]), unitZ(cut[k][1]) + 0.004),
      b = P(X0, unitY(cut[k + 1][0]), unitZ(cut[k + 1][1]) + 0.004);
    prims.push([(a[2] + b[2]) / 2 - 0.01, 1, [a, b]]);
  }
  if (state.w0 !== null && state.w0 <= state.dom.W && !state.logw)
    for (const w of [state.w0, -state.w0]) {
      const [d] = evaluateG(0, w);
      const p = P(X0, unitY(w), unitZ(d) + 0.004);
      prims.push([p[2] - 0.02, 2, p]);
    }
  prims.sort((a, b) => b[0] - a[0]);
  for (const pr of prims) {
    if (pr[1] === 0) {
      const p = pr[2];
      x.fillStyle = pr[3];
      x.strokeStyle = pr[3];
      x.lineWidth = 0.6;
      x.beginPath();
      x.moveTo(p[0][0], p[0][1]);
      x.lineTo(p[1][0], p[1][1]);
      x.lineTo(p[2][0], p[2][1]);
      x.lineTo(p[3][0], p[3][1]);
      x.closePath();
      x.fill();
      x.stroke();
    } else if (pr[1] === 1) {
      x.strokeStyle = acc;
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(pr[2][0][0], pr[2][0][1]);
      x.lineTo(pr[2][1][0], pr[2][1][1]);
      x.stroke();
    } else {
      x.fillStyle = cssColor('--card');
      x.strokeStyle = acc;
      x.lineWidth = 2.5;
      x.beginPath();
      x.arc(pr[2][0], pr[2][1], 6, 0, 7);
      x.fill();
      x.stroke();
    }
  }
  x.font = '13px Geist,system-ui,sans-serif';
  x.fillStyle = ink;
  x.textAlign = 'center';
  {
    let q = P(1.12, state.logw ? -1 : 0, 0);
    x.fillText('σ', q[0], q[1] + 4);
    q = P(unitX(0), 1.12, 0);
    x.fillText(state.logw ? 'jω (log)' : 'jω', q[0], q[1] + 4);
  }
  if (state.logw) {
    x.font = '11.5px Geist,system-ui,sans-serif';
    x.fillStyle = mute;
    for (let d = Math.ceil(state.dom.l0 - 1e-9); d <= state.dom.l1 + 1e-9; d++) {
      const q = P(1.06, unitY(10 ** d), 0);
      x.fillText(+(10 ** d).toPrecision(1), q[0], q[1] + 4);
    }
  }
  // vertical axis in dB at the leftmost corner
  let best = null;
  for (const [X, Y] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ]) {
    const p = P(X, Y, 0);
    if (!best || p[0] < best[1][0]) best = [[X, Y], p];
  }
  if (state.el < 1.45) {
    const [X, Y] = best[0];
    seg(P(X, Y, 0), P(X, Y, HEIGHT), mute, 1);
    const st = surface.hmax - surface.hmin > 80 ? 20 : 10;
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.font = '12px Geist,system-ui,sans-serif';
    for (let v = Math.ceil(surface.hmin / st) * st; v <= surface.hmax; v += st) {
      const p = P(X, Y, unitZ(v));
      seg([p[0] - 4, p[1]], [p[0], p[1]], mute, 1);
      x.fillText(v, p[0] - 6, p[1] + 4);
    }
    const pt = P(X, Y, HEIGHT);
    x.textAlign = 'left';
    x.fillText('|G| (dB)', pt[0] - 30, pt[1] - 8);
  }
  // colour legend
  const labs = state.phase
    ? [
        [180, 0],
        [90, 0.25],
        [0, 0.5],
        [-90, 0.75],
        [-180, 1]
      ]
    : [
        [surface.hmax, 0],
        [surface.hmin, 1]
      ];
  x.font = '11.5px Geist,system-ui,sans-serif';
  if (narrow) {
    // on narrow screens, horizontal bar under the drawing
    const lw = Math.min(220, Wd * 0.6),
      lx = (Wd - lw) / 2,
      ly = Ht - 30;
    for (let k = 0; k < lw; k++) {
      const t = k / lw;
      const c = state.phase ? phaseColor(-Math.PI + 2 * Math.PI * t) : viridis(t);
      x.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
      x.fillRect(lx + k, ly, 1.2, 10);
    }
    x.strokeStyle = line;
    x.strokeRect(lx, ly, lw, 10);
    x.fillStyle = mute;
    x.textAlign = 'center';
    for (const [v, f] of labs) x.fillText(state.phase ? v + '°' : v + ' dB', lx + (1 - f) * lw, ly + 23);
    x.textAlign = 'right';
    x.fillText(state.phase ? tr('phaseL') : tr('heightL'), lx - 6, ly + 9);
  } else {
    const lx = Wd - padR + 18,
      ly = padT + 10,
      lh = Math.min(160, Ht * 0.35);
    for (let k = 0; k < lh; k++) {
      const t = 1 - k / lh;
      const c = state.phase ? phaseColor(-Math.PI + 2 * Math.PI * t) : viridis(t);
      x.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
      x.fillRect(lx, ly + k, 12, 1.2);
    }
    x.strokeStyle = line;
    x.strokeRect(lx, ly, 12, lh);
    x.fillStyle = mute;
    x.textAlign = 'left';
    for (const [v, f] of labs) x.fillText(state.phase ? v + '°' : v + ' dB', lx + 16, ly + f * lh + 4);
    x.fillText(state.phase ? tr('phaseL') : tr('heightL'), lx - 2, ly - 6);
  }
}

/** Mean of several angles. */
function meanAngle(a) {
  let c = 0,
    s = 0;
  for (const v of a) {
    c += Math.cos(v);
    s += Math.sin(v);
  }
  return Math.atan2(s, c);
}

// ---------- pole-zero map
/** Scale of the last pole-zero map. */
let mapScale = null;

/** Draw the pole-zero map. */
function drawMap() {
  const [x, W, H] = prepareCanvas($('cpz'));
  const { s0, s1, W: Wm } = state.dom;
  const L = 8,
    Rp = 8,
    T = 8,
    B = 8;
  const sx = (W - L - Rp) / (s1 - s0),
    sy = (H - T - B) / (2 * Wm),
    sc = Math.min(sx, sy);
  const cx = L + (W - L - Rp - (s1 - s0) * sc) / 2 - s0 * sc,
    cy = H / 2;
  const X = v => cx + v * sc,
    Y = v => cy - v * sc;
  mapScale = { X, Y, sc, cx, cy };
  const line = cssColor('--line'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc');
  x.fillStyle = cssColor('--bg');
  x.fillRect(X(s0), Y(Wm), (s1 - s0) * sc, 2 * Wm * sc);
  const st = niceStep((s1 - s0) / 6);
  x.strokeStyle = cssColor('--line2');
  x.lineWidth = 1;
  for (let v = Math.ceil(s0 / st) * st; v <= s1; v += st) {
    x.beginPath();
    x.moveTo(X(v), Y(Wm));
    x.lineTo(X(v), Y(-Wm));
    x.stroke();
  }
  for (let v = Math.ceil(-Wm / st) * st; v <= Wm; v += st) {
    x.beginPath();
    x.moveTo(X(s0), Y(v));
    x.lineTo(X(s1), Y(v));
    x.stroke();
  }
  x.strokeStyle = mute;
  x.beginPath();
  x.moveTo(X(s0), Y(0));
  x.lineTo(X(s1), Y(0));
  x.moveTo(X(0), Y(Wm));
  x.lineTo(X(0), Y(-Wm));
  x.stroke();
  x.strokeStyle = acc;
  x.lineWidth = 2.5;
  x.beginPath();
  x.moveTo(X(0), Y(Wm));
  x.lineTo(X(0), Y(-Wm));
  x.stroke();
  x.fillStyle = mute;
  x.font = '11.5px Geist,system-ui,sans-serif';
  x.textAlign = 'left';
  x.fillText('σ', X(s1) - 10, Y(0) - 5);
  x.fillText('jω', X(0) + 5, Y(Wm) + 12);
  x.textAlign = 'center';
  x.fillText(shortNumber(st), X(st), Y(0) + 13);
  if (state.w0 !== null && state.w0 <= Wm) {
    x.fillStyle = cssColor('--card');
    x.strokeStyle = acc;
    x.lineWidth = 2;
    for (const w of [state.w0, -state.w0]) {
      x.beginPath();
      x.arc(X(0), Y(w), 4.5, 0, 7);
      x.fill();
      x.stroke();
    }
  }
  x.strokeStyle = ink;
  for (const z of state.Z)
    for (const yy of z.im > 0 ? [z.im, -z.im] : [0]) {
      x.lineWidth = 1.8;
      x.beginPath();
      x.arc(X(z.re), Y(yy), 5, 0, 7);
      x.stroke();
    }
  for (const p of state.P)
    for (const yy of p.im > 0 ? [p.im, -p.im] : [0]) {
      x.lineWidth = 2;
      const a = X(p.re),
        b = Y(yy);
      x.beginPath();
      x.moveTo(a - 5, b - 5);
      x.lineTo(a + 5, b + 5);
      x.moveTo(a + 5, b - 5);
      x.lineTo(a - 5, b + 5);
      x.stroke();
    }
}

/** Recalculate the surface and redraw everything. */
function drawAll() {
  buildSurface();
  drawSurface();
  drawMap();
}

// ---------- interaction
/** Rotation in progress: initial pointer position and angles. */
let rotation = null;
// with the finger, the view only rotates if the touch starts on the surface (or its base); otherwise the page scrolls

/** True if there is something drawn under the pointer (the surface or its base). */
function isOnSurface(e) {
  const cv = $('c3'),
    r = cv.getBoundingClientRect(),
    dpr = devicePixelRatio || 1,
    px = Math.round((e.clientX - r.left) * dpr),
    py = Math.round((e.clientY - r.top) * dpr);
  try {
    const d = cv.getContext('2d').getImageData(Math.max(0, px - 3), Math.max(0, py - 3), 7, 7).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true;
  } catch (err) {
    return true;
  }
  return false;
}
keepScrollUnless($('c3'), (px, py, touch) => isOnSurface(touch));
$('c3').addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch' && !isOnSurface(e)) return;
  rotation = [e.clientX, e.clientY, state.az, state.el];
  $('c3').setPointerCapture(e.pointerId);
  $('c3').style.cursor = 'grabbing';
});
$('c3').addEventListener('pointermove', e => {
  if (!rotation) return;
  state.az = rotation[2] + (e.clientX - rotation[0]) * 0.008;
  state.el = Math.min(Math.PI / 2 - 0.001, Math.max(0.02, rotation[3] + (e.clientY - rotation[1]) * 0.006));
  setView(null);
  drawSurface();
});
$('c3').addEventListener('pointerup', () => {
  rotation = null;
  $('c3').style.cursor = 'grab';
});
$('c3').addEventListener('pointercancel', () => {
  rotation = null;
});

/** Mark the button of the selected view. */
function setView(v) {
  state.view = v;
  for (const b of $('views').children) b.setAttribute('aria-pressed', b.dataset.v === v);
}
$('views').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const v = b.dataset.v;
  if (v === '3d') {
    state.az = (-58 * Math.PI) / 180;
    state.el = (28 * Math.PI) / 180;
  } else if (v === 'top') {
    state.az = -Math.PI / 2;
    state.el = Math.PI / 2 - 0.001;
  } else {
    state.az = -Math.PI / 2;
    state.el = 0.02;
    state.half = true;
    $('half').checked = true;
    buildSurface();
  }
  setView(v);
  drawSurface();
});
$('half').addEventListener('change', e => {
  state.half = e.target.checked;
  drawSurface();
});
$('phase').addEventListener('change', e => {
  state.phase = e.target.checked;
  drawSurface();
});
$('logw').addEventListener('change', e => {
  state.logw = e.target.checked;
  $('lognote').classList.toggle('on', state.logw);
  buildSurface();
  drawSurface();
});
$('gin').addEventListener('change', setFromText);
$('gin').addEventListener('keydown', e => {
  if (e.key === 'Enter') setFromText();
});
$('ej').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  $('gin').value = EXAMPLES[+b.dataset.i][0];
  setFromText();
});
// drag on the pole-zero map

/** Pole or zero being dragged: [distance, type, index, lower half]. */
let dragged = null;

/** True if there is a pole or zero at the point. */
function isOnRoot(px, py) {
  if (!mapScale) return false;
  for (const arr of [state.P, state.Z])
    for (const it of arr)
      for (const yy of it.im > 0 ? [it.im, -it.im] : [0])
        if (Math.hypot(mapScale.X(it.re) - px, mapScale.Y(yy) - py) < 12) return true;
  return false;
}
keepScrollUnless($('cpz'), isOnRoot);
$('cpz').addEventListener('pointerdown', e => {
  if (!mapScale) return;
  const r = $('cpz').getBoundingClientRect(),
    px = e.clientX - r.left,
    py = e.clientY - r.top;
  let best = null;
  for (const [arr, t] of [
    [state.P, 'P'],
    [state.Z, 'Z']
  ])
    arr.forEach((it, i) => {
      for (const yy of it.im > 0 ? [it.im, -it.im] : [0]) {
        const d = Math.hypot(mapScale.X(it.re) - px, mapScale.Y(yy) - py);
        if (d < 12 && (!best || d < best[0])) best = [d, t, i, yy < 0];
      }
    });
  if (best) {
    dragged = best;
    $('cpz').setPointerCapture(e.pointerId);
    e.preventDefault();
  }
});
$('cpz').addEventListener('pointermove', e => {
  const r = $('cpz').getBoundingClientRect(),
    px = e.clientX - r.left,
    py = e.clientY - r.top;
  if (!dragged) {
    let near = false;
    for (const arr of [state.P, state.Z])
      for (const it of arr)
        for (const yy of it.im > 0 ? [it.im, -it.im] : [0])
          if (Math.hypot(mapScale.X(it.re) - px, mapScale.Y(yy) - py) < 12) near = true;
    $('cpz').style.cursor = near ? 'grab' : 'default';
    return;
  }
  const it = (dragged[1] === 'P' ? state.P : state.Z)[dragged[2]],
    { s0, s1, W } = state.dom;
  let re = (px - mapScale.cx) / mapScale.sc,
    im = (mapScale.cy - py) / mapScale.sc;
  re = Math.min(s1, Math.max(s0, re));
  if (Math.abs(re) < 0.02 * W) re = 0;
  if (it.im > 0) {
    im = Math.abs(im);
    it.im = Math.min(W, Math.max(0.03 * W, im));
  }
  it.re = re;
  $('gin').value = transferFunctionText();
  buildSurface();
  drawSurface();
  drawMap();
});
$('cpz').addEventListener('pointerup', () => {
  if (dragged) {
    dragged = null;
    setRegion();
    drawAll();
  }
});
// start
applyI18n();
window.onLang = () => {
  setFromText();
};
$('gin').value = EXAMPLES[2][0];
setFromText();
redrawOnResize([$('c3')], () => {
  if (state.dom) {
    drawSurface();
    drawMap();
  }
});

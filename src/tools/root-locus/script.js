/* @include dom examples format canvas pointer polynomial complex transfer-function plant jw-axis unstable specs */

/** Derivative of a polynomial. */
const derivative = p => p.slice(1).map((c, i) => c * (i + 1));

// ---------- state
/** Examples: [key, G(s), initial K]. */
const EXAMPLES = [
  ['a', '1/(s(s+2))', 1],
  ['b', '1/(s(s+1)(s+3))', 2],
  ['c', '(s+3)/(s(s+1))', 1],
  ['d', '1/(s(s+4)(s^2+4s+20))', 40],
  ['e', '(s+1)/(s(s-1))', 3],
  ['f', '(s^2+2s+2)/(s(s+3)(s+4))', 2]
];

/**
 * Current state. E: poles and zeros {t: 'p' or 'z', re, im, c}, where im > 0 is a conjugate pair and c marks those of
 * the controller; kg, kc, k0: leading gains of G, of C and of both; K: gain; inv: inverse locus; sel: selected
 * element; dom: visible area of the plane; br: branches; T: time window; TU: the same if unstable; YA: axis limits of the output; ej: example;
 * drag, cl, pan: drags in progress (element, closed-loop pole and plane); clr: closed-loop poles.
 */
const state = {
  E: [],
  kg: 1,
  kc: 1,
  k0: 1,
  K: 1,
  inv: false,
  sel: null,
  dom: null,
  br: null,
  T: null,
  TU: null,
  YA: null,
  ej: 'a',
  drag: null
};

/** All the poles (t = 'p') or zeros (t = 'z') as [re, im], conjugates included. */
const rootsOfType = t => {
  const r = [];
  for (const e of state.E)
    if (e.t === t) {
      r.push([e.re, e.im]);
      if (e.im > 1e-12) r.push([e.re, -e.im]);
    }
  return r;
};

/** Monic polynomial with the given roots. */
function polyFromRoots(rs) {
  let p = [1];
  for (const [re, im] of rs) {
    if (Math.abs(im) <= 1e-12) p = polyMul(p, [-re, 1]);
    else if (im > 0) p = polyMul(p, [re * re + im * im, -2 * re, 1]);
  }
  return p;
}

/**
 * denominator: Denominator of C(s)·G(s).
 * numerator: Numerator of C(s)·G(s).
 */
const denominator = () => polyFromRoots(rootsOfType('p')),
  numerator = () => polyScale(polyFromRoots(rootsOfType('z')), state.k0);

/** Gain with the sign of the locus (negative in the inverse one). */
const signedGain = () => (state.inv ? -state.K : state.K);
/** True if the angle of C·G without its gain must be 0° instead of 180°: only one of K and the leading gain is negative. */
const isZeroAngleLocus = () => state.inv !== state.k0 < 0;

/** Closed-loop characteristic polynomial with gain k. */
const characteristicPolynomial = k => polyAdd(denominator(), polyScale(numerator(), k));

/** Number as shown in the texts of this tool. */
const formatValue = v => formatNumber(v, 3, { zero: 1e-9 });

/** Complex number as text. */
const formatComplex = ([re, im]) =>
  Math.abs(im) < 1e-6 * (1 + Math.abs(re))
    ? formatValue(re)
    : `${formatValue(re)} ${im > 0 ? '+' : '−'} j${formatValue(Math.abs(im))}`;

/** G(s) or, if ctl, C(s) as text for its box. */
function transferFunctionText(ctl) {
  const k0 = ctl ? state.kc : state.kg;
  const f = t =>
    state.E.filter(e => e.t === t && !!e.c === !!ctl)
      .map(e => {
        if (e.im > 1e-12)
          return `(s^2${e.re < 0 ? '+' : '-'}${formatValue(Math.abs(2 * e.re)).replace('−', '')}s+${formatValue(e.re * e.re + e.im * e.im)})`
            .replace('+0s', '')
            .replace('s^2-0s', 's^2');
        if (Math.abs(e.re) < 1e-12) return 's';
        return `(s${e.re < 0 ? '+' : '-'}${formatValue(Math.abs(e.re)).replace('−', '')})`;
      })
      .join('');
  const n = f('z') || '1',
    d = f('p');
  const g =
    (Math.abs(k0 - 1) > 1e-12 ? formatValue(k0).replace('−', '-') + (n === '1' ? '' : '*') : '') +
    (n === '1' && Math.abs(k0 - 1) > 1e-12 ? '' : n);
  return d ? g + '/' + (/^\([^()]*\)$/.test(d) ? d : '(' + d + ')') : g || '1';
}

// ---------- construction of the locus
/** Mean modulus of the poles and zeros that are not at the origin. */
const typicalModulus = () => {
  const all = rootsOfType('p')
    .concat(rootsOfType('z'))
    .map(([re, im]) => Math.hypot(re, im))
    .filter(m => m > 1e-9);
  return all.length ? all.reduce((a, b) => a + b) / all.length : 1;
};

/** Typical gain of this system, used to choose the ranges. */
function referenceGain() {
  const n = rootsOfType('p').length,
    m = rootsOfType('z').length;
  return Math.max(1e-9, typicalModulus() ** (n - m) / Math.abs(state.k0));
}

/**
 * Branches of the locus. The grid of gains is refined where some root moves too much between two gains, which happens
 * near the breakaway points.
 */
function rootLocus() {
  const sg = state.inv ? -1 : 1,
    kr = referenceGain(),
    N = 700,
    br = [];
  let prev = polyRoots(denominator());
  if (!prev.length) return [];
  prev.forEach(r => br.push([r]));
  // adaptive refinement: if some root moves too much between two consecutive gains, the interval is divided
  let span = 1;
  for (const q of rootsOfType('p').concat(rootsOfType('z'))) span = Math.max(span, Math.hypot(q[0], q[1]));
  const tol = 0.004 * span;
  const rootsAt = k => {
    const c = characteristicPolynomial(k);
    if (Math.abs(c[c.length - 1]) < 1e-9 * Math.max(...c.map(Math.abs))) return null;
    const rs = polyRoots(c);
    return rs.length === prev.length ? rs : null;
  };
  const match = rs => {
    const used = new Array(rs.length).fill(false),
      nx = [];
    for (const p of prev) {
      let bj = -1,
        bd = Infinity;
      rs.forEach((r, j) => {
        if (used[j]) return;
        const d = Math.hypot(r[0] - p[0], r[1] - p[1]);
        if (d < bd) {
          bd = d;
          bj = j;
        }
      });
      used[bj] = true;
      nx.push(rs[bj]);
    }
    return nx;
  };
  const adv = (ka, kb, depth) => {
    const rs = rootsAt(kb);
    if (!rs) return;
    const nx = match(rs);
    let d = 0;
    nx.forEach((r, j) => {
      d = Math.max(
        d,
        Math.hypot(r[0] - prev[j][0], r[1] - prev[j][1]) / (tol + 0.03 * Math.hypot(prev[j][0], prev[j][1]))
      );
    });
    if (d > 1 && depth < 12) {
      const km = sg * Math.sqrt(Math.abs(ka * kb));
      adv(ka, km, depth + 1);
      adv(km, kb, depth + 1);
      return;
    }
    nx.forEach((r, j) => br[j].push(r));
    prev = nx;
  };
  // logarithmic grid of gains, plus the exact gains of the breakaway points
  const ks = [];
  for (let i = 0; i <= N; i++) ks.push(sg * kr * 10 ** (-5 + (10 * i) / N));
  for (const b of breakawayPoints()) if (b.K > kr * 1e-5 && b.K < kr * 1e5) ks.push(sg * b.K);
  ks.sort((a, b) => Math.abs(a) - Math.abs(b));
  let ka = null;
  for (const k of ks) {
    if (ka === null) {
      adv(k, k, 99);
    } else if (Math.abs(k - ka) > 1e-15 * Math.abs(k)) adv(ka, k, 0);
    ka = k;
  }
  return br;
}

/** Segments of the real axis that belong to the locus. */
function realAxisSegments() {
  const sg = isZeroAngleLocus() ? 0 : 1;
  const pts = [];
  for (const e of state.E) if (e.im <= 1e-12) pts.push(e.re);
  pts.sort((a, b) => a - b);
  const segs = [];
  const cnt = x => state.E.filter(e => e.im <= 1e-12 && e.re > x).length;
  const xs = [-Infinity, ...pts, Infinity];
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i],
      b = xs[i + 1];
    if (b - a < 1e-12) continue;
    const mid = Number.isFinite(a) && Number.isFinite(b) ? (a + b) / 2 : Number.isFinite(a) ? a + 1 : b - 1;
    if (cnt(mid) % 2 === sg) segs.push([a, b]);
  }
  return segs;
}

/** Asymptotes: centroid sa, angles ang in degrees and number q (null if there are none). */
function asymptotes() {
  const P = rootsOfType('p'),
    Z = rootsOfType('z'),
    q = P.length - Z.length;
  if (q <= 0) return null;
  const sa = (P.reduce((s, p) => s + p[0], 0) - Z.reduce((s, z) => s + z[0], 0)) / q;
  const ang = [];
  for (let k = 0; k < q; k++) ang.push(isZeroAngleLocus() ? (360 * k) / q : ((2 * k + 1) * 180) / q);
  return { sa, ang, q };
}

/** Breakaway and break-in points {s, im, K}. */
function breakawayPoints() {
  const D = denominator(),
    N = numerator(),
    q = polyAdd(polyMul(derivative(D), N), polyScale(polyMul(D, derivative(N)), -1));
  const out = [],
    smallest = 1e-12 * Math.min(1, referenceGain()) + 1e-15 * referenceGain(); // K is 0 at a multiple pole
  for (const [re, im0] of polyRoots(polyTrim(q))) {
    const im = Math.abs(im0) < 1e-6 * (1 + Math.abs(re)) ? 0 : im0;
    if (im < 0) continue;
    // at a zero K is infinite, or it is not defined if a pole cancels it
    if (rootsOfType('z').some(z => Math.hypot(z[0] - re, z[1] - im) < 1e-6 * (1 + Math.hypot(re, im)))) continue;
    const kc = complexDiv(polyEval(D, [re, im]), polyEval(N, [re, im])),
      k = -kc[0];
    if (!Number.isFinite(k) || Math.abs(kc[1]) > 1e-6 * (1 + Math.abs(kc[0]))) continue;
    if (state.inv ? k < -smallest : k > smallest) out.push({ s: re, im, K: Math.abs(k) });
  }
  return out;
}

/** Crossings with the jω axis {w, K}. */
function axisCrossings() {
  const D = denominator(),
    N = numerator(),
    out = [];
  const sg = state.inv ? -1 : 1;
  const f = w => {
    const d = polyEval(D, [0, w]),
      n = polyEval(N, [0, w]);
    return d[1] * n[0] - d[0] * n[1];
  };
  const kOf = w => -complexDiv(polyEval(D, [0, w]), polyEval(N, [0, w]))[0];
  const n0 = polyEval(N, [0, 0]);
  if (Math.abs(n0[0]) > 1e-12) {
    const k = -polyEval(D, [0, 0])[0] / n0[0];
    if (sg * k > 1e-12) out.push({ w: 0, K: Math.abs(k) });
  }
  // without other crossings if the poles move along the axis
  if (axisPolynomial(N, D).every(v => !v)) return out;
  const sc = typicalModulus(),
    W = [];
  for (let i = 0; i <= 4000; i++) W.push(sc * 10 ** (-4 + (8 * i) / 4000));
  for (let i = 1; i < W.length; i++) {
    let a = W[i - 1],
      b = W[i],
      fa = f(a),
      fb = f(b);
    if (fa * fb > 0 || !Number.isFinite(fa * fb)) continue;
    for (let j = 0; j < 60; j++) {
      const m = (a + b) / 2,
        fm = f(m);
      if (fa * fm <= 0) {
        b = m;
        fb = fm;
      } else {
        a = m;
        fa = fm;
      }
    }
    const w = (a + b) / 2,
      k = kOf(w);
    if (sg * k > 1e-12 && Number.isFinite(k) && !out.some(c => Math.abs(c.w - w) < 1e-6 * (1 + w)))
      out.push({ w, K: Math.abs(k) });
  }
  return out;
}

/**
 * Departure and arrival angles, in degrees, of the complex poles and zeros: one row {t, s, th} for each angle. From a
 * pole of multiplicity m there are m branches, 360°/m apart.
 */
function departureAngles() {
  const sgA = isZeroAngleLocus() ? 0 : 180,
    out = [];
  const P = rootsOfType('p'),
    Z = rootsOfType('z'),
    ang = (a, b) => (Math.atan2(a[1] - b[1], a[0] - b[0]) * 180) / Math.PI,
    isSame = (a, b) => Math.abs(a[0] - b[0]) < 1e-12 && Math.abs(a[1] - b[1]) < 1e-12;
  for (const e of state.E) {
    if (e.im <= 1e-12) continue;
    const s = [e.re, e.im];
    if (out.some(a => a.t === e.t && isSame(a.s, s))) continue; // another one of the same multiple root
    const [own, others] = e.t === 'p' ? [P, Z] : [Z, P],
      m = own.filter(r => isSame(r, s)).length;
    let sum = sgA;
    for (const r of others) sum += ang(s, r);
    for (const r of own) if (!isSame(r, s)) sum -= ang(s, r);
    for (let k = 0; k < m; k++) {
      const th = ((((sum + 360 * k) / m + 180) % 360) + 360) % 360 - 180;
      out.push({ t: e.t, s, th: th < -180 + 1e-9 ? 180 : th });
    }
  }
  return out;
}

// ---------- drawing
/** Area of the plane that shows all the interesting points. */
function initialArea() {
  let x0 = 0,
    x1 = 0,
    y = 0;
  for (const [re, im] of rootsOfType('p').concat(rootsOfType('z'))) {
    x0 = Math.min(x0, re);
    x1 = Math.max(x1, re);
    y = Math.max(y, Math.abs(im));
  }
  const A = asymptotes();
  if (A) {
    x0 = Math.min(x0, A.sa);
    x1 = Math.max(x1, A.sa);
  }
  for (const c of axisCrossings()) y = Math.max(y, c.w);
  for (const b of breakawayPoints()) {
    x0 = Math.min(x0, b.s);
    x1 = Math.max(x1, b.s);
    y = Math.max(y, b.im);
  }
  const sp = Math.max(x1 - x0, 2 * y, 1.5);
  return { x0: x0 - 0.3 * sp, x1: Math.max(x1, 0) + 0.3 * sp, y: Math.max(y, 0.35 * sp) + 0.25 * sp, yc: 0 };
}

/** Scale of the last drawing of the plane. */
let planeScale = null;

/**
 * Enlarge the visible area to include the active specifications and the given points when they are close to the edge.
 * It only grows.
 */
function growPlane(pts) {
  const SP = readSpecs(),
    D = state.dom;
  let { x0, x1, y } = D;
  const yc = D.yc || 0;
  if (SP.wd != null) y = Math.max(y, Math.abs(yc) + SP.wd * 1.2);
  if (SP.wn != null) {
    x0 = Math.min(x0, -SP.wn * 1.15);
    y = Math.max(y, Math.abs(yc) + SP.wn * 1.15);
  }
  if (SP.sg != null) x0 = Math.min(x0, -SP.sg * 1.2);
  if (pts && planeScale) {
    const vx0 = -planeScale.cx / planeScale.sc,
      vx1 = (planeScale.W - planeScale.cx) / planeScale.sc,
      vyT = planeScale.cy / planeScale.sc,
      vyB = (planeScale.cy - planeScale.H) / planeScale.sc,
      wx = vx1 - vx0,
      wy = vyT - vyB;
    for (const [re, im] of pts) {
      if (!Number.isFinite(re) || !Number.isFinite(im)) continue;
      if (re < vx0 + 0.06 * wx) x0 = Math.min(x0, re - 0.2 * wx);
      if (re > vx1 - 0.06 * wx) x1 = Math.max(x1, re + 0.2 * wx);
      if (im > vyT - 0.06 * wy || im < vyB + 0.06 * wy) y = Math.max(y, Math.abs(im - yc) + 0.2 * wy);
    }
  }
  state.dom = { x0, x1, y, yc };
}

/** Draw the s-plane with the locus. clr: closed-loop poles for the current K. */
function drawPlane(clr) {
  const [x, W, H] = prepareCanvas($('cs'));
  const D = state.dom,
    p = 10,
    sc = Math.min((W - 2 * p) / (D.x1 - D.x0), (H - 2 * p) / (2 * D.y)),
    cx = W / 2 - ((D.x0 + D.x1) / 2) * sc,
    cy = H / 2 + (D.yc || 0) * sc,
    X = v => cx + v * sc,
    Y = v => cy - v * sc;
  planeScale = { cx, cy, sc, X, Y, W, H };
  const line2 = cssColor('--line2'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB'),
    cA = cssColor('--cA'),
    cR = cssColor('--cR'),
    cC = cssColor('--cC');
  x.fillStyle = cssColor('--bg');
  x.fillRect(0, 0, W, H);
  const xr0 = -cx / sc,
    xr1 = (W - cx) / sc,
    yr0 = (cy - H) / sc,
    yr1 = cy / sc,
    yr = Math.max(Math.abs(yr0), Math.abs(yr1)),
    st = niceStep((xr1 - xr0) / 8);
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
  const ly = Math.min(Math.max(Y(0) + 13, 14), H - 4);
  for (let v = Math.ceil(xr0 / st) * st; v <= xr1; v += st)
    if (Math.abs(v) > st / 2) x.fillText(String(+v.toPrecision(6)).replace('-', '−'), X(v), ly);
  x.textAlign = 'left';
  for (let v = Math.ceil(yr0 / st) * st; v <= yr1; v += st)
    if (Math.abs(v) > st / 2 && Y(v) > 20)
      x.fillText((v < 0 ? '−j' : 'j') + +Math.abs(v).toPrecision(6), X(0) + 4, Y(v) + 4);
  x.textAlign = 'right';
  x.fillText('σ', W - 4, Y(0) - 5);
  x.textAlign = 'left';
  x.fillText('jω', X(0) + 5, 12);
  // specifications
  const SP = readSpecs();
  if (SP.any && x.canvas.width > 0 && x.canvas.height > 0) {
    const oc = document.createElement('canvas');
    oc.width = x.canvas.width;
    oc.height = x.canvas.height;
    const o = oc.getContext('2d');
    const dpr = devicePixelRatio || 1;
    o.setTransform(dpr, 0, 0, dpr, 0, 0);
    o.fillStyle = acc;
    if (SP.xi != null) {
      const th = Math.acos(SP.xi),
        big = (4 * Math.max(W, H)) / sc;
      o.beginPath();
      o.moveTo(X(0), Y(0));
      for (let k = 0; k <= 60; k++) {
        const a = -(Math.PI - th) + (k * 2 * (Math.PI - th)) / 60;
        o.lineTo(X(big * Math.cos(a)), Y(big * Math.sin(a)));
      }
      o.closePath();
      o.fill();
    }
    if (SP.wn != null) {
      const w = SP.wn;
      o.beginPath();
      o.arc(X(0), Y(0), w * sc, Math.PI / 2, (3 * Math.PI) / 2);
      o.closePath();
      o.fill();
    }
    if (SP.wd != null) o.fillRect(0, Y(SP.wd), W, 2 * SP.wd * sc);
    if (SP.sg != null) o.fillRect(X(-SP.sg), 0, W - X(-SP.sg), H);
    o.fillRect(X(0), 0, W - X(0), H);
    x.save();
    x.globalAlpha = 0.08;
    x.drawImage(oc, 0, 0, oc.width, oc.height, 0, 0, W, H);
    x.restore();
    x.strokeStyle = cR;
    x.fillStyle = mute;
    x.lineWidth = 1.2;
    x.setLineDash([6, 4]);
    x.font = '11.5px Geist,system-ui,sans-serif';
    if (SP.xi != null) {
      const th = Math.acos(SP.xi),
        R = (2 * Math.max(W, H)) / sc;
      for (const g of [1, -1]) {
        x.beginPath();
        x.moveTo(X(0), Y(0));
        x.lineTo(X(-R * Math.cos(th)), Y(g * R * Math.sin(th)));
        x.stroke();
      }
      const rl = 0.8 * Math.min(-xr0, yr);
      x.textAlign = 'right';
      x.fillText(
        'ξ = ' + formatValue(SP.xi) + (SP.mp != null ? ' (Mₚ = ' + formatValue(SP.mp) + ' %)' : ''),
        X(-rl * Math.cos(th)) - 4,
        Y(rl * Math.sin(th)) - 4
      );
    }
    if (SP.wn != null) {
      const w = SP.wn,
        l = 'ωₙ = ' + formatValue(SP.wn) + (SP.tr ? ' (tᵣ = ' + formatValue(SP.tr) + ' s)' : '');
      x.beginPath();
      x.arc(X(0), Y(0), w * sc, Math.PI / 2, (3 * Math.PI) / 2);
      x.stroke();
      x.textAlign = 'right';
      x.fillText(l, X(-w * 0.71) - 3, Y(w * 0.71) - 3);
    }
    if (SP.wd != null) {
      for (const g of [1, -1]) {
        x.beginPath();
        x.moveTo(0, Y(g * SP.wd));
        x.lineTo(X(0), Y(g * SP.wd));
        x.stroke();
      }
      x.textAlign = 'left';
      x.fillText('ωd = ' + formatValue(SP.wd) + (SP.tp ? ' (tₚ = ' + formatValue(SP.tp) + ' s)' : ''), 6, Y(SP.wd) - 4);
    }
    if (SP.sg != null) {
      x.beginPath();
      x.moveTo(X(-SP.sg), 0);
      x.lineTo(X(-SP.sg), H);
      x.stroke();
      x.textAlign = 'left';
      x.fillText(
        'σ = ' + formatValue(SP.sg) + (SP.ts ? ' (tₛ = ' + formatValue(SP.ts) + ' s)' : ''),
        X(-SP.sg) + 4,
        14
      );
    }
    x.setLineDash([]);
  }
  // segments of the real axis
  if ($('vRe').checked) {
    x.strokeStyle = acc;
    x.globalAlpha = 0.35;
    x.lineWidth = 7;
    for (const [a, b] of realAxisSegments()) {
      x.beginPath();
      x.moveTo(Math.max(-5, X(a)), Y(0));
      x.lineTo(Math.min(W + 5, X(b)), Y(0));
      x.stroke();
    }
    x.globalAlpha = 1;
  }
  // asymptotes
  const A = asymptotes();
  if ($('vAs').checked && A) {
    x.strokeStyle = mute;
    x.lineWidth = 1.2;
    x.setLineDash([3, 4]);
    const R = (3 * Math.max(W, H)) / sc;
    for (const a of A.ang) {
      const r = (a * Math.PI) / 180;
      x.beginPath();
      x.moveTo(X(A.sa), Y(0));
      x.lineTo(X(A.sa + R * Math.cos(r)), Y(R * Math.sin(r)));
      x.stroke();
    }
    x.setLineDash([]);
    x.fillStyle = mute;
    x.beginPath();
    x.moveTo(X(A.sa), Y(0) - 6);
    x.lineTo(X(A.sa) + 6, Y(0));
    x.lineTo(X(A.sa), Y(0) + 6);
    x.lineTo(X(A.sa) - 6, Y(0));
    x.closePath();
    x.fill();
    x.font = '11.5px Geist,system-ui,sans-serif';
    x.textAlign = 'center';
    x.fillText('σₐ', X(A.sa), Y(0) - 10);
  }
  // branches
  if ($('vLo').checked && state.br) {
    x.strokeStyle = acc;
    x.lineWidth = 2.2;
    for (const b of state.br) {
      x.beginPath();
      let on = false;
      for (const [re, im] of b) {
        const a = X(re),
          c = Y(im);
        if (Math.abs(a) > 1e5 || Math.abs(c) > 1e5) {
          on = false;
          continue;
        }
        on ? x.lineTo(a, c) : x.moveTo(a, c);
        on = true;
      }
      x.stroke();
    }
  }
  // breakaway points and crossings
  x.font = '11.5px Geist,system-ui,sans-serif';
  if ($('vBr').checked)
    for (const b of breakawayPoints())
      for (const g of b.im > 0 ? [1, -1] : [1]) {
        x.fillStyle = ink;
        x.strokeStyle = cssColor('--card');
        x.lineWidth = 1.5;
        x.beginPath();
        x.arc(X(b.s), Y(g * b.im), 4.5, 0, 7);
        x.fill();
        x.stroke();
        if (!b.im) {
          x.textAlign = 'center';
          x.fillText(formatValue(b.s), X(b.s), Y(0) + 26);
        }
      }
  if ($('vJw').checked)
    for (const c of axisCrossings())
      for (const g of c.w > 0 ? [1, -1] : [1]) {
        x.fillStyle = cR;
        x.strokeStyle = cssColor('--card');
        x.beginPath();
        x.rect(X(0) - 4.5, Y(g * c.w) - 4.5, 9, 9);
        x.fill();
        x.stroke();
        if (g > 0) {
          x.fillStyle = ink;
          x.textAlign = 'left';
          x.fillText(`K = ${formatValue(c.K)}`, X(0) + 8, Y(c.w) - 6);
        }
      }
  if ($('vAn').checked)
    for (const a of departureAngles()) {
      const r = (a.th * Math.PI) / 180,
        px = X(a.s[0]),
        py = Y(a.s[1]);
      const L = 34;
      x.strokeStyle = ink;
      x.fillStyle = ink;
      x.lineWidth = 1.4;
      const dir = a.t === 'p' ? 1 : -1;
      const ex = px + dir * L * Math.cos(r),
        ey = py - dir * L * Math.sin(r);
      x.beginPath();
      x.moveTo(px, py);
      x.lineTo(ex, ey);
      x.stroke();
      const tx = a.t === 'p' ? ex : px,
        ty = a.t === 'p' ? ey : py,
        ang = Math.atan2(-Math.sin(r), Math.cos(r));
      x.save();
      x.translate(tx, ty);
      x.rotate(ang);
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(-8, -4);
      x.lineTo(-8, 4);
      x.closePath();
      x.fill();
      x.restore();
      x.textAlign = 'left';
      x.fillText(`${formatValue(a.th)}°`, ex + 4, ey - 4);
    }
  // open-loop poles and zeros
  for (const e of state.E)
    for (const g of e.im > 1e-12 ? [1, -1] : [1]) {
      const a = X(e.re),
        b = Y(g * e.im),
        sel = state.sel === e;
      const cc = e.c ? cC : ink;
      if (e.t === 'z') {
        x.strokeStyle = sel ? cB : cc;
        x.lineWidth = sel ? 3.2 : 2.4;
        x.beginPath();
        x.arc(a, b, 6.5, 0, 7);
        x.stroke();
      } else {
        x.strokeStyle = sel ? cB : cc;
        x.lineWidth = sel ? 3.4 : 2.6;
        x.beginPath();
        x.moveTo(a - 6.5, b - 6.5);
        x.lineTo(a + 6.5, b + 6.5);
        x.moveTo(a + 6.5, b - 6.5);
        x.lineTo(a - 6.5, b + 6.5);
        x.stroke();
      }
    }
  // closed-loop poles for the current K
  for (const [re, im] of clr) {
    x.fillStyle = cB;
    x.strokeStyle = cssColor('--card');
    x.lineWidth = 1.5;
    x.beginPath();
    x.arc(X(re), Y(im), 5.5, 0, 7);
    x.fill();
    x.stroke();
  }
}

/** Table with the results of the construction rules. */
function updateRulesTable() {
  const A = asymptotes(),
    P = rootsOfType('p'),
    Z = rootsOfType('z');
  let h = `<tr><td>${tr('nBr')}</td><td>${P.length}</td></tr>`;
  if (A)
    h += `<tr><td>${tr('nAs')}</td><td>${A.q}: ${A.ang.map(a => formatValue(a) + '°').join(', ')}</td></tr><tr><td>${tr('cen')}</td><td>σ<sub>a</sub> = ${formatValue(A.sa)}</td></tr>`;
  else h += `<tr><td>${tr('nAs')}</td><td>0</td></tr>`;
  const br = breakawayPoints();
  h += `<tr><td>${tr('brk')}</td><td>${br.length ? br.map(b => `${b.im ? formatValue(b.s) + ' ± j' + formatValue(b.im) : formatValue(b.s)} <small>(K = ${formatValue(b.K)})</small>`).join('<br>') : '—'}</td></tr>`;
  const jw = axisCrossings();
  h += `<tr><td>${tr('jwc')}</td><td>${jw.length ? jw.map(c => `${c.w > 0 ? '±j' + formatValue(c.w) : '0'} <small>(K = ${formatValue(c.K)})</small>`).join('<br>') : '—'}</td></tr>`;
  const an = departureAngles();
  if (an.length)
    h += `<tr><td>${tr('angs')}</td><td>${an.map(a => `${a.t === 'p' ? tr('dep') : tr('arr')} ${formatComplex(a.s)}: ${formatValue(a.th)}°`).join('<br>')}</td></tr>`;
  $('ct').innerHTML = h;
}

/** Closed-loop step response in [0, T] with gain k. */
function stepResponse(T, k) {
  const n = polyScale(numerator(), k),
    d = characteristicPolynomial(k);
  const fast = Math.max(1e-3, ...polyRoots(d).map(([re, im]) => Math.hypot(re, im)));
  const pl = makePlant(n, d),
    M = 1500,
    dt = T / M,
    sub = Math.max(1, Math.ceil((dt * fast) / 0.3)),
    h = dt / sub;
  const out = [[0, pl.out(pl.x, 1)]];
  for (let i = 1; i <= M; i++) {
    if (sub > 50) pl.jump(1, 1, dt);
    else for (let j = 0; j < sub; j++) pl.step(1, h);
    const y = pl.out(pl.x, 1);
    out.push([i * dt, y]);
    if (!Number.isFinite(y) || Math.abs(y) > 1e8) break;
  }
  return out;
}

/** Draw the step response and show its measures. st: the closed loop is stable. */
function drawStep(clr, st) {
  const [x, W, H] = prepareCanvas($('cy'));
  const k = signedGain();
  const n0 = polyEval(numerator(), [0, 0])[0],
    d0 = polyEval(denominator(), [0, 0])[0],
    yf = (k * n0) / (d0 + k * n0);
  let slow = Infinity;
  for (const [re] of clr) slow = Math.min(slow, Math.abs(re));
  if (st) {
    const T0 = Math.min(1e4, roundUp(8 / Math.max(slow, 1e-4)));
    if (!state.T || T0 > state.T || T0 < state.T / 5) state.T = T0;
  }
  if (!state.T) state.T = 10;
  let T = state.T,
    d;
  if (st) d = stepResponse(T, k);
  else {
    // longest window: the dominant exponential multiplied by e^4, with 12 oscillations at most
    const [re, im] = clr.reduce((a, b) => (b[0] > a[0] ? b : a));
    const longest = Math.min(4 / Math.max(re, 1e-9), im ? (24 * Math.PI) / Math.abs(im) : Infinity);
    ({ T, d } = unstableResponse(q => stepResponse(q, k), roundUp(Math.min(longest, 1e4)), state.TU));
    state.TU = T;
  }
  let lo = Math.min(0, yf),
    hi = Math.max(1, yf);
  for (const [, y] of d)
    if (Number.isFinite(y)) {
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  let Ax = state.YA;
  if (st) {
    if (!Ax || lo < Ax[0] || hi > Ax[1] || hi - lo < 0.4 * (Ax[1] - Ax[0])) {
      const sp = hi - lo;
      Ax = state.YA = [lo - 0.04 * sp, hi + 0.1 * sp];
    }
  } else Ax = unstableAxis(d);
  const [a, b] = Ax,
    L = 40,
    R = 8,
    Tp = 6,
    B = 22,
    X = t => L + (t / T) * (W - L - R),
    Y = v => Tp + ((b - v) / (b - a)) * (H - Tp - B);
  const line = cssColor('--line'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB');
  x.font = '11px Geist,system-ui,sans-serif';
  const s = niceStep(T / 6);
  for (let t = 0; t <= T + 1e-9; t += s) {
    x.strokeStyle = line;
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(X(t), Tp);
    x.lineTo(X(t), H - B);
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'center';
    x.fillText(String(+t.toPrecision(6)), X(t), H - B + 13);
  }
  const sy = niceStep((b - a) / 4);
  for (let v = Math.ceil(a / sy) * sy; v <= b + 1e-9; v += sy) {
    x.strokeStyle = line;
    x.beginPath();
    x.moveTo(L, Y(v));
    x.lineTo(W - R, Y(v));
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(String(+v.toPrecision(6)).replace('-', '−'), L - 4, Y(v) + 4);
  }
  x.textAlign = 'right';
  x.fillText('t (s)', W - R, H - 1);
  x.save();
  x.beginPath();
  x.rect(L, Tp, W - L - R, H - Tp - B);
  x.clip();
  x.setLineDash([4, 4]);
  x.strokeStyle = mute;
  x.beginPath();
  x.moveTo(L, Y(1));
  x.lineTo(W - R, Y(1));
  x.stroke();
  x.setLineDash([]);
  x.strokeStyle = acc;
  x.lineWidth = 2.2;
  x.beginPath();
  for (let i = 0; i < d.length; i++) {
    const yy = Y(d[i][1]);
    i ? x.lineTo(X(d[i][0]), yy) : x.moveTo(X(d[i][0]), yy);
    if (!(yy > -2 * H && yy < 3 * H)) break;
  }
  x.stroke();
  x.restore();
  let mt = '';
  if (st) {
    let mx = -Infinity;
    for (const [, y] of d) mx = Math.max(mx, y);
    const Mp = yf > 0 && mx > yf * 1.0005 ? (mx / yf - 1) * 100 : 0;
    let j = -1;
    for (let i = d.length - 1; i >= 0; i--)
      if (Math.abs(d[i][1] - yf) > 0.02 * Math.abs(yf)) {
        j = i;
        break;
      }
    const ts = j < d.length - 1 ? (j < 0 ? 0 : d[j + 1][0]) : null;
    mt = `M<sub>p</sub> = ${formatValue(Mp)} % &nbsp; t<sub>s</sub> = ${ts != null ? formatValue(ts) + ' s' : '—'} &nbsp; e<sub>ss</sub> = ${formatValue(1 - yf)}`;
  }
  $('mt').innerHTML = mt;
}

/** Redraw. full: recalculate the locus too. */
function draw(full) {
  if (!state.E.length) return;
  if (full) {
    state.br = rootLocus();
    updateRulesTable();
  }
  const k = signedGain(),
    c = characteristicPolynomial(k);
  const clr = Math.abs(c[c.length - 1]) > 1e-12 ? polyRoots(c) : [];
  const st = clr.length && clr.every(([re, im]) => re < -1e-9 * (1 + Math.hypot(re, im)));
  $('cl').innerHTML = `${tr('clp')}<br>${clr
    .filter(r => r[1] >= -1e-9 * (1 + Math.abs(r[0])))
    .map(formatComplex)
    .join(' &nbsp;·&nbsp; ')}`;
  $('wr').textContent = st ? '' : tr('unst');
  state.clr = clr;
  drawPlane(clr);
  drawStep(clr, st);
}

// ---------- controls
/** Range of the K slider. */
function setSliderRange() {
  const kr = referenceGain();
  $('rK').min = Math.log10(kr) - 3;
  $('rK').max = Math.log10(kr) + 3;
}

/** Change the gain. from: control that made the change ('r' slider, 'n' number box), which is not rewritten. */
function setK(v, from) {
  state.K = v;
  if (from !== 'r') $('rK').value = Math.log10(v);
  if (from !== 'n') $('nK').value = +(state.inv ? -v : v).toPrecision(3);
  draw(false);
}

/** Read a new process G(s) with gain K. ej: key of the example, if it is one. */
function loadProcess(txt, K, ej) {
  try {
    const g = parseTransferFunction(txt);
    const rp = polyRoots(g.d),
      rz = g.n.length > 1 ? polyRoots(g.n) : [];
    const E = [];
    for (const [re, im] of rp) {
      if (im < -1e-9) continue;
      E.push({ t: 'p', re, im: im > 1e-9 ? im : 0 });
    }
    for (const [re, im] of rz) {
      if (im < -1e-9) continue;
      E.push({ t: 'z', re, im: im > 1e-9 ? im : 0 });
    }
    if (ej) {
      state.kc = 1;
      $('cin').value = '1';
      $('cerr').textContent = '';
    }
    const C = ej ? [] : state.E.filter(e => e.c);
    if (!ej && !isValidLoop(E.concat(C))) throw Error(tr('eTot'));
    state.E = E.concat(C);
    state.kg = g.n[g.n.length - 1] / g.d[g.d.length - 1];
    state.k0 = state.kg * state.kc;
    state.sel = null;
    state.ej = ej || null;
    $('err').textContent = '';
    markPressed($('ej'), 'k', state.ej);
    $('gin').value = txt;
    state.dom = initialArea();
    growPlane(null);
    state.T = state.TU = null;
    state.YA = null;
    setSliderRange();
    state.br = rootLocus();
    updateRulesTable();
    setK(K);
  } catch (e) {
    $('err').textContent = e.message;
  }
}

/** True if C(s)·G(s) is proper and has between 1 and 8 poles. */
function isValidLoop(E) {
  let n = 0,
    m = 0;
  for (const e of E) {
    const k = e.im > 1e-12 ? 2 : 1;
    if (e.t === 'p') n += k;
    else m += k;
  }
  return n >= 1 && n <= 8 && m <= n;
}

/** Read a new controller C(s). */
function loadController(txt) {
  try {
    const c = txt.trim() === '' ? { n: [1], d: [1] } : parseTransferFunction(txt, { controller: true });
    const rp = c.d.length > 1 ? polyRoots(c.d) : [],
      rz = c.n.length > 1 ? polyRoots(c.n) : [];
    const C = [];
    for (const [re, im] of rp) {
      if (im < -1e-9) continue;
      C.push({ t: 'p', re, im: im > 1e-9 ? im : 0, c: true });
    }
    for (const [re, im] of rz) {
      if (im < -1e-9) continue;
      C.push({ t: 'z', re, im: im > 1e-9 ? im : 0, c: true });
    }
    const E = state.E.filter(e => !e.c).concat(C);
    if (!isValidLoop(E)) throw Error(tr('eTot'));
    state.E = E;
    state.kc = c.n[c.n.length - 1] / c.d[c.d.length - 1];
    state.k0 = state.kg * state.kc;
    state.sel = null;
    $('cerr').textContent = '';
    state.dom = initialArea();
    growPlane(null);
    state.T = state.TU = null;
    state.YA = null;
    setSliderRange();
    state.br = rootLocus();
    updateRulesTable();
    setK(state.K);
    updateButtons();
  } catch (e) {
    $('cerr').textContent = e.message;
  }
}

/** Update everything after changing the poles or zeros of the controller. */
function controllerChanged() {
  state.dom = initialArea();
  $('cin').value = transferFunctionText(true);
  state.T = state.TU = null;
  state.YA = null;
  draw(true);
  updateButtons();
}

/** Enable the buttons that can be used now. */
function updateButtons() {
  const n = rootsOfType('p').length,
    m = rootsOfType('z').length;
  $('aP').disabled = n >= 8;
  $('aPP').disabled = n >= 7;
  $('aZ').disabled = m + 1 > n;
  $('aZZ').disabled = m + 2 > n;
  $('rm').disabled = !state.sel || (state.sel.t === 'p' && n - (state.sel.im > 1e-12 ? 2 : 1) < Math.max(1, m));
}
exampleButtons(EXAMPLES, e => {
  loadProcess(e[1], e[2], e[0]);
  updateButtons();
});
$('gin').addEventListener('change', () => {
  loadProcess($('gin').value, state.K);
  updateButtons();
});
$('cin').addEventListener('change', () => loadController($('cin').value));

/** Real part of the leftmost pole or zero. */
const leftmost = () => Math.min(0, ...state.E.map(e => e.re));
$('aP').addEventListener('click', () => {
  const e = { t: 'p', re: leftmost() - 1, im: 0, c: true };
  state.E.push(e);
  state.sel = e;
  controllerChanged();
});
$('aPP').addEventListener('click', () => {
  const e = { t: 'p', re: leftmost() / 2 - 0.5, im: 1.5, c: true };
  state.E.push(e);
  state.sel = e;
  controllerChanged();
});
$('aZ').addEventListener('click', () => {
  const e = { t: 'z', re: leftmost() - 0.5, im: 0, c: true };
  state.E.push(e);
  state.sel = e;
  controllerChanged();
});
$('aZZ').addEventListener('click', () => {
  const e = { t: 'z', re: leftmost() / 2 - 0.5, im: 1, c: true };
  state.E.push(e);
  state.sel = e;
  controllerChanged();
});
$('rm').addEventListener('click', () => {
  if (!state.sel) return;
  state.E = state.E.filter(e => e !== state.sel);
  state.sel = null;
  state.dom = initialArea();
  controllerChanged();
});
$('md').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.inv = b.dataset.m === '1';
  for (const q of $('md').children) q.setAttribute('aria-pressed', q === b);
  state.dom = initialArea();
  state.T = state.TU = null;
  state.YA = null;
  draw(true);
  $('nK').value = +(state.inv ? -state.K : state.K).toPrecision(3);
});
$('rK').addEventListener('input', () => setK(+(10 ** +$('rK').value).toPrecision(3), 'r'));
$('rK').addEventListener('change', () => {
  growPlane(state.clr);
  draw(false);
});
$('nK').addEventListener('change', () => {
  const typed = parseFloat($('nK').value),
    v = Math.abs(typed);
  if (v > 0) {
    // the direct or inverse locus gives the sign of K: a different one is corrected in the box
    setK(v, typed === (state.inv ? -v : v) ? 'n' : null);
    growPlane(state.clr);
    draw(false);
  } else $('nK').value = +(state.inv ? -state.K : state.K).toPrecision(3);
});
for (const id of ['vRe', 'vAs', 'vBr', 'vJw', 'vAn', 'vLo']) $(id).addEventListener('change', () => draw(false));
linkSpecs(() => {
  growPlane(false);
  draw(false);
});
// zoom, pan and drag of poles and zeros

/** Zoom by a factor f around the point (re, im). */
function zoomAt(re, im, f) {
  const D = state.dom;
  state.dom = { x0: re + (D.x0 - re) * f, x1: re + (D.x1 - re) * f, y: D.y * f, yc: im + ((D.yc || 0) - im) * f };
  draw(false);
}

/** Centre of the visible area. */
const planeCentre = () => {
  const D = state.dom;
  return [(D.x0 + D.x1) / 2, D.yc || 0];
};
$('zi').addEventListener('click', () => zoomAt(...planeCentre(), 0.5));
$('zo').addEventListener('click', () => zoomAt(...planeCentre(), 2));
$('zf').addEventListener('click', () => {
  state.dom = initialArea();
  growPlane(null);
  draw(false);
});
{
  const cv = $('cs');
  const hit = (px, py, t) => {
    let best = null,
      bd = t ? 22 : 14;
    for (const e of state.E)
      if (e.c)
        for (const g of e.im > 1e-12 ? [1, -1] : [1]) {
          const d = Math.hypot(planeScale.X(e.re) - px, planeScale.Y(g * e.im) - py);
          if (d < bd) {
            bd = d;
            best = e;
          }
        }
    return best;
  };
  // closest closed-loop pole (to drag it along its branch)
  const hitCL = (px, py, t) => {
    let best = null,
      bd = t ? 22 : 12;
    for (const r of state.clr || []) {
      const d = Math.hypot(planeScale.X(r[0]) - px, planeScale.Y(r[1]) - py);
      if (d < bd) {
        bd = d;
        best = r;
      }
    }
    return best;
  };
  const nearOnBranch = (b, re, im) => {
    let best = null,
      bd = Infinity;
    for (let i = 0; i < b.length - 1; i++) {
      const [ax, ay] = b[i],
        [bx, by] = b[i + 1],
        dx = bx - ax,
        dy = by - ay,
        L = dx * dx + dy * dy;
      let t = L > 0 ? ((re - ax) * dx + (im - ay) * dy) / L : 0;
      t = Math.max(0, Math.min(1, t));
      const qx = ax + t * dx,
        qy = ay + t * dy,
        d = Math.hypot(qx - re, qy - im);
      if (d < bd) {
        bd = d;
        best = [qx, qy];
      }
    }
    return best;
  };
  const branchOf = r => {
    let bi = -1,
      bd = Infinity;
    (state.br || []).forEach((b, i) => {
      const q = nearOnBranch(b, r[0], r[1]);
      if (q) {
        const d = Math.hypot(q[0] - r[0], q[1] - r[1]);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
    });
    return bi;
  };
  const kAt = q => {
    const d = polyEval(denominator(), q),
      n = polyEval(numerator(), q),
      den = n[0] * n[0] + n[1] * n[1];
    if (!(den > 0)) return null;
    const k = -(d[0] * n[0] + d[1] * n[1]) / den;
    return state.inv ? -k : k;
  };
  const pos = e => canvasPoint(cv, e);
  const toS = (px, py) => [(px - planeScale.cx) / planeScale.sc, (planeScale.cy - py) / planeScale.sc];
  let tap = null;
  keepScrollUnless(cv, (px, py) => planeScale && (hit(px, py, true) || hitCL(px, py, true)));
  cv.addEventListener('pointerdown', e => {
    if (!planeScale) return;
    const p = pos(e),
      t = e.pointerType !== 'mouse';
    const h = hit(...p, t);
    if (h) {
      state.sel = h;
      updateButtons();
      state.drag = h;
      cv.setPointerCapture(e.pointerId);
      e.preventDefault();
      draw(false);
      return;
    }
    const c = hitCL(...p, t);
    if (c) {
      const bi = branchOf(c);
      if (bi >= 0) {
        state.cl = { b: bi };
        cv.setPointerCapture(e.pointerId);
        cv.style.cursor = 'grabbing';
        e.preventDefault();
        return;
      }
    }
    if (t) {
      tap = { p, id: e.pointerId };
      return;
    }
    state.sel = null;
    updateButtons();
    state.pan = { p, dom: { ...state.dom } };
    cv.setPointerCapture(e.pointerId);
    draw(false);
  });
  cv.addEventListener('pointermove', e => {
    if (!planeScale) return;
    const p = pos(e),
      t = e.pointerType !== 'mouse';
    if (tap && Math.hypot(p[0] - tap.p[0], p[1] - tap.p[1]) > 8) tap = null;
    if (state.cl) {
      const [re, im] = toS(...p),
        b = state.br[state.cl.b],
        q1 = nearOnBranch(b, re, im),
        q2 = nearOnBranch(b, re, -im),
        q = !q1 ? q2 : !q2 ? q1 : Math.hypot(q1[0] - re, q1[1] - im) <= Math.hypot(q2[0] - re, q2[1] + im) ? q1 : q2;
      if (q) {
        const k = kAt(q);
        if (k > 0) {
          const lo = 10 ** +$('rK').min,
            hi = 10 ** +$('rK').max;
          setK(+Math.min(hi, Math.max(lo, k)).toPrecision(4));
        }
      }
      return;
    }
    if (state.pan) {
      const D = state.pan.dom,
        dx = (p[0] - state.pan.p[0]) / planeScale.sc,
        dy = (p[1] - state.pan.p[1]) / planeScale.sc;
      state.dom = { x0: D.x0 - dx, x1: D.x1 - dx, y: D.y, yc: (D.yc || 0) + dy };
      draw(false);
      return;
    }
    if (!state.drag) {
      if (!t) cv.style.cursor = hit(...p, false) ? 'grab' : hitCL(...p, false) ? 'grab' : 'move';
      return;
    }
    const [re, im] = toS(...p);
    state.drag.re = +re.toFixed(3);
    if (state.drag.im > 1e-12) state.drag.im = Math.max(0.05, +Math.abs(im).toFixed(3));
    $('cin').value = transferFunctionText(true);
    draw(true);
  });
  const up = e => {
    if (tap && e.type === 'pointerup' && tap.id === e.pointerId) {
      const [re, im] = toS(...tap.p),
        D = state.dom,
        hw = (D.x1 - D.x0) / 2;
      state.dom = { x0: re - hw, x1: re + hw, y: D.y, yc: im };
      state.sel = null;
      updateButtons();
      draw(false);
    }
    tap = null;
    state.pan = null;
    if (state.cl) {
      state.cl = null;
      cv.style.cursor = '';
      growPlane(state.clr);
      draw(false);
    }
    if (state.drag) {
      state.drag = null;
      const keep = state.dom;
      controllerChanged();
      state.dom = keep;
      draw(false);
    }
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  // mouse wheel: zoom centred at the pointer
  cv.addEventListener(
    'wheel',
    e => {
      if (!planeScale) return;
      e.preventDefault();
      const p = pos(e);
      zoomAt(...toS(...p), e.deltaY > 0 ? 1.15 : 1 / 1.15);
    },
    { passive: false }
  );
}
window.onLang = () => {
  updateRulesTable();
  draw(false);
};
applyI18n();
$('md').children[0].setAttribute('aria-pressed', true);
loadProcess(EXAMPLES[0][1], EXAMPLES[0][2], 'a');
updateButtons();
redrawOnResize([$('cs')], () => draw(false));

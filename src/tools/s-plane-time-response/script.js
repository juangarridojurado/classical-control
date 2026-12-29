/* @include dom canvas pointer polynomial plant */

/**
 * Current state. mode: order of the system (1 or 2); K: gain; tau: time constant; xi, wn: damping ratio and natural
 * frequency; hasP, p: additional pole; hasZ, z: zero; dec: show the decomposition of the response; lock: drag
 * restriction ('free', 'sig', 'xi' or 'wn'); spec: specifications [active, value]; dom: visible area of the plane.
 */
const state = {
  mode: 2,
  K: 1,
  tau: 1,
  xi: 0.4,
  wn: 2,
  hasP: false,
  p: 5,
  hasZ: false,
  z: 3,
  dec: false,
  lock: 'free',
  spec: { Mp: [false, 20], Tp: [false, 2], Ts: [false, 4], Tr: [false, 1] },
  dom: null
};

// ---------- model
/** Transfer function (num, den) with its poles and zeros. */
function model() {
  let num,
    den,
    poles = [],
    zeros = [];
  if (state.mode === 1) {
    const a = 1 / state.tau;
    num = [a];
    den = [a, 1];
    poles.push([-a, 0]);
  } else {
    const w = state.wn,
      x = state.xi;
    num = [w * w];
    den = [w * w, 2 * x * w, 1];
    if (x < 1) {
      const s = -x * w,
        wd = w * Math.sqrt(1 - x * x);
      poles.push([s, wd], [s, -wd]);
    } else {
      const r = w * Math.sqrt(x * x - 1);
      poles.push([-x * w + r, 0], [-x * w - r, 0]);
    }
  }
  if (state.hasP) {
    num = polyMul(num, [state.p]);
    den = polyMul(den, [state.p, 1]);
    poles.push([-state.p, 0]);
  }
  if (state.hasZ && state.z === 0) {
    num = polyMul(num, [0, 1]);
    zeros.push([0, 0]);
  } // zero at the origin: G = s·G_a (no static gain)
  else if (state.hasZ && Math.abs(state.z) > 1e-6) {
    num = polyMul(num, [1, 1 / state.z]);
    zeros.push([-state.z, 0]);
  }
  num = num.map(v => v * state.K);
  return { num, den, poles, zeros };
}

/** The system without the additional pole and zero. */
function baseModel() {
  return state.mode === 1
    ? { num: [state.K / state.tau], den: [1 / state.tau, 1] }
    : { num: [state.K * state.wn * state.wn], den: [state.wn * state.wn, 2 * state.xi * state.wn, 1] };
}

/** Suitable time window T and fastest pole. */
function timeWindow(M) {
  let slow = 1e9,
    fast = 0;
  for (const [re, im] of M.poles) {
    const a = Math.abs(re);
    slow = Math.min(slow, a);
    fast = Math.max(fast, Math.hypot(re, im));
  }
  let T = 7.5 / Math.max(slow, 1e-3);
  if (state.mode === 2 && state.xi < 1) {
    const wd = state.wn * Math.sqrt(1 - state.xi * state.xi);
    T = Math.max(T, (3 * Math.PI) / wd);
  }
  return { T: Math.min(roundUp(T), 2000), fast };
}

/** Step response of num/den in [0, T]. fast: modulus of the fastest pole. */
function stepResponse(num, den, T, fast) {
  const pl = makePlant(num, den, true),
    n = 2000;
  let dt = T / n,
    sub = Math.max(1, Math.ceil((dt * fast) / 0.3));
  const h = dt / sub;
  const out = [[0, pl.out(pl.x, 1)]];
  for (let k = 1; k <= n; k++) {
    for (let j = 0; j < sub; j++) pl.step(1, h);
    out.push([k * dt, pl.out(pl.x, 1)]);
  }
  return out;
}

/** Overshoot, times and undershoot of a step response with final value 1. */
function stepMetrics(d) {
  let mx = -1e9,
    tp = 0;
  for (const [t, y] of d)
    if (y > mx) {
      mx = y;
      tp = t;
    }
  const cross = v => {
    for (let i = 1; i < d.length; i++)
      if (d[i][1] >= v && d[i - 1][1] < v) {
        const [t0, y0] = d[i - 1],
          [t1, y1] = d[i];
        return t0 + ((v - y0) / (y1 - y0)) * (t1 - t0);
      }
    return null;
  };
  const t10 = cross(0.1),
    t90 = cross(0.9),
    t63 = cross(0.632);
  let j = -1;
  for (let i = d.length - 1; i >= 0; i--)
    if (Math.abs(d[i][1] - 1) > 0.02) {
      j = i;
      break;
    }
  const settled = j < d.length - 1,
    ts = j < 0 ? 0 : settled ? d[j + 1][0] : null;
  let mn = 1e9,
    tmn = 0;
  for (const [t, y] of d)
    if (y < mn) {
      mn = y;
      tmn = t;
    }
  return {
    Mp: mx > 1.0005 ? (mx - 1) * 100 : 0,
    tp: mx > 1.0005 ? tp : null,
    ts,
    tr: t10 != null && t90 != null ? t90 - t10 : null,
    t63,
    under: mn < -0.005 ? -mn * 100 : 0,
    tmn
  };
}

// ---------- drawing
/**
 * planeScale: Scale of the last drawing of the plane.
 * drag: Drag in progress (see draggableAt), or null.
 */
let planeScale = null,
  drag = null;

/** Visible area of the plane: poles, zeros and active specifications. */
function planeArea(M) {
  let r = 0;
  for (const [re, im] of M.poles.concat(M.zeros.filter(([re, im]) => Math.hypot(re, im) < 100)))
    r = Math.max(r, Math.hypot(re, im));
  if (state.spec.Ts[0]) r = Math.max(r, 4 / state.spec.Ts[1]);
  if (state.mode === 2 && state.spec.Tp[0]) r = Math.max(r, Math.PI / state.spec.Tp[1]);
  if (state.spec.Tr[0]) r = Math.max(r, 1.8 / state.spec.Tr[1]);
  r = Math.max(r * 1.3, 1);
  return { R: r };
}

/** Draw the s-plane. */
function drawPlane(M) {
  const [x, W, H] = prepareCanvas($('cs'));
  if (!state.dom) state.dom = planeArea(M);
  const R = state.dom.R;
  const L = 8,
    Rr = 8,
    T = 8,
    B = 8,
    re0 = -R,
    re1 = 0.45 * R,
    sc = Math.min((W - L - Rr) / (re1 - re0), (H - T - B) / (2 * R));
  const cx = L + (W - L - Rr - (re1 - re0) * sc) / 2 - re0 * sc,
    cy = H / 2,
    X = v => cx + v * sc,
    Y = v => cy - v * sc;
  planeScale = { X, Y, sc, cx, cy };
  const line = cssColor('--line'),
    line2 = cssColor('--line2'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB'),
    cA = cssColor('--cA');
  x.fillStyle = cssColor('--bg');
  x.fillRect(X(re0), Y(R), (re1 - re0) * sc, 2 * R * sc);
  const st = niceStep(R / 4);
  x.strokeStyle = line2;
  x.lineWidth = 1;
  x.font = '11.5px Geist,system-ui,sans-serif';
  for (let v = Math.ceil(re0 / st) * st; v <= re1; v += st) {
    x.beginPath();
    x.moveTo(X(v), Y(R));
    x.lineTo(X(v), Y(-R));
    x.stroke();
  }
  for (let v = Math.ceil(-R / st) * st; v <= R; v += st) {
    x.beginPath();
    x.moveTo(X(re0), Y(v));
    x.lineTo(X(re1), Y(v));
    x.stroke();
  }
  // forbidden regions (drawn together, so that overlaps are not darker)
  const sp = state.spec,
    m2 = state.mode === 2;
  if ((m2 && (sp.Mp[0] || sp.Tp[0])) || sp.Ts[0] || sp.Tr[0]) {
    const oc = document.createElement('canvas');
    oc.width = x.canvas.width;
    oc.height = x.canvas.height;
    const o = oc.getContext('2d');
    const dpr = devicePixelRatio || 1;
    o.setTransform(dpr, 0, 0, dpr, 0, 0);
    o.fillStyle = acc;
    o.save();
    o.beginPath();
    o.rect(X(re0), Y(R), (re1 - re0) * sc, 2 * R * sc);
    o.clip();
    if (re1 > 0) o.fillRect(X(0), 0, re1 * sc + 20, 9999);
    if (m2 && sp.Tp[0]) {
      const w = Math.PI / sp.Tp[1];
      o.fillRect(X(re0), Y(w), (re1 - re0) * sc, 2 * w * sc);
    }
    if (m2 && sp.Mp[0]) {
      const mp = Math.max(1e-4, sp.Mp[1] / 100),
        xi = -Math.log(mp) / Math.sqrt(Math.PI ** 2 + Math.log(mp) ** 2),
        th = Math.acos(Math.min(1, xi)),
        big = 4 * R;
      o.beginPath();
      o.moveTo(X(0), Y(0));
      for (let k = 0; k <= 60; k++) {
        const a = -(Math.PI - th) + (k * (2 * (Math.PI - th))) / 60;
        o.lineTo(X(big * Math.cos(a)), Y(big * Math.sin(a)));
      }
      o.closePath();
      o.fill();
    }
    if (sp.Ts[0]) {
      const s = 4 / sp.Ts[1];
      o.fillRect(X(-s), Y(R), X(re1) - X(-s), 2 * R * sc);
    }
    if (sp.Tr[0]) {
      const w = 1.8 / sp.Tr[1];
      o.beginPath();
      o.arc(X(0), Y(0), w * sc, Math.PI / 2, (3 * Math.PI) / 2);
      o.closePath();
      o.fill();
    }
    o.restore();
    x.save();
    x.globalAlpha = 0.14;
    x.drawImage(oc, 0, 0, oc.width, oc.height, 0, 0, W, H);
    x.restore();
  }
  x.strokeStyle = mute;
  x.beginPath();
  x.moveTo(X(re0), Y(0));
  x.lineTo(X(re1), Y(0));
  x.moveTo(X(0), Y(R));
  x.lineTo(X(0), Y(-R));
  x.stroke();
  x.fillStyle = mute;
  x.textAlign = 'left';
  x.fillText('σ', X(re1) - 10, Y(0) - 5);
  x.fillText('jω', X(0) + 5, Y(R) + 12);
  x.textAlign = 'center';
  x.fillText(-st, X(-st), Y(0) + 13);
  // guide of the drag restriction (fixed σ, ξ, ωn or ωd)
  if (state.mode === 2 && state.xi < 1 && state.lock !== 'free') {
    const s = state.xi * state.wn;
    x.save();
    x.strokeStyle = acc;
    x.lineWidth = 1.6;
    x.setLineDash([6, 4]);
    x.globalAlpha = 0.8;
    x.beginPath();
    if (state.lock === 'sig') {
      x.moveTo(X(-s), Y(R));
      x.lineTo(X(-s), Y(-R));
    } else if (state.lock === 'xi') {
      const th = Math.acos(state.xi),
        big = 3 * R;
      x.moveTo(X(-big * Math.cos(th)), Y(big * Math.sin(th)));
      x.lineTo(X(0), Y(0));
      x.lineTo(X(-big * Math.cos(th)), Y(-big * Math.sin(th)));
    } else if (state.lock === 'wd') {
      const wd = state.wn * Math.sqrt(1 - state.xi * state.xi);
      for (const side of [wd, -wd]) {
        x.moveTo(X(0), Y(side));
        x.lineTo(X(-3 * R), Y(side));
      }
    } else x.arc(X(0), Y(0), state.wn * sc, Math.PI / 2, (3 * Math.PI) / 2);
    x.stroke();
    x.restore();
  }
  // geometry of the second-order poles
  if (state.mode === 2 && state.xi < 1) {
    const s = -state.xi * state.wn,
      wd = state.wn * Math.sqrt(1 - state.xi * state.xi);
    x.setLineDash([3, 3]);
    x.strokeStyle = cB;
    x.lineWidth = 1.2;
    x.beginPath();
    x.moveTo(X(0), Y(0));
    x.lineTo(X(s), Y(wd));
    x.stroke();
    x.beginPath();
    x.moveTo(X(s), Y(wd));
    x.lineTo(X(s), Y(0));
    x.moveTo(X(s), Y(wd));
    x.lineTo(X(0), Y(wd));
    x.stroke();
    x.setLineDash([]);
    x.beginPath();
    x.arc(X(0), Y(0), state.wn * sc, Math.PI, Math.PI + Math.acos(state.xi), false);
    x.strokeStyle = line;
    x.stroke();
    const th = Math.acos(state.xi),
      ra = Math.min(28, 0.35 * state.wn * sc);
    x.strokeStyle = cB;
    x.beginPath();
    x.arc(X(0), Y(0), ra, Math.PI, Math.PI + th);
    x.stroke();
    x.fillStyle = cB;
    x.font = '12px Geist,system-ui,sans-serif';
    x.textAlign = 'right';
    x.fillText('θ', X(0) - ra * Math.cos(th / 2) - 4, Y(0) - ra * Math.sin(th / 2) - 2);
    x.textAlign = 'center';
    x.fillText('σ = ξωₙ', X(s / 2), Y(0) + 27);
    x.textAlign = 'left';
    x.fillText('ω', X(0) + 4, Y(wd) + 4);
    x.font = '9px Geist,system-ui,sans-serif';
    x.fillText('d', X(0) + 13, Y(wd) + 7);
    x.font = '12px Geist,system-ui,sans-serif';
    x.textAlign = 'left';
    x.fillText('ωₙ', X(s / 2) + 8, Y(wd / 2));
  }
  // poles and zeros
  const cross = (re, im, c, w) => {
    const a = X(re),
      b = Y(im);
    x.strokeStyle = c;
    x.lineWidth = w;
    x.beginPath();
    x.moveTo(a - 6, b - 6);
    x.lineTo(a + 6, b + 6);
    x.moveTo(a + 6, b - 6);
    x.lineTo(a - 6, b + 6);
    x.stroke();
  };
  M.poles.forEach(([re, im], i) => cross(re, im, state.hasP && i === M.poles.length - 1 ? cA : ink, 2.4));
  for (const [re, im] of M.zeros) {
    x.strokeStyle = cA;
    x.lineWidth = 2.2;
    x.beginPath();
    x.arc(X(re), Y(im), 6, 0, 7);
    x.stroke();
  }
}

/** Limits of the axes of the response. They only change if the curve leaves them or becomes too small. */
let axisLimits = null;

/** Draw the step response and update the table. */
function drawStep(M) {
  const [x, W, H] = prepareCanvas($('ct'));
  const te = timeWindow(M),
    fast = te.fast;
  if (!axisLimits || axisLimits.mode !== state.mode) axisLimits = { mode: state.mode, T: te.T, lo: null, hi: null };
  if (te.T < axisLimits.T / 5) axisLimits.T = te.T;
  const K = state.K,
    Z0 = state.hasZ && state.z === 0,
    K0 = Math.abs(K) < 1e-9 || Z0 || M.poles.some(([re]) => re > -1e-9); // without a final value to refer to
  const sim = T => {
    const d = stepResponse(M.num, M.den, T, fast);
    return [
      d,
      K0 ? { Mp: null, tp: null, ts: null, tr: null, t63: null, under: 0 } : stepMetrics(d.map(([t, y]) => [t, y / K]))
    ];
  };
  if (K0) axisLimits.T = Math.max(axisLimits.T, te.T);
  let [d, m] = sim(axisLimits.T);
  // the time axis only grows when t_s does not fit
  if (!K0 && (m.ts == null || m.ts > 0.85 * axisLimits.T)) {
    axisLimits.T = Math.min(2000, Math.max(te.T, roundUp(1.5 * axisLimits.T)));
    [d, m] = sim(axisLimits.T);
  }
  const T = axisLimits.T;
  let db = null;
  if (state.hasP || state.hasZ) {
    const b = baseModel(),
      bf =
        state.mode === 1
          ? 1 / state.tau
          : state.wn * Math.max(1, state.xi + Math.sqrt(Math.max(0, state.xi * state.xi - 1)));
    db = stepResponse(b.num, b.den, T, bf);
  }
  // decomposition: with a zero, y = y_a + (1/z)·dy_a/dt (y_a: response without the zero); with an additional pole, the step goes first through p/(s + p)
  const zOn = state.hasZ && Math.abs(state.z) > 1e-6,
    decZ = state.dec && zOn,
    decP = state.dec && state.hasP && state.mode === 2;
  let dA = null,
    dZ = null,
    dU = null;
  if (decZ) {
    let n = baseModel().num,
      de = baseModel().den;
    if (state.hasP) {
      n = polyMul(n, [state.p]);
      de = polyMul(de, [state.p, 1]);
    }
    if (state.hasP) dA = stepResponse(n, de, T, fast);
    else dA = db;
    dZ = stepResponse(polyMul(n, [0, 1 / state.z]), de, T, fast);
  }
  if (decP) {
    dU = [];
    for (let i = 0; i <= 400; i++) {
      const t = (T * i) / 400;
      dU.push([t, 1 - Math.exp(-state.p * t)]);
    }
  }
  const ak = Math.max(Math.abs(K), 0.2);
  let lo = Math.min(0, 1.1 * K),
    hi = Math.max(0, 1.1 * K, K0 ? 0.2 : 0);
  for (const z of [d, db, dA, dZ, dU])
    if (z)
      for (const [, y] of z) {
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
  if (!Z0) {
    hi = Math.min(hi, 3 * ak);
    lo = Math.max(lo, -3 * ak);
  }
  if (
    axisLimits.lo == null ||
    lo < axisLimits.lo ||
    hi > axisLimits.hi ||
    hi - lo < 0.3 * (axisLimits.hi - axisLimits.lo)
  ) {
    const sp = hi - lo;
    axisLimits.lo = lo - (lo < -1e-9 ? 0.3 : 0.05) * sp;
    axisLimits.hi = hi + (hi > 1e-9 ? 0.3 : 0.05) * sp;
  }
  lo = axisLimits.lo;
  hi = axisLimits.hi;
  const L = 40,
    R = 10,
    Tp = 8,
    B = 26,
    X = t => L + (t / T) * (W - L - R),
    Y = v => Tp + ((hi - v) / (hi - lo)) * (H - Tp - B);
  const line = cssColor('--line'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB'),
    cR = cssColor('--cR'),
    cA = cssColor('--cA');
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
    x.fillText(+t.toFixed(6), X(t), H - B + 15);
  }
  const sy = niceStep((hi - lo) / 6);
  for (let v = Math.ceil(lo / sy) * sy; v <= hi + 1e-9; v += sy) {
    x.strokeStyle = line;
    x.beginPath();
    x.moveTo(L, Y(v));
    x.lineTo(W - R, Y(v));
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(+v.toFixed(6), L - 5, Y(v) + 4);
  }
  x.textAlign = 'right';
  x.fillText('t (s)', W - R, H - 2);
  x.save();
  x.beginPath();
  x.rect(L, Tp, W - L - R, H - Tp - B);
  x.clip();
  // 2 % band
  if (!K0) {
    x.fillStyle = cB;
    x.globalAlpha = 0.08;
    x.fillRect(L, Math.min(Y(1.02 * K), Y(0.98 * K)), W - L - R, Math.abs(Y(0.98 * K) - Y(1.02 * K)));
    x.globalAlpha = 1;
  }
  x.setLineDash([4, 4]);
  x.strokeStyle = ink;
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(L, Y(K));
  x.lineTo(W - R, Y(K));
  x.stroke();
  x.setLineDash([]);
  const path = (z, c, w, dash) => {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.setLineDash(dash || []);
    x.beginPath();
    z.forEach(([t, y], i) => (i ? x.lineTo(X(t), Y(y)) : x.moveTo(X(t), Y(y))));
    x.stroke();
    x.setLineDash([]);
  };
  if (db) path(db, cR, 2, [6, 4]);
  const cD = cssColor('--cD'),
    cE = cssColor('--cE');
  if (dU) path(dU, cE, 1.6, [2, 3]);
  if (dA && dA !== db) path(dA, ink, 1.4, [6, 3]);
  if (dZ) path(dZ, cD, 1.6, [2, 3]);
  path(d, acc, 2.4);
  const vl = (t, c) => {
    x.strokeStyle = c;
    x.setLineDash([3, 3]);
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(X(t), Tp);
    x.lineTo(X(t), H - B);
    x.stroke();
    x.setLineDash([]);
  };
  const dot = (t, y, c) => {
    x.fillStyle = c;
    x.beginPath();
    x.arc(X(t), Y(y), 4, 0, 7);
    x.fill();
  };
  x.fillStyle = mute;
  x.font = '11.5px Geist,system-ui,sans-serif';
  x.textAlign = 'left';
  if (state.mode === 1 && !state.hasP && !state.hasZ && m.t63 != null) {
    vl(m.t63, cB);
    dot(m.t63, 0.632 * K, cB);
    x.fillStyle = cB;
    x.fillText('63 % → t = τ', X(m.t63) + 5, Y(0.632 * K) + (K > 0 ? 14 : -6));
  }
  if (m.tp != null) {
    const yp = K * (1 + m.Mp / 100);
    dot(m.tp, yp, cB);
    x.fillStyle = cB;
    x.fillText('Mₚ, tₚ', X(m.tp) + 6, Y(yp) + (K > 0 ? -6 : 14));
  }
  if (m.tr != null) {
    const c = cA;
    for (const v of [0.1, 0.9]) {
      for (let i = 1; i < d.length; i++)
        if (d[i][1] / K >= v && d[i - 1][1] / K < v) {
          dot(d[i][0], v * K, c);
          break;
        }
    }
  }
  if (m.ts != null) {
    vl(m.ts, ink);
    x.fillStyle = ink;
    x.fillText('tₛ', X(m.ts) + 4, Tp + 12);
  }
  x.restore();
  updateTable(m, db && !K0 ? stepMetrics(db.map(([t, y]) => [t, y / K])) : null);
  updateLegend(!!db, { u: !!dU, a: !!(dA && dA !== db), z: !!dZ });
}

/** Legend of the response. hasB: with the basic system; dc: components shown. */
function updateLegend(hasB, dc = {}) {
  $('leg').innerHTML =
    `<span><span class="sw" style="border-color:var(--acc)"></span>${tr('lresp')}</span>` +
    (hasB
      ? `<span><span class="sw" style="border-color:var(--cR);border-top-style:dashed"></span>${tr(state.mode === 1 ? 'lbase1' : 'lbase2')}</span>`
      : '') +
    (dc.u
      ? `<span><span class="sw" style="border-color:var(--cE);border-top-style:dotted"></span>${tr('lu1')}</span>`
      : '') +
    (dc.a
      ? `<span><span class="sw" style="border-color:var(--ink);border-top-style:dashed"></span>${tr('lya')}</span>`
      : '') +
    (dc.z
      ? `<span><span class="sw" style="border-color:var(--cD);border-top-style:dotted"></span>${tr('ldz')}</span>`
      : '') +
    `<span><span class="sw" style="border-color:var(--cB);opacity:.3;border-top-width:8px"></span>${tr('lband')}</span><span><span style="width:8px;height:8px;border-radius:50%;background:var(--cA);display:inline-block"></span>${tr('l1090')}</span>`;
}

/** Number with 3 digits and its unit. */
const formatWithUnit = (v, u = '') => (v == null || !Number.isFinite(v) ? '—' : (+v.toPrecision(3)).toString() + u);

/** Table of measured values, formulas and specifications, and G(s). */
function updateTable(m, mb) {
  let rows = '';
  const sp = state.spec,
    chk = (on, lim, val) =>
      !on
        ? '<td>—</td>'
        : val == null
          ? `<td class="ko">✗</td>`
          : `<td class="${val <= lim ? 'ok' : 'ko'}">${val <= lim ? '✓' : '✗'}</td>`;
  if (state.mode === 1) {
    rows += `<tr><td>τ (63 %)</td><td>${formatWithUnit(m.t63, ' s')}</td><td>${formatWithUnit(state.tau, ' s')}</td><td>—</td></tr>`;
    rows += `<tr><td>t<sub>s</sub> (2 %)</td><td>${formatWithUnit(m.ts, ' s')}</td><td>4τ = ${formatWithUnit(4 * state.tau, ' s')}</td>${chk(sp.Ts[0], sp.Ts[1], m.ts)}</tr>`;
    rows += `<tr><td>t<sub>r</sub> (10–90 %)</td><td>${formatWithUnit(m.tr, ' s')}</td><td>2.2τ = ${formatWithUnit(2.2 * state.tau, ' s')}</td>${chk(sp.Tr[0], sp.Tr[1], m.tr)}</tr>`;
  } else {
    const x = state.xi,
      w = state.wn,
      sub = x < 1;
    const Mpf = sub ? 100 * Math.exp((-Math.PI * x) / Math.sqrt(1 - x * x)) : 0,
      tpf = sub ? Math.PI / (w * Math.sqrt(1 - x * x)) : null,
      tsf = 4 / (x * w),
      trf = 1.8 / w;
    rows += `<tr><td>M<sub>p</sub></td><td>${formatWithUnit(m.Mp, ' %')}</td><td>${sub ? 'e<sup>−πξ/√(1−ξ²)</sup> = ' + formatWithUnit(Mpf, ' %') : '0 % (ξ ≥ 1)'}</td>${chk(sp.Mp[0], sp.Mp[1], m.Mp)}</tr>`;
    rows += `<tr><td>t<sub>p</sub></td><td>${formatWithUnit(m.tp, ' s')}</td><td>${sub ? 'π/ω<sub>d</sub> = ' + formatWithUnit(tpf, ' s') : '—'}</td>${chk(sp.Tp[0], sp.Tp[1], m.tp)}</tr>`;
    rows += `<tr><td>t<sub>s</sub> (2 %)</td><td>${formatWithUnit(m.ts, ' s')}</td><td>${sub ? '4/(ξω<sub>n</sub>) = ' + formatWithUnit(tsf, ' s') : '— (ξ ≥ 1)'}</td>${chk(sp.Ts[0], sp.Ts[1], m.ts)}</tr>`;
    rows += `<tr><td>t<sub>r</sub> (10–90 %)</td><td>${formatWithUnit(m.tr, ' s')}</td><td>${sub ? '1.8/ω<sub>n</sub> = ' + formatWithUnit(trf, ' s') : '— (ξ ≥ 1)'}</td>${chk(sp.Tr[0], sp.Tr[1], m.tr)}</tr>`;
  }
  if (state.hasZ && state.z === 0) rows += `<tr><td colspan="4" style="color:var(--acc)">${tr('z0note')}</td></tr>`;
  else if (m.under > 0.5)
    rows += `<tr><td colspan="4" style="color:var(--acc)">${tr('inverse')} ${formatWithUnit(m.under, ' %')}</td></tr>`;
  $('tb').innerHTML = rows;
  // transfer function
  const f = v => (+v.toPrecision(3)).toString();
  let sym = state.mode === 1 ? 'K / (τs + 1)' : 'K·ω<sub>n</sub>² / (s² + 2ξω<sub>n</sub>s + ω<sub>n</sub>²)';
  if (state.hasZ) sym += state.z === 0 ? ' · s' : ' · (s/z + 1)';
  if (state.hasP) sym += ' · 1/(s/p + 1)';
  const g =
    (state.K * (state.mode === 1 ? 1 / state.tau : state.wn * state.wn) * (state.hasP ? state.p : 1)) /
    (state.hasZ && state.z !== 0 ? state.z : 1);
  const d1 =
    state.mode === 1 ? `s + ${f(1 / state.tau)}` : `s² + ${f(2 * state.xi * state.wn)}s + ${f(state.wn * state.wn)}`;
  const nn =
      f(g) + (state.hasZ ? (state.z === 0 ? '·s' : `·(s ${state.z >= 0 ? '+' : '−'} ${f(Math.abs(state.z))})`) : ''),
    dd = state.hasP ? `(${d1})(s + ${f(state.p)})` : state.mode === 2 ? `(${d1})` : `(${d1})`;
  let tf = `G(s) = ${sym}<br><span style="visibility:hidden">G(s) </span>= ${nn} / ${dd}`;
  if (state.mode === 2 && state.xi < 1)
    tf += ` &nbsp;·&nbsp; σ = ${f(state.xi * state.wn)}, ω<sub>d</sub> = ${f(state.wn * Math.sqrt(1 - state.xi * state.xi))} rad/s, θ = ${f((Math.acos(state.xi) * 180) / Math.PI)}°`;
  $('tf').innerHTML = tf;
}

/** Redraw everything. */
function draw() {
  const M = model();
  drawPlane(M);
  drawStep(M);
}

// ---------- controls
/**
 * Link a slider and a number box to state[key]. log: logarithmic slider; fmt: number format; after: called after each
 * change. Returns a function that sets the value.
 */
function linkControl(r, n, key, { log = false, fmt = v => +v.toPrecision(3), after } = {}) {
  const set = v => {
    state[key] = v;
    n.value = fmt(v);
    r.value = log ? Math.log10(v) : v;
  };
  r.addEventListener('input', () => {
    const v = log ? 10 ** +r.value : +r.value;
    state[key] = v;
    n.value = fmt(v);
    after && after();
    draw();
  });
  n.addEventListener('change', () => {
    let v = parseFloat(n.value);
    if (!Number.isFinite(v) || (log && v <= 0)) {
      n.value = fmt(state[key]);
      return;
    }
    set(v);
    after && after();
    state.dom = null;
    draw();
  });
  return set;
}

/**
 * Controls of the zero. To the right z grows (positive), at the centre |z| = 0.25 and to the left z grows with
 * negative sign; the ends are a zero very far away. 1/|z| is linear with the position (the derivative term is
 * (1/z)·dy/dt), so that the effect changes uniformly. z = 0 can only be typed (zero at the origin); other |z| < 0.05
 * are limited to ±0.05.
 */
function linkZero() {
  const r = $('rZ'),
    n = $('nZ'),
    fmt = v => (Math.abs(v) >= 100 ? Math.round(v) : +v.toFixed(2));
  const u2z = u => {
      const a = 1 - Math.abs(u);
      return (u < 0 ? -1 : 1) * (a < 0.00025 ? 1000 : 1 / (4 * a));
    },
    z2u = z => (z === 0 ? 0 : Math.sign(z) * Math.max(0, 1 - 1 / (4 * Math.abs(z))));
  const set = v => {
    state.z = v;
    n.value = fmt(v);
    r.value = z2u(v);
  };
  r.addEventListener('input', () => {
    state.z = u2z(+r.value);
    n.value = fmt(state.z);
    draw();
  });
  n.addEventListener('change', () => {
    let v = parseFloat(n.value);
    if (!Number.isFinite(v)) {
      n.value = fmt(state.z);
      return;
    }
    if (v !== 0 && Math.abs(v) < 0.05) v = 0.05 * Math.sign(v);
    set(v);
    state.dom = null;
    draw();
  });
  return set;
}
const setTimeConstant = linkControl($('rTau'), $('nTau'), 'tau', { log: true }),
  setDamping = linkControl($('rXi'), $('nXi'), 'xi', { fmt: v => +v.toFixed(2) }),
  setNaturalFrequency = linkControl($('rWn'), $('nWn'), 'wn', { log: true }),
  setPole = linkControl($('rP'), $('nP'), 'p', { log: true }),
  setZero = linkZero(),
  setGain = linkControl($('rK'), $('nK'), 'K', { fmt: v => +v.toFixed(2) });
for (const id of ['rTau', 'rXi', 'rWn', 'rP', 'rZ'])
  $(id).addEventListener('change', () => {
    state.dom = null;
    draw();
  });

/** Update the controls that depend on the state. */
function updateControls() {
  $('lockRow').style.display = state.mode === 2 ? '' : 'none';
  {
    const can = state.hasZ || (state.hasP && state.mode === 2);
    $('dec').disabled = !can;
    $('lblDec').style.opacity = can ? 1 : 0.45;
    $('dec').checked = state.dec;
  }
  for (const b of $('mode').children) b.setAttribute('aria-pressed', +b.dataset.m === state.mode);
  $('p1').style.display = state.mode === 1 ? 'block' : 'none';
  $('p2').style.display = state.mode === 2 ? 'block' : 'none';
  $('rowP').classList.toggle('off', !state.hasP);
  $('rowZ').classList.toggle('off', !state.hasZ);
  $('rP').disabled = $('nP').disabled = !state.hasP;
  $('rZ').disabled = $('nZ').disabled = !state.hasZ;
  $('cMp').parentElement.style.display = $('cTp').parentElement.style.display = state.mode === 2 ? 'grid' : 'none';
}
$('mode').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.mode = +b.dataset.m;
  state.dom = null;
  updateControls();
  draw();
});
$('hasP').addEventListener('change', e => {
  state.hasP = e.target.checked;
  state.dom = null;
  updateControls();
  draw();
});
$('hasZ').addEventListener('change', e => {
  state.hasZ = e.target.checked;
  state.dom = null;
  updateControls();
  draw();
});
$('dec').addEventListener('change', e => {
  state.dec = e.target.checked;
  draw();
});
for (const [k, c, n] of [
  ['Mp', 'cMp', 'sMp'],
  ['Tp', 'cTp', 'sTp'],
  ['Ts', 'cTs', 'sTs'],
  ['Tr', 'cTr', 'sTr']
]) {
  $(c).checked = state.spec[k][0];
  $(n).value = state.spec[k][1];
  $(c).addEventListener('change', e => {
    state.spec[k][0] = e.target.checked;
    state.dom = null;
    draw();
  });
  $(n).addEventListener('change', e => {
    const v = parseFloat(e.target.value);
    if (v > 0) {
      state.spec[k][1] = v;
      state.dom = null;
      draw();
    } else e.target.value = state.spec[k][1];
  });
}
// drag on the s-plane

/** Pole or zero at a point: {d: distance, k: 'main', 'p' or 'z', i: index}, or null. */
function draggableAt(px, py) {
  if (!planeScale) return null;
  const M = model();
  let best = null;
  M.poles.forEach(([re, im], i) => {
    const d = Math.hypot(planeScale.X(re) - px, planeScale.Y(im) - py);
    if (d < 14 && (!best || d < best.d)) {
      let k = 'main';
      if (state.hasP && i === M.poles.length - 1) k = 'p';
      best = { d, k, i, lower: im < 0 };
    }
  });
  for (const [re, im] of M.zeros) {
    const d = Math.hypot(planeScale.X(re) - px, planeScale.Y(im) - py);
    if (d < 14 && (!best || d < best.d)) best = { d, k: 'z' };
  }
  return best;
}
const planeCanvas = $('cs');
keepScrollUnless(planeCanvas, draggableAt);
$('lock').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.lock = b.dataset.l;
  for (const c of $('lock').children) c.setAttribute('aria-pressed', c === b);
  draw();
});
planeCanvas.addEventListener('pointerdown', e => {
  const r = planeCanvas.getBoundingClientRect(),
    h = draggableAt(e.clientX - r.left, e.clientY - r.top);
  if (h) {
    drag = h;
    if (h.k === 'main' && state.mode === 2 && state.xi >= 1) {
      const M = model();
      drag.real = true;
      drag.q = -M.poles[1 - h.i][0];
    }
    if (h.k === 'main' && state.mode === 2 && state.xi < 1 && state.lock !== 'free') {
      drag.lk = state.lock;
      drag.s0 = state.xi * state.wn;
      drag.xi0 = state.xi;
      drag.wn0 = state.wn;
      drag.wd0 = state.wn * Math.sqrt(1 - state.xi * state.xi);
    }
    planeCanvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  }
});
planeCanvas.addEventListener('pointermove', e => {
  const r = planeCanvas.getBoundingClientRect(),
    px = e.clientX - r.left,
    py = e.clientY - r.top;
  if (!drag) {
    const h = draggableAt(px, py);
    planeCanvas.style.cursor = h ? 'grab' : 'default';
    return;
  }
  const re = Math.min(-1e-3, (px - planeScale.cx) / planeScale.sc),
    im = Math.abs((planeScale.cy - py) / planeScale.sc),
    reAny = (px - planeScale.cx) / planeScale.sc;
  if (drag.k === 'p') setPole(Math.max(0.01, -re));
  else if (drag.k === 'z') {
    let z = -reAny;
    if (Math.abs(z) < 0.05) z = 0.05 * Math.sign(z || 1);
    setZero(z);
  } else if (state.mode === 1) setTimeConstant(1 / Math.max(0.01, -re));
  else if (drag.lk) {
    const s = -re,
      wd = Math.max(0.02, im); // drag restricted to the guide
    if (drag.lk === 'sig') {
      const wn = Math.hypot(drag.s0, wd);
      setNaturalFrequency(wn);
      setDamping(Math.min(0.995, drag.s0 / wn));
    } else if (drag.lk === 'xi') {
      const c = drag.xi0,
        d = Math.sqrt(1 - c * c);
      setNaturalFrequency(Math.max(0.05, s * c + wd * d));
    } else if (drag.lk === 'wd') {
      // σ stops where ξ reaches its limits, so that ωd stays exactly the same
      const sigma = Math.min((drag.wd0 * 0.995) / Math.sqrt(1 - 0.995 ** 2), Math.max(0.005 * drag.wd0, s)),
        wn = Math.hypot(sigma, drag.wd0);
      setNaturalFrequency(wn);
      setDamping(sigma / wn);
    } else {
      const a = Math.atan2(wd, Math.max(-1e9, s));
      setDamping(Math.min(0.995, Math.max(0.005, Math.cos(a))));
    }
  } else {
    const hpx = Math.abs(planeScale.cy - py);
    // real poles: only the dragged one moves; if it is lifted from the axis, the pair becomes complex again
    if (drag.real && hpx > 12) drag.real = false;
    else if (!drag.real && hpx < 6) {
      drag.real = true;
      drag.q = -re;
    }
    if (drag.real) {
      const p = -re,
        q = drag.q,
        wn = Math.sqrt(p * q);
      setNaturalFrequency(wn);
      setDamping(Math.max(1, (p + q) / (2 * wn)));
    } else {
      const s = -re,
        wd = Math.max(0.02, im),
        wn = Math.hypot(s, wd);
      setNaturalFrequency(wn);
      setDamping(Math.min(0.995, s / wn));
    }
  }
  draw();
});
planeCanvas.addEventListener('pointerup', () => {
  if (drag) {
    drag = null;
    state.dom = null;
    draw();
  }
});
planeCanvas.addEventListener('pointercancel', () => {
  if (drag) {
    drag = null;
    state.dom = null;
    draw();
  }
});
window.onLang = () => {
  updateControls();
  draw();
};
applyI18n();
setGain(1);
setTimeConstant(1);
setDamping(0.4);
setNaturalFrequency(2);
setPole(5);
setZero(3);
updateControls();
draw();
redrawOnResize([planeCanvas], draw);

/* @include dom canvas pointer */

// ---------- physical parameters
/** Tank: area A (m²), outflow q = k·√h (m³/min, with h in m) and height H (m). */
const TANK = { A: 2, k: 0.5, H: 5 };

/** Pendulum: mass m (kg), length l (m), gravity g (m/s²) and friction b (N·m·s/rad). */
const PENDULUM = { m: 1, l: 1, g: 9.81, b: 1 };

/**
 * Current state. sys: system ('dep' tank, 'pen' pendulum); h0, dq: initial level (m) and inflow step (%); th0, dT:
 * initial angle (°) and torque step (N·m).
 */
const state = { sys: 'dep', h0: 0.5, dq: 100, th0: 45, dT: 2.5 };

/** Number with d decimals. */
const fixed = (v, d = 2) => {
  const t = Math.abs(v).toFixed(d);
  return (v < 0 && +t !== 0 ? '−' : '') + t;
};

/** Number with about 3 digits. */
const threeDigits = v => {
  const a = Math.abs(v);
  const d = a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3;
  return fixed(v, d);
};

// ---------- integration
/** Integrate dx/dt = f(t, x) with n steps of 4th-order Runge-Kutta. f.clamp, if any, limits the state. */
function rungeKutta(f, x0, dt, n) {
  let x = x0.slice();
  const out = [x.slice()];
  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const k1 = f(t, x),
      k2 = f(
        t + dt / 2,
        x.map((v, j) => v + (dt / 2) * k1[j])
      ),
      k3 = f(
        t + dt / 2,
        x.map((v, j) => v + (dt / 2) * k2[j])
      ),
      k4 = f(
        t + dt,
        x.map((v, j) => v + dt * k3[j])
      );
    x = x.map((v, j) => v + (dt / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    if (f.clamp) x = f.clamp(x);
    out.push(x.slice());
  }
  return out;
}

// ---------- calculation of each system
/** Response of both models of the tank, with its equilibrium points and the data of the linear one. */
function simulateTank() {
  const { A, k, H } = TANK,
    h0 = state.h0,
    q0 = k * Math.sqrt(h0),
    dq = (q0 * state.dq) / 100,
    q1 = q0 + dq;
  const K = (2 * Math.sqrt(h0)) / k,
    tau = (2 * A * Math.sqrt(h0)) / k;
  const h1 = q1 > 0 ? (q1 / k) ** 2 : 0,
    h1L = h0 + K * dq,
    tau1 = h1 > 0 ? (2 * A * Math.sqrt(h1)) / k : tau;
  const ts = Math.max(1, Math.round(tau / 4)),
    dur = ts + Math.min(200, 6 * Math.max(tau, tau1));
  const n = 600,
    dt = dur / n;
  const u = t => (t < ts ? q0 : q1);
  const fn = (t, x) => [(u(t) - k * Math.sqrt(Math.max(0, x[0]))) / A];
  fn.clamp = x => [Math.min(H, Math.max(0, x[0]))];
  const fl = (t, x) => [(u(t) - q0 - (k / (2 * Math.sqrt(h0))) * (x[0] - h0)) / A];
  const yn = rungeKutta(fn, [h0], dt, n),
    yl = rungeKutta(fl, [h0], dt, n);
  const T = [],
    NL = [],
    LI = [];
  for (let i = 0; i <= n; i++) {
    T.push(i * dt);
    NL.push(yn[i][0]);
    LI.push(yl[i][0]);
  }
  return {
    T,
    NL,
    LI,
    ts,
    y0: h0,
    yf: Math.min(h1, H),
    yfL: h1L,
    over: h1 > H,
    empty: q1 <= 0,
    K,
    tau,
    q0,
    dq,
    q1,
    h1,
    unit: 'm',
    ylab: 'h (m)',
    tu: 'min'
  };
}

/** The same for the pendulum. */
function simulatePendulum() {
  const { m, l, g, b } = PENDULUM,
    mgl = m * g * l,
    J = m * l * l,
    th0 = (state.th0 * Math.PI) / 180,
    T0 = mgl * Math.sin(th0),
    dT = state.dT,
    T1 = T0 + dT;
  const c = mgl * Math.cos(th0),
    stable = c > 1e-9;
  const K = 1 / c,
    wn = Math.sqrt(Math.abs(c) / J),
    xi = b / (2 * J * wn);
  const ts = 1,
    dur = ts + 12,
    n = 1500,
    dt = dur / n;
  const u = t => (t < ts ? T0 : T1);
  const fn = (t, x) => [x[1], (u(t) - b * x[1] - mgl * Math.sin(x[0])) / J];
  const fl = (t, x) => [x[1], (u(t) - T0 - b * x[1] - c * (x[0] - th0)) / J];
  const yn = rungeKutta(fn, [th0, 0], dt, n),
    yl = rungeKutta(fl, [th0, 0], dt, n);
  const D = 180 / Math.PI,
    T = [],
    NL = [],
    LI = [];
  for (let i = 0; i <= n; i++) {
    T.push(i * dt);
    NL.push(yn[i][0] * D);
    LI.push(yl[i][0] * D);
  }
  let yf = NaN;
  const noeq = Math.abs(T1) > mgl;
  if (stable && !noeq) yf = Math.asin(T1 / mgl) * D;
  // beyond the unstable equilibrium the pendulum does not come back to the final equilibrium
  const top = (T1 < 0 ? -180 : 180) - yf,
    escapes = stable && !noeq && NL.some(v => (T1 < 0 ? v < top : v > top));
  if (escapes) yf = NaN;
  return {
    T,
    NL,
    LI,
    ts,
    y0: state.th0,
    yf,
    yfL: state.th0 + K * dT * D,
    stable,
    noeq,
    escapes,
    top,
    K,
    wn,
    xi,
    T0,
    T1,
    c,
    unit: '°',
    ylab: 'θ (°)',
    tu: 's'
  };
}

// ---------- drawing
/** Axes of a plot, clipped to the plotting area; call done() at the end. */
function drawAxes(cv, x0, x1, y0, y1, xlab, ylab) {
  const [x, W, H] = prepareCanvas(cv);
  const L = 52,
    R = 12,
    T = 8,
    B = 28;
  const X = v => L + ((v - x0) / (x1 - x0)) * (W - L - R),
    Y = v => T + ((y1 - v) / (y1 - y0)) * (H - T - B);
  x.font = '12px Geist,system-ui,sans-serif';
  const line = cssColor('--line'),
    mute = cssColor('--mute');
  const sx = niceStep((x1 - x0) / 8),
    sy = niceStep((y1 - y0) / 6);
  for (let v = Math.ceil(x0 / sx) * sx; v <= x1 + 1e-9; v += sx) {
    x.strokeStyle = line;
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(X(v), T);
    x.lineTo(X(v), H - B);
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'center';
    x.fillText(+v.toFixed(6), X(v), H - B + 15);
  }
  for (let v = Math.ceil(y0 / sy) * sy; v <= y1 + 1e-9; v += sy) {
    x.strokeStyle = line;
    x.beginPath();
    x.moveTo(L, Y(v));
    x.lineTo(W - R, Y(v));
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(+v.toFixed(6), L - 5, Y(v) + 4);
  }
  x.save();
  x.translate(13, (T + H - B) / 2);
  x.rotate(-Math.PI / 2);
  x.textAlign = 'center';
  x.fillStyle = mute;
  x.fillText(ylab, 0, 0);
  x.restore();
  x.textAlign = 'right';
  x.fillStyle = mute;
  x.fillText(xlab, W - R, H - 2);
  x.save();
  x.beginPath();
  x.rect(L, T, W - L - R, H - T - B);
  x.clip();
  return { x, X, Y, W, H, L, R, T, B, x0, x1, y0, y1, done: () => x.restore() };
}

/** Draw a curve given by xs and ys. */
function drawLine(f, xs, ys, c, w, dash) {
  const x = f.x;
  x.strokeStyle = c;
  x.lineWidth = w;
  x.setLineDash(dash || []);
  x.beginPath();
  let st = false;
  xs.forEach((v, i) => {
    const yv = ys[i];
    if (!Number.isFinite(yv)) {
      st = false;
      return;
    }
    const px = f.X(v),
      py = f.Y(yv);
    st ? x.lineTo(px, py) : x.moveTo(px, py);
    st = true;
  });
  x.stroke();
  x.setLineDash([]);
}

/** Draw a point, filled or hollow. */
function drawPoint(f, a, b, c, r = 5, fill = true) {
  const x = f.x;
  x.beginPath();
  x.arc(f.X(a), f.Y(b), r, 0, 7);
  if (fill) {
    x.fillStyle = c;
    x.fill();
  } else {
    x.fillStyle = cssColor('--card');
    x.fill();
    x.strokeStyle = c;
    x.lineWidth = 2;
    x.stroke();
  }
}
let lastResult = null,
  frameIndex = null,
  playing = false;

/** Recalculate and redraw everything. */
function draw() {
  const D = state.sys === 'dep' ? simulateTank() : simulatePendulum();
  lastResult = D;
  if (!playing && !paused) frameIndex = null;
  const cB = cssColor('--cB'),
    acc = cssColor('--acc'),
    gry = cssColor('--cG'),
    ink = cssColor('--ink');
  $('tst').textContent = D.ts;
  $('tu').textContent = D.tu;
  // time response
  let lo = Math.min(...D.NL, D.y0),
    hi = Math.max(...D.NL, D.y0);
  for (const v of D.LI) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  if (state.sys === 'pen') {
    lo = Math.max(lo, D.y0 - 420);
    hi = Math.min(hi, D.y0 + 420);
  } else {
    lo = Math.max(lo, -1);
    hi = Math.min(hi, TANK.H + 1.5);
  }
  const sp = Math.max(hi - lo, state.sys === 'dep' ? 0.2 : 2);
  lo -= 0.08 * sp;
  hi += 0.08 * sp;
  let f = drawAxes($('c1'), 0, D.T[D.T.length - 1], lo, hi, 't (' + D.tu + ')', D.ylab);
  drawLine(f, [0, D.T[D.T.length - 1]], [D.y0, D.y0], gry, 1.2, [2, 4]);
  if (state.sys === 'dep') {
    drawLine(f, [0, D.T[D.T.length - 1]], [TANK.H, TANK.H], ink, 1, [6, 4]);
    drawLine(f, [0, D.T[D.T.length - 1]], [0, 0], ink, 1, [6, 4]);
  }
  drawLine(f, D.T, D.NL, cB, 2.2);
  drawLine(
    f,
    D.T,
    D.LI.map(v => Math.max(lo - 1e3, Math.min(hi + 1e3, v))),
    acc,
    2,
    [7, 4]
  );
  if (frameIndex !== null) {
    const tt = D.T[frameIndex];
    drawLine(f, [tt, tt], [lo - 10, hi + 10], ink, 1.2, [3, 3]);
    drawPoint(f, tt, D.NL[frameIndex], cB, 4.5);
    if (D.LI[frameIndex] > lo && D.LI[frameIndex] < hi) drawPoint(f, tt, D.LI[frameIndex], acc, 4.5);
  }
  f.done();
  if (state.sys === 'dep') {
    const x = f.x;
    x.fillStyle = cssColor('--mute');
    x.textAlign = 'left';
    x.font = '11.5px Geist,system-ui,sans-serif';
    if (TANK.H < hi) x.fillText(tr('rim'), f.L + 6, f.Y(TANK.H) - 4);
    if (0 > lo) x.fillText(tr('bottom'), f.L + 6, f.Y(0) - 4);
  }
  // static characteristic
  if (state.sys === 'dep') {
    const { k, H } = TANK,
      HX = 6,
      hs = [],
      qs = [];
    for (let i = 0; i <= 240; i++) {
      const h = (HX * i) / 240;
      hs.push(h);
      qs.push(k * Math.sqrt(h));
    }
    const ymax = k * Math.sqrt(HX) * 1.05,
      ymin = -0.03;
    f = drawAxes($('c2'), 0, HX, ymin, ymax, 'h (m)', 'q (m³/min)');
    drawLine(f, [H, H], [ymin - 1, ymax + 1], ink, 1.2, [6, 4]);
    {
      const x = f.x;
      x.fillStyle = cssColor('--mute');
      x.textAlign = 'right';
      x.font = '11.5px Geist,system-ui,sans-serif';
      x.fillText(tr('rim'), f.X(H) - 5, f.Y(0.03));
    }
    const sl = k / (2 * Math.sqrt(state.h0));
    drawLine(f, [0, HX], [D.q0 - sl * state.h0, D.q0 + sl * (HX - state.h0)], acc, 2, [7, 4]);
    drawLine(f, hs, qs, cB, 2.2);
    drawLine(f, [0, HX], [D.q1, D.q1], gry, 1.2, [2, 4]);
    drawPoint(f, state.h0, D.q0, ink, drag.k === 'p0' ? 7 : 5.5);
    if (!D.empty && D.h1 <= HX) drawPoint(f, D.h1, D.q1, cB, 5.5, false);
    drawPoint(f, D.yfL, D.q1, acc, 5.5, false);
    f.done();
    staticAxes = f;
    handles.p0 = [f.X(state.h0), f.Y(D.q0)];
    drawStepLabel(f, D.q1, `Δq = ${state.dq > 0 ? '+' : ''}${+state.dq.toFixed(1)} % ↕`);
    $('h2c').textContent = tr('h2dep');
    $('leg2').innerHTML =
      `<span><span class="sw" style="border-color:var(--cB)"></span>q = k·√h</span><span><span class="sw" style="border-color:var(--acc);border-top-style:dashed"></span><em style="font-style:normal">${tr('tanH')}</em></span><span><span class="sw" style="border-color:var(--cG);border-top-style:dotted"></span>${tr('inQ')}</span><span><span class="dot" style="background:var(--ink)"></span>${tr('eq0')}</span><span><span class="dot" style="border:2px solid var(--cB)"></span><span class="dot" style="border:2px solid var(--acc)"></span>${tr('eqF')}</span>`;
  } else {
    const { m, g, l } = PENDULUM,
      mgl = m * g * l,
      ths = [],
      Ts = [];
    for (let i = 0; i <= 260; i++) {
      const t = -10 + (130 * i) / 260;
      ths.push(t);
      Ts.push(mgl * Math.sin((t * Math.PI) / 180));
    }
    const ymin = Math.min(-1, D.T1) - 0.5,
      ymax = Math.max(mgl, D.T1) + 1;
    f = drawAxes($('c2'), -10, 120, ymin, ymax, 'θ (°)', 'T (N·m)');
    const D2 = Math.PI / 180,
      sl = D.c * D2;
    drawLine(f, [-10, 120], [D.T0 + sl * (-10 - state.th0), D.T0 + sl * (120 - state.th0)], acc, 2, [7, 4]);
    drawLine(f, ths, Ts, cB, 2.2);
    drawLine(f, [-10, 120], [D.T1, D.T1], gry, 1.2, [2, 4]);
    drawPoint(f, state.th0, D.T0, ink, drag.k === 'p0' ? 7 : 5.5);
    if (Number.isFinite(D.yf)) drawPoint(f, D.yf, D.T1, cB, 5.5, false);
    if (D.stable && D.yfL > -10 && D.yfL < 120) drawPoint(f, D.yfL, D.T1, acc, 5.5, false);
    f.done();
    staticAxes = f;
    handles.p0 = [f.X(state.th0), f.Y(D.T0)];
    drawStepLabel(
      f,
      D.T1,
      `ΔT = ${state.dT > 0 ? '+' : state.dT < 0 ? '−' : ''}${Math.abs(state.dT).toFixed(2)} N·m ↕`
    );
    $('h2c').textContent = tr('h2pen');
    $('leg2').innerHTML =
      `<span><span class="sw" style="border-color:var(--cB)"></span>${tr('sinF')}</span><span><span class="sw" style="border-color:var(--acc);border-top-style:dashed"></span><em style="font-style:normal">${tr('tanT')}</em></span><span><span class="sw" style="border-color:var(--cG);border-top-style:dotted"></span>${tr('inT')}</span><span><span class="dot" style="background:var(--ink)"></span>${tr('eq0')}</span><span><span class="dot" style="border:2px solid var(--cB)"></span><span class="dot" style="border:2px solid var(--acc)"></span>${tr('eqF')}</span>`;
  }
  updateResults(D);
  drawSketch();
}

/** Linear model and comparison of the final values. */
function updateResults(D) {
  let h = '';
  if (state.sys === 'dep') {
    h = `G(s) = Δh(s)/Δq<sub>e</sub>(s) = K/(τs + 1)<br>K = 2√h<sub>0</sub>/k = <b>${threeDigits(D.K)}</b> min/m²<br>τ = 2A√h<sub>0</sub>/k = <b>${threeDigits(D.tau)}</b> min`;
    const dn = D.yf - D.y0,
      dl = D.yfL - D.y0;
    h += `<br><br>${tr('varH')}<br>${tr('nl')}: <b>${fixed(dn)}</b> m · ${tr('lin')}: <b>${fixed(dl)}</b> m`;
    if (D.empty) h += `<div class="warn">${tr('wEmpty')}</div>`;
    else if (D.over) h += `<div class="warn">${tr('wOver')}${fixed(D.h1)} m.</div>`;
    else if (Math.abs(dn) > 1e-9) h += `<br>${tr('errL')}: <b>${fixed((100 * (dl - dn)) / Math.abs(dn), 1)} %</b>`;
  } else {
    h = tr('gPen');
    if (D.stable) {
      h += ` = K·ω<sub>n</sub>²/(s² + 2ξω<sub>n</sub>s + ω<sub>n</sub>²)<br>K = 1/(m·g·l·cos θ<sub>0</sub>) = <b>${threeDigits(D.K)}</b> rad/(N·m) = <b>${threeDigits((D.K * 180) / Math.PI)}</b> °/(N·m)<br>ω<sub>n</sub> = √(g·cos θ<sub>0</sub>/l) = <b>${threeDigits(D.wn)}</b> rad/s · ξ = b/(2·m·l²·ω<sub>n</sub>) = <b>${threeDigits(D.xi)}</b>`;
      const dn = D.yf - D.y0,
        dl = D.yfL - D.y0;
      if (D.noeq)
        h += `<div class="warn">${tr('wNoEq')}${threeDigits(PENDULUM.m * PENDULUM.g * PENDULUM.l)}${tr('wNoEq2')}</div>`;
      else if (D.escapes)
        h += `<div class="warn">${tr('wEsc').replace('{th}', fixed(D.top, 1))}</div>`;
      else
        h +=
          `<br><br>${tr('varT')}<br>${tr('nl')}: <b>${fixed(dn, 1)}°</b> · ${tr('lin')}: <b>${fixed(dl, 1)}°</b>` +
          (Math.abs(dn) > 1e-6 ? `<br>${tr('errL')}: <b>${fixed((100 * (dl - dn)) / Math.abs(dn), 1)} %</b>` : '');
    } else
      h += `<br>m·g·l·cos θ<sub>0</sub> = <b>${threeDigits(D.c)}</b> N·m/rad ≤ 0<div class="warn">${Math.abs(D.c) < 1e-6 ? tr('w90') : tr('wUnst')}</div>`;
  }
  $('res').innerHTML = h;
}

// ---------- sketch
/** Draw an arrow. */
function drawArrow(x, x0, y0, x1, y1, c, w) {
  x.strokeStyle = c;
  x.fillStyle = c;
  x.lineWidth = w;
  x.beginPath();
  x.moveTo(x0, y0);
  x.lineTo(x1, y1);
  x.stroke();
  const a = Math.atan2(y1 - y0, x1 - x0),
    h = 6 + w;
  x.beginPath();
  x.moveTo(x1, y1);
  x.lineTo(x1 - h * Math.cos(a - 0.45), y1 - h * Math.sin(a - 0.45));
  x.lineTo(x1 - h * Math.cos(a + 0.45), y1 - h * Math.sin(a + 0.45));
  x.closePath();
  x.fill();
}

/** Animated sketch of the system, with the linear model as a dashed «ghost». */
function drawSketch() {
  const D = lastResult;
  if (!D) return;
  const [x, W, H] = prepareCanvas($('c3'));
  const i = frameIndex === null ? D.T.length - 1 : frameIndex,
    t = D.T[i],
    yn = D.NL[i],
    yl = D.LI[i],
    ink = cssColor('--ink'),
    mute = cssColor('--mute'),
    cB = cssColor('--cB'),
    acc = cssColor('--acc');
  x.font = '12px Geist,system-ui,sans-serif';
  if (state.sys === 'dep') {
    const Hm = TANK.H,
      tw = Math.min(W * 0.36, 130),
      th = H - 58,
      tx = 34,
      ty = 36,
      Y = h => ty + th * (1 - h / Hm);
    const q = t < D.ts ? D.q0 : D.q1;
    // water
    const hv = Math.max(0, Math.min(Hm, yn));
    x.fillStyle = cB;
    x.globalAlpha = 0.35;
    x.fillRect(tx, Y(hv), tw, ty + th - Y(hv));
    x.globalAlpha = 1;
    x.strokeStyle = cB;
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(tx, Y(hv));
    x.lineTo(tx + tw, Y(hv));
    x.stroke();
    // ghost of the linear model
    const hl = Math.max(-0.3, Math.min(Hm + 0.3, yl));
    x.strokeStyle = acc;
    x.lineWidth = 2;
    x.setLineDash([6, 4]);
    x.beginPath();
    x.moveTo(tx - 8, Y(hl));
    x.lineTo(tx + tw + 8, Y(hl));
    x.stroke();
    x.setLineDash([]);
    // h0
    x.strokeStyle = mute;
    x.lineWidth = 1;
    x.setLineDash([2, 3]);
    x.beginPath();
    x.moveTo(tx - 14, Y(state.h0));
    x.lineTo(tx + tw, Y(state.h0));
    x.stroke();
    x.setLineDash([]);
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText('h₀', tx - 16, Y(state.h0) + 4);
    // tank
    x.strokeStyle = ink;
    x.lineWidth = 2.5;
    x.beginPath();
    x.moveTo(tx, ty);
    x.lineTo(tx, ty + th);
    x.lineTo(tx + tw, ty + th);
    x.lineTo(tx + tw, ty);
    x.stroke();
    // inflow and outflow
    const wq = Math.max(1, Math.min(10, 2 + (8 * Math.max(0, q)) / 1.2));
    if (q > 0) drawArrow(x, tx - 30, ty - 10, tx + tw * 0.35, ty - 10, cB, wq * 0.6);
    x.fillStyle = mute;
    x.textAlign = 'left';
    x.fillText(`qₑ = ${fixed(Math.max(0, q), 3)} m³/min`, 4, 14);
    const qo = TANK.k * Math.sqrt(Math.max(0, yn));
    if (qo > 1e-3)
      drawArrow(
        x,
        tx + tw,
        ty + th - 6,
        tx + tw + 40,
        ty + th - 6,
        cB,
        Math.max(1, Math.min(10, 2 + (8 * qo) / 1.2)) * 0.6
      );
    x.fillStyle = mute;
    x.textAlign = 'left';
    x.fillText(`q = ${fixed(qo, 3)}`, tx + tw + 8, ty + th + 16);
    x.fillStyle = ink;
    x.textAlign = 'left';
    x.fillText(`h = ${fixed(yn, 2)} m`, tx + tw + 12, Math.max(30, Y(hv) - 6));
    x.fillStyle = acc;
    x.fillText(`${tr('lin')}: ${fixed(yl, 2)} m`, tx + tw + 12, Math.min(H - 22, Y(hl) + 16));
    x.fillStyle = mute;
    x.textAlign = 'left';
    x.fillText(`t = ${fixed(t, 1)} min`, 4, H - 2);
  } else {
    const r = Math.min(W * 0.4, (H - 50) * 0.46),
      cx = W / 2,
      cy = H / 2 + 4;
    const tip = th => {
      const a = (th * Math.PI) / 180;
      return [cx + r * Math.sin(a), cy + r * Math.cos(a)];
    };
    x.strokeStyle = mute;
    x.lineWidth = 1;
    x.setLineDash([2, 3]);
    x.beginPath();
    x.moveTo(cx, cy);
    x.lineTo(cx, cy + r + 12);
    x.stroke();
    const p0 = tip(state.th0);
    x.beginPath();
    x.moveTo(cx, cy);
    x.lineTo(p0[0], p0[1]);
    x.stroke();
    x.setLineDash([]);
    // ghost of the linear model
    const pl = tip(yl);
    x.globalAlpha = 0.8;
    x.strokeStyle = acc;
    x.lineWidth = 2.5;
    x.setLineDash([6, 4]);
    x.beginPath();
    x.moveTo(cx, cy);
    x.lineTo(pl[0], pl[1]);
    x.stroke();
    x.setLineDash([]);
    x.beginPath();
    x.arc(pl[0], pl[1], 9, 0, 7);
    x.stroke();
    x.globalAlpha = 1;
    // nonlinear pendulum
    const pn = tip(yn);
    x.strokeStyle = ink;
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(cx, cy);
    x.lineTo(pn[0], pn[1]);
    x.stroke();
    x.fillStyle = cB;
    x.beginPath();
    x.arc(pn[0], pn[1], 10, 0, 7);
    x.fill();
    x.fillStyle = ink;
    x.beginPath();
    x.arc(cx, cy, 4, 0, 7);
    x.fill();
    // angle
    const yw = ((((yn + 180) % 360) + 360) % 360) - 180,
      a1 = Math.PI / 2,
      a2 = Math.PI / 2 - (yw * Math.PI) / 180;
    x.strokeStyle = cB;
    x.lineWidth = 1.5;
    x.beginPath();
    x.arc(cx, cy, r * 0.3, Math.min(a1, a2), Math.max(a1, a2));
    x.stroke();
    // applied torque
    const T = t < D.ts ? D.T0 : D.T1;
    if (Math.abs(T) > 0.05) {
      const rr = Math.max(14, r * 0.22),
        sg = Math.sign(T);
      x.strokeStyle = ink;
      x.lineWidth = 2;
      x.beginPath();
      const s0 = -Math.PI * 0.9,
        s1 = -Math.PI * 0.1;
      x.arc(cx, cy, rr, s0, s1);
      x.stroke();
      const ea = sg > 0 ? s0 : s1,
        ex = cx + rr * Math.cos(ea),
        ey = cy + rr * Math.sin(ea),
        d = sg > 0 ? 1 : -1;
      x.fillStyle = ink;
      x.beginPath();
      x.moveTo(ex - d * 5, ey + 6);
      x.lineTo(ex + d * 5, ey + 2);
      x.lineTo(ex - d * 3, ey - 5);
      x.closePath();
      x.fill();
    }
    x.font = '12px Geist,system-ui,sans-serif';
    x.textAlign = 'left';
    x.fillStyle = ink;
    x.fillText(`θ = ${fixed(yn, 1)}°`, 4, 16);
    x.fillStyle = acc;
    x.fillText(`${tr('lin')}: ${Math.abs(yl) < 1e4 ? fixed(yl, 1) + '°' : tr('diverge')}`, 4, 32);
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(`T = ${fixed(T, 2)} N·m`, W - 4, 16);
    x.textAlign = 'left';
    x.fillText(`t = ${fixed(t, 1)} s`, 4, H - 4);
  }
}
let lastTime = 0,
  paused = false;
function nextFrame(now) {
  if (!playing) return;
  const n = lastResult.T.length - 1,
    dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  frameIndex = Math.min(n, frameIndex + Math.max(1, Math.round((dt * n) / 7)));
  draw();
  if (frameIndex >= n) {
    playing = false;
    paused = false;
    $('play').textContent = tr('play');
    return;
  }
  requestAnimationFrame(nextFrame);
}
$('play').addEventListener('click', () => {
  if (playing) {
    playing = false;
    paused = true;
    $('play').textContent = tr('cont');
    return;
  }
  if (!paused || frameIndex === null) frameIndex = 0;
  playing = true;
  paused = false;
  $('play').textContent = tr('pause');
  lastTime = performance.now();
  requestAnimationFrame(nextFrame);
});

/** Stop the animation. */
function stopAnimation() {
  playing = false;
  paused = false;
  $('play').textContent = tr('play');
}

// ---------- drag on the static characteristic: initial equilibrium (along the curve) and step (label of the line)
let staticAxes = null;
/** Positions of the draggable elements in the last drawing, in canvas pixels. */
const handles = { p0: null, st: null };
/** Drag in progress: k is the element being dragged (null if none) and the other fields, its initial data. */
const drag = { k: null };

/** Draggable label of the step, at the end of its line. */
function drawStepLabel(f, yv, txt) {
  const x = f.x,
    c = cssColor('--ink');
  x.font = '600 12px Geist,system-ui,sans-serif';
  const w = x.measureText(txt).width + 12,
    h = 20,
    bx = f.W - f.R - w - 4;
  let by = f.Y(yv) - h - 3;
  by = Math.max(f.T + 1, Math.min(f.H - f.B - h - 1, by));
  x.fillStyle = cssColor('--card');
  x.globalAlpha = 0.92;
  x.fillRect(bx, by, w, h);
  x.globalAlpha = 1;
  x.strokeStyle = drag.k === 'st' ? cssColor('--acc') : c;
  x.lineWidth = 1;
  x.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
  x.fillStyle = c;
  x.textAlign = 'left';
  x.fillText(txt, bx + 6, by + 14.5);
  handles.st = [bx, by, w, h];
}

/** Draggable element at a point: 'p0' (initial equilibrium), 'st' (step label) or null. */
function draggableAt(px, py) {
  const p = handles.p0,
    b = handles.st;
  if (p && Math.hypot(px - p[0], py - p[1]) < 14) return 'p0';
  if (b && px >= b[0] - 5 && px <= b[0] + b[2] + 5 && py >= b[1] - 5 && py <= b[1] + b[3] + 5) return 'st';
  return null;
}

/** Change the operating point (i = 0) or the step (i = 1), with its controls. */
function setValue(i, v) {
  const el = $('n' + i),
    key = el.dataset.k;
  v = Math.min(+el.max, Math.max(+el.min, v));
  v = +v.toFixed(2);
  if (v === state[key]) return;
  state[key] = v;
  el.value = v;
  $('r' + i).value = v;
  updateInfo();
  draw();
}
{
  const cv = $('c2');
  keepScrollUnless(cv, draggableAt);
  cv.addEventListener('pointerdown', e => {
    const [px, py] = canvasPoint(cv, e),
      k = draggableAt(px, py);
    if (!k || !staticAxes) return;
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    stopAnimation();
    drag.k = k;
    drag.py = py;
    drag.v0 = state.sys === 'dep' ? state.dq : state.dT;
    drag.ppu = (staticAxes.H - staticAxes.T - staticAxes.B) / (staticAxes.y1 - staticAxes.y0);
    drag.q0 = TANK.k * Math.sqrt(state.h0);
    draw();
  });
  cv.addEventListener('pointermove', e => {
    const [px, py] = canvasPoint(cv, e);
    if (drag.k) {
      const f = staticAxes;
      if (drag.k === 'p0') {
        const v = f.x0 + ((px - f.L) / (f.W - f.L - f.R)) * (f.x1 - f.x0);
        if (state.sys === 'dep') setValue(0, Math.round(v / 0.05) * 0.05);
        else setValue(0, Math.round(v));
      } else {
        const d = (drag.py - py) / drag.ppu;
        if (state.sys === 'dep') setValue(1, Math.round(drag.v0 + (d / drag.q0) * 100));
        else setValue(1, Math.round((drag.v0 + d) / 0.05) * 0.05);
      }
      return;
    }
    const k = draggableAt(px, py);
    cv.style.cursor = k === 'p0' ? 'ew-resize' : k === 'st' ? 'ns-resize' : '';
  });
  const end = () => {
    if (drag.k) {
      drag.k = null;
      draw();
    }
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
}

// ---------- controls
/** Prepare the controls and texts for the selected system. */
function setupSystem() {
  const d = state.sys === 'dep';
  $('eq').innerHTML = d
    ? `<span class="lab">${tr('nlDep')}</span>A·dh/dt = q<sub>e</sub> − k·√h
    <span class="lab">${tr('linH')}</span>A·dΔh/dt = Δq<sub>e</sub> − (k/(2√h<sub>0</sub>))·Δh`
    : `<span class="lab">${tr('nlPen')}</span>${tr('eqPen')}
    <span class="lab">${tr('linT')}</span>m·l²·d²Δθ/dt² + b·dΔθ/dt + m·g·l·cos θ<sub>0</sub>·Δθ = ΔT`;
  const cfg = d
    ? [
        ['h<sub>0</sub> (m)', 0.2, 4, 0.05, 'h0'],
        [tr('stepQ'), -90, 150, 1, 'dq']
      ]
    : [
        ['θ<sub>0</sub> (°)', 0, 120, 1, 'th0'],
        [tr('stepT'), -5, 5, 0.05, 'dT']
      ];
  cfg.forEach(([lab, a, b, st, key], i) => {
    $('l' + i).innerHTML = lab;
    for (const el of [$('r' + i), $('n' + i)]) {
      el.min = a;
      el.max = b;
      el.step = st;
      el.value = state[key];
    }
    $('r' + i).dataset.k = key;
    $('n' + i).dataset.k = key;
  });
  for (const b of $('sys').children) b.setAttribute('aria-pressed', b.dataset.s === state.sys);
  limitInflowStep();
  draw();
  updateInfo();
}
function maxInflowStep() {
  return Math.floor((Math.sqrt(TANK.H / state.h0) - 1) * 100);
}
function limitInflowStep() {
  return;
  const m = maxInflowStep();
  for (const el of [$('r1'), $('n1')]) el.max = m;
  if (state.dq > m) {
    state.dq = m;
    $('r1').value = m;
    $('n1').value = m;
  }
}

/** Text with the equilibrium. */
function updateInfo() {
  if (state.sys === 'dep') {
    const q0 = TANK.k * Math.sqrt(state.h0);
    $('inf').innerHTML = `${tr('infQ')}${threeDigits(q0)}${tr('infQ2')}${fixed((q0 * state.dq) / 100, 3)} m³/min.`;
  } else {
    const T0 = PENDULUM.m * PENDULUM.g * PENDULUM.l * Math.sin((state.th0 * Math.PI) / 180);
    $('inf').innerHTML = `${tr('infT')}${threeDigits(T0)} N·m.`;
  }
}
for (const i of [0, 1]) {
  $('r' + i).addEventListener('input', e => {
    stopAnimation();
    state[e.target.dataset.k] = +e.target.value;
    $('n' + i).value = e.target.value;
    limitInflowStep();
    updateInfo();
    draw();
  });
  $('n' + i).addEventListener('change', e => {
    stopAnimation();
    let v = parseFloat(e.target.value);
    const el = e.target;
    if (!Number.isFinite(v)) {
      el.value = state[el.dataset.k];
      return;
    }
    v = Math.min(+el.max, Math.max(+el.min, v));
    el.value = v;
    state[el.dataset.k] = v;
    $('r' + i).value = v;
    limitInflowStep();
    updateInfo();
    draw();
  });
}
$('sys').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  stopAnimation();
  state.sys = b.dataset.s;
  setupSystem();
});
applyI18n();
window.onLang = () => {
  if (!playing) $('play').textContent = paused ? tr('cont') : tr('play');
  else $('play').textContent = tr('pause');
  setupSystem();
};
setupSystem();
redrawOnResize([$('c1')], draw);

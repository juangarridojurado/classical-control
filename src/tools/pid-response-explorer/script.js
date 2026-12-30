/* @include dom examples canvas pointer random polynomial transfer-function plant process loop time-plot */

/** Examples: [key, G(s), dead time, time unit, KP, TI]. */
const EXAMPLES = [
  ['h', '0.8/((6s+1)(2s+1))', 1, 'min', 1.5, 6],
  ['f', '-0.8/((6s+1)(2s+1))', 1, 'min', 1.5, 6],
  ['q', '1/((s+1)(0.5s+1))', 0, 's', 2, 1.2],
  ['i', '0.2/(s(2s+1))', 0, 's', 1.5, 20],
  ['r', '1/(2s+1)', 5, 's', 0.3, 2.5],
  ['o', '1/(s^2+0.4s+1)', 0, 's', 0.3, 1]
];
const INITIAL_OP = 50,
  INITIAL_PV = 50;

/**
 * Current state. G: process {n, d}; Ld: dead time; unit: time unit; ej: example; str: structure ('pid', 'pi_d' or
 * 'i_pd'); K, Ti, Td: controller; noI: no integral action; filt, N: derivative filter; dsp: set-point step; load: load
 * disturbance; tl: its time (fraction of the window); noise: noise amplitude; raw: show the OP before saturation; bp:
 * use the proportional band; wsc: window scale; ref: reference response; W: base window; dt: integration step; ti:
 * time scales of the process.
 */
const state = {
  G: null,
  gtxt: '',
  Ld: 1,
  unit: 'min',
  ej: 'h',
  str: 'pid',
  K: 1.5,
  Ti: 6,
  noI: false,
  Td: 0,
  filt: false,
  N: 10,
  dsp: 10,
  load: -10,
  tl: 1 / 3,
  noise: 0,
  raw: true,
  bp: false,
  wsc: 1,
  ref: null,
  W: 120
};
let timeEnd = 120,
  stepTime = 2,
  loadTime = 40;

/** Time window, step and load times and integration step, from the time scales of the process. */
function setTimes() {
  const ti = timeScales(state.G.d);
  let w = 12 * (ti.sumTau + state.Ld);
  if (ti.nint) w *= 6;
  if (!(w > 0)) w = 10;
  state.W = roundUp(w);
  timeEnd = state.W * state.wsc;
  stepTime = timeEnd / 60;
  loadTime = state.tl * timeEnd;
  state.dt = integrationStep(ti);
  state.ti = ti;
}

/** Longest simulation for a process with very different time constants. The fastest ones do not need shorter steps. */
const MAX_BASE_STEPS = 120000;

/** Integration step for a process with the time scales ti: a divisor of the time of the set-point step. */
function integrationStep(ti) {
  return stepTime / Math.ceil(stepTime / Math.max(timeEnd / MAX_BASE_STEPS, Math.min(timeEnd / 3000, 0.05 * ti.minTau)) - 1e-9);
}

/** Longest simulation, in steps: with more, the plots would not follow the pointer in a slow phone. */
const MAX_STEPS = 12000;

/** Modulus of the open loop at a frequency. */
function loopGain(w) {
  const { n, d } = state.G,
    integralTime = state.noI ? Infinity : state.Ti,
    filter = state.filt ? state.N : Infinity;
  return plantGain(n, d, w) * pidGain(w, state.K, integralTime, state.Td, filter);
}

/** Step of the simulation: shorter than state.dt if the loop has fast or very long oscillations. */
function simulationStep() {
  if (state.noise) return state.dt; // always the same, so that the noise does not change with the controller
  return state.dt / stepDivisions(loopGain, timeEnd, state.dt, MAX_STEPS);
}

/**
 * Controller of the loop, with steps dt. It is calculated at the end of each step (atEnd) and after each jump of the
 * set-point or of the load (afterJump), from the output of the process as a deviation from INITIAL_PV; both return the
 * input of the process, also as a deviation. They can be tried with several outputs: accept() keeps the last one.
 *
 * inputs: SP, load and noise, changed by the simulation. now: last values calculated: pv (measured), error, dInput
 * (signal of the derivative action), I and D (integral and derivative actions), slope (derivative action without
 * filter), kick (derivative of a jump without filter, which lasts one step), raw and op (OP before and after saturation).
 */
function makeController(dt) {
  const gain = controllerSign(state.G.n, state.G.d) * state.K,
    weightP = state.str === 'i_pd' ? 0 : 1, // 1 if the proportional action uses the set-point, 0 if not
    weightD = state.str === 'pid' ? 1 : 0, // the same for the derivative action
    hasD = state.Td > 0,
    // derivative with filter: exact response of KP·TD·s/(1 + s·TD/N) to a signal that is linear in each step
    decay = hasD ? Math.exp((-state.N * dt) / state.Td) : 0,
    slopeGain = (gain * state.Td) / dt;
  const inputs = { sp: INITIAL_PV, load: 0, noise: 0 };
  const now = {};
  // accepted values, at the beginning in the steady state
  const last = { I: INITIAL_OP - gain * (weightP - 1) * INITIAL_PV, D: 0, slope: 0, kick: 0 };

  /** Signals calculated from the measurement. */
  const measure = output => {
    now.pv = INITIAL_PV + output + inputs.noise;
    now.error = inputs.sp - now.pv;
    now.dInput = weightD * inputs.sp - now.pv;
  };
  /** OP and input of the process. */
  const processInput = () => {
    now.raw = gain * (weightP * inputs.sp - now.pv) + now.I + now.D + now.kick;
    now.op = Math.min(100, Math.max(0, now.raw));
    return now.op - INITIAL_OP + inputs.load;
  };
  return {
    inputs,
    now,
    atEnd(output) {
      measure(output);
      now.I = state.noI ? last.I : last.I + ((gain * dt) / (2 * state.Ti)) * (last.error + now.error);
      now.slope = slopeGain * (now.dInput - last.dInput);
      if (!hasD) now.D = 0;
      else if (state.filt) now.D = decay * last.D + (1 - decay) * now.slope;
      // without filter, the mean slope of the step is extrapolated to its end, except with noise
      else now.D = state.noise ? now.slope : now.slope + (now.slope - last.slope) / 2;
      now.kick = last.kick;
      return processInput();
    },
    afterJump(output) {
      measure(output);
      const jump = now.dInput - (last.dInput === undefined ? now.dInput : last.dInput);
      now.I = last.I;
      now.slope = last.slope;
      now.D = hasD && state.filt ? last.D + gain * state.N * jump : last.D;
      now.kick = hasD && !state.filt ? slopeGain * jump : 0;
      return processInput();
    },
    accept: () => Object.assign(last, now)
  };
}

/**
 * Response of the loop: rows [t, SP, measured PV, PV, OP, OP before saturation], with a label that describes the case
 * and the indices of the whole window: iae (integral of |SP - PV|, without noise) and tv (sum of |ΔOP|).
 */
function simulate() {
  const dt = simulationStep(),
    process = makeLoopPlant(state.G.n, state.G.d, state.Ld, dt),
    { inputs, now, atEnd, afterJump, accept } = makeController(dt),
    randomNoise = gaussian(seededRandom(12345)),
    steps = Math.round(timeEnd / dt),
    every = Math.max(1, Math.round(steps / 1500)),
    setpointStep = Math.round(stepTime / dt),
    loadStep = Math.round(loadTime / dt);
  const out = [];
  let y = 0, // PV without noise, as a deviation from INITIAL_PV
    iae = 0,
    tv = 0;
  inputs.noise = state.noise * randomNoise();
  afterJump(y);
  accept();
  for (let k = 0; k <= steps; k++) {
    let previousOp = now.op;
    if (k === setpointStep || k === loadStep || now.kick) {
      if (k === setpointStep) inputs.sp += state.dsp;
      if (k === loadStep) inputs.load = state.load;
      y = process.start(afterJump);
      afterJump(y);
      accept();
    }
    tv += Math.abs(now.op - previousOp);
    if (k % every === 0) out.push([k * dt, inputs.sp, now.pv, INITIAL_PV + y, now.op, now.raw]);
    previousOp = now.op;
    const deviation = inputs.sp - INITIAL_PV,
      previousError = Math.abs(deviation - y);
    inputs.noise = state.noise * randomNoise();
    y = process.step(now.op - INITIAL_OP + inputs.load, atEnd);
    atEnd(y);
    accept();
    iae += ((previousError + Math.abs(deviation - y)) / 2) * dt;
    tv += Math.abs(now.op - previousOp);
    if (!Number.isFinite(y) || Math.abs(y) > 1e6) {
      out.push([(k + 1) * dt, inputs.sp, NaN, NaN, now.op, now.raw]);
      break;
    }
  }
  out.label = caseLabel();
  out.iae = Number.isFinite(iae) && Math.abs(y) <= 1e6 ? iae : null;
  out.tv = out.iae === null ? null : tv;
  return out;
}

/** Text that describes the process and the controller. */
function caseLabel() {
  const fx = v => +v.toPrecision(3);
  return `G(s) = ${$('gin').value.trim()}${state.Ld > 0 ? ', L = ' + fx(state.Ld) : ''} · ${state.str === 'pid' ? 'PID' : state.str === 'pi_d' ? 'PI-D' : 'I-PD'}: K<sub>P</sub> = ${fx(state.K)}, T<sub>I</sub> = ${state.noI ? '∞' : fx(state.Ti)}, T<sub>D</sub> = ${fx(state.Td)}${state.Td > 0 && state.filt ? `, N = ${state.N}` : ''}`;
}

/**
 * Overshoot and settling time (±2 % of the step) of the PV without noise after the set-point step. Only the response
 * before the load is used or, without load, the whole response. end: end of that interval.
 */
function stepMetrics(d) {
  const y0 = INITIAL_PV,
    dy = state.dsp;
  if (Math.abs(dy) < 1e-9) return null;
  const end = Math.abs(state.load) < 1e-9 ? timeEnd : loadTime,
    seg = d.filter(q => q[0] >= stepTime && (q[0] < end || end === timeEnd) && Number.isFinite(q[3]));
  if (seg.length < 3) return null;
  let mx = 0;
  for (const q of seg) {
    const v = (q[3] - y0) / dy;
    if (v > mx) mx = v;
  }
  const tol = 0.02;
  let j = -1;
  for (let i = seg.length - 1; i >= 0; i--) {
    if (Math.abs((seg[i][3] - y0) / dy - 1) > tol) {
      j = i;
      break;
    }
  }
  const ok = j < seg.length - 1,
    ts = j < 0 ? 0 : ok ? seg[j + 1][0] - stepTime : null;
  return { Mp: Math.max(0, (mx - 1) * 100), ts, end };
}

// ---------- drawing
/** Axes of a plot of this tool. xlab: with time labels. */
const axes = (cv, y0, y1, ylab, xlab) => timeAxes(cv, y0, y1, ylab, timeEnd, xlab ? state.unit : null);

/** Curves shown in the plots (the check boxes of the legend). */
const visible = { sp: true, pvm: true, pv: true };
let lastData = null;

/** Simulate and redraw both plots. */
function draw() {
  if (!state.G) return;
  $('fast').textContent = isTooFast(loopGain, simulationStep(), state.G.d) ? tr('tooFast') : '';
  const d = (lastData = simulate()),
    R = state.ref,
    sets = R ? [d, R] : [d];
  // automatic ranges
  let lo = 1e9,
    hi = -1e9;
  for (const z of sets)
    for (const q of z) {
      if (!Number.isFinite(q[3])) continue;
      for (const i of [1, 3])
        if (visible[i === 1 ? 'sp' : 'pv'] || i === 3) {
          lo = Math.min(lo, q[i]);
          hi = Math.max(hi, q[i]);
        }
      if (visible.pvm && state.noise > 0) {
        lo = Math.min(lo, q[2]);
        hi = Math.max(hi, q[2]);
      }
    }
  lo = Math.max(-10, lo);
  hi = Math.min(110, hi);
  let sp = Math.max(hi - lo, 10);
  const pad = 0.08 * sp;
  lo -= pad;
  hi += pad;
  const st = niceStep(sp / 6);
  lo = Math.floor(lo / st) * st;
  hi = Math.ceil(hi / st) * st;
  const cB = cssColor('--cB'),
    acc = cssColor('--acc'),
    cS = cssColor('--cS'),
    cG = cssColor('--cG'),
    cR = cssColor('--cR'),
    ink = cssColor('--ink');
  let f = axes($('c1'), lo, hi, tr('yPV'), false);
  if (R) drawCurve(f, R, 3, cR, 2.2);
  if (visible.sp) drawCurve(f, d, 1, cS, 1.5, [6, 4]);
  if (visible.pvm && state.noise > 0) drawCurve(f, d, 2, cB, 1.1);
  if (visible.pv) drawCurve(f, d, 3, acc, 2);
  drawLoadLine(f, true);
  // handle of the set-point step (dragged up and down)
  {
    const x = f.x,
      hx = f.X(stepTime),
      hy = f.Y(INITIAL_PV + state.dsp);
    x.fillStyle = cS;
    x.strokeStyle = cssColor('--bg') || '#fff';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(hx, hy, drag.k === 'sp' ? 8 : 6.5, 0, 7);
    x.fill();
    x.stroke();
    handles.sp = [hx, hy];
  }
  f.done();
  pvAxes = f;
  let olo = 1e9,
    ohi = -1e9;
  for (const z of sets)
    for (const q of z) {
      const vs = [q[4]];
      if (state.raw) vs.push(q[5]);
      for (const v of vs) {
        olo = Math.min(olo, v);
        ohi = Math.max(ohi, v);
      }
    }
  olo = Math.max(-150, olo);
  ohi = Math.min(250, ohi);
  const osp = Math.max(ohi - olo, 10);
  olo -= 0.1 * osp;
  ohi += 0.1 * osp;
  const ost = niceStep(osp / 5);
  olo = Math.floor(olo / ost) * ost;
  ohi = Math.ceil(ohi / ost) * ost;
  f = axes($('c2'), olo, ohi, 'OP (%)', true);
  for (const v of [0, 100]) if (v > olo && v < ohi) drawLevel(f, v, ink, [4, 4]);
  if (R) {
    drawCurve(f, R, 4, cR, 2.2);
  }
  if (state.raw) drawCurve(f, d, 5, cG, 1.3, [5, 3]);
  drawCurve(f, d, 4, cG, 2);
  drawLoadLine(f, false);
  f.done();
  opAxes = f;
  // measures
  const m = stepMetrics(d),
    mr = R ? R.met : null,
    fm = v => (v == null ? '—' : (+v.toPrecision(3)).toString());
  const fmtT = fm;
  let h = '';
  if (m)
    h += `<span>${tr('mp')} <b>${fm(m.Mp)} %</b></span><span>${tr('ts')} <b>${m.ts == null ? '> ' + fmtT(m.end - stepTime) + ' ' + state.unit : fm(m.ts) + ' ' + state.unit}</b></span>`;
  const indices = z => `IAE <b>${fm(z.iae)} %·${state.unit}</b></span><span>TV <b>${fm(z.tv)} %</b>`;
  h += `<span>${indices(d)}</span>`;
  if (R)
    h += `<span class="ref"><span>${tr('refS')}:</span>${mr ? `<span>${tr('mp')} <b>${fm(mr.Mp)} %</b></span><span>${tr('tsR')} <b>${mr.ts == null ? '> ' + fmtT(mr.end - stepTime) + ' ' + state.unit : fm(mr.ts) + ' ' + state.unit}</b></span>` : ''}<span>${indices(R)}</span></span>`;
  $('met').innerHTML = h;
  updateLegend();
}

/** Legend with check boxes. */
function updateLegend() {
  const items = [
    ['sp', 'lsp', '--cS', 'dashed'],
    ['pvm', 'lpvm', '--cB'],
    ['pv', 'lpv', '--acc']
  ];
  let h = items
    .map(
      ([k, tk, c, ds]) =>
        `<label><input type="checkbox" data-k="${k}" ${visible[k] ? 'checked' : ''}><span class="sw" style="border-color:var(${c});${ds ? 'border-top-style:dashed' : ''}"></span>${tr(tk)}</label>`
    )
    .join('');
  h += `<span class="it"><span class="sw" style="border-color:var(--cG)"></span>${tr('lop')}</span>`;
  if (state.ref)
    h += `<span class="it"><span class="sw" style="border-color:var(--cR)"></span><span>${tr('lref')} (${state.ref.label})</span></span>`;
  $('leg').innerHTML = h;
}
$('leg').addEventListener('change', e => {
  const k = e.target.dataset.k;
  if (k) {
    visible[k] = e.target.checked;
    draw();
  }
});

// ---------- drag on the plots (set point, time and value of the load)
let pvAxes = null,
  opAxes = null;
/** Positions of the draggable elements in the last drawing, in canvas pixels. */
const handles = { sp: null, lab: null };
/** Drag in progress: k is the element being dragged (null if none) and the other fields, its initial data. */
const drag = { k: null };

/** Line at the load time and, if lab, the draggable label with its value. */
function drawLoadLine(f, lab) {
  const x = f.x,
    lx = f.X(loadTime),
    c = cssColor('--ink');
  x.strokeStyle = c;
  x.globalAlpha = drag.k === 'tl' ? 0.9 : 0.55;
  x.lineWidth = drag.k === 'tl' ? 2 : 1.2;
  x.setLineDash([5, 4]);
  x.beginPath();
  x.moveTo(lx, f.T);
  x.lineTo(lx, f.H - f.B);
  x.stroke();
  x.setLineDash([]);
  x.globalAlpha = 1;
  if (!lab) return;
  const v = +state.load.toFixed(1),
    txt = `${tr('load')} ${v > 0 ? '+' : ''}${v} %`;
  x.font = '600 12px Geist,system-ui,sans-serif';
  const w = x.measureText(txt + ' ↕').width + 12,
    h = 20;
  let bx = lx + 6;
  if (bx + w > f.W - f.R) bx = lx - 6 - w;
  const by = f.T + 6;
  x.fillStyle = cssColor('--bg') || '#fff';
  x.globalAlpha = 0.92;
  x.fillRect(bx, by, w, h);
  x.globalAlpha = 1;
  x.strokeStyle = drag.k === 'ld' ? cssColor('--acc') : c;
  x.lineWidth = 1;
  x.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
  x.fillStyle = cssColor('--ink');
  x.textAlign = 'left';
  x.fillText(txt + ' ↕', bx + 6, by + 14.5);
  handles.lab = [bx, by, w, h];
}

/** Draggable element at a point: 'sp' (set-point step), 'ld' (load label), 'tl' (load line) or null. */
function draggableAt(cv, px, py) {
  const f = cv.id === 'c1' ? pvAxes : opAxes;
  if (!f) return null;
  if (cv.id === 'c1') {
    const h = handles.sp;
    if (h && Math.hypot(px - h[0], py - h[1]) < 14) return 'sp';
    const b = handles.lab;
    if (b && px >= b[0] - 4 && px <= b[0] + b[2] + 4 && py >= b[1] - 4 && py <= b[1] + b[3] + 4) return 'ld';
  }
  if (Math.abs(px - f.X(loadTime)) < 9 && py > f.T && py < f.H - f.B) return 'tl';
  return null;
}
for (const cv of [$('c1'), $('c2')]) {
  keepScrollUnless(cv, (px, py) => draggableAt(cv, px, py));
  cv.addEventListener('pointerdown', e => {
    const [px, py] = canvasPoint(cv, e),
      k = draggableAt(cv, px, py);
    if (!k) return;
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    const f = cv.id === 'c1' ? pvAxes : opAxes;
    drag.k = k;
    drag.cv = cv;
    drag.py = py;
    drag.v0 = k === 'sp' ? state.dsp : state.load;
    drag.ppu = (f.H - f.T - f.B) / (f.y1 - f.y0);
    draw();
  });
  cv.addEventListener('pointermove', e => {
    const [px, py] = canvasPoint(cv, e);
    if (drag.k && drag.cv === cv) {
      const f = cv.id === 'c1' ? pvAxes : opAxes;
      if (drag.k === 'sp') {
        let v = drag.v0 + (drag.py - py) / drag.ppu;
        v = Math.round(Math.min(50, Math.max(-50, v)) * 2) / 2;
        if (v !== state.dsp) {
          setSetpointStep(v);
          draw();
        }
      } else if (drag.k === 'ld') {
        let v = drag.v0 + ((drag.py - py) / 4) * 0.5;
        v = Math.round(Math.min(50, Math.max(-50, v)) * 2) / 2;
        if (v !== state.load) {
          setLoad(v);
          draw();
        }
      } else {
        const t = ((px - f.L) / (f.W - f.L - f.R)) * timeEnd,
          tmin = Math.max(0.1 * timeEnd, stepTime + 0.02 * timeEnd);
        setLoadTime(Math.min(0.9 * timeEnd, Math.max(tmin, t)));
        loadTime = state.tl * timeEnd;
        draw();
      }
      return;
    }
    const k = draggableAt(cv, px, py);
    cv.style.cursor = k === 'sp' || k === 'ld' ? 'ns-resize' : k === 'tl' ? 'ew-resize' : '';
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
/**
 * Link a slider and a number box to state[key]. log: logarithmic slider; fmt: number format. Returns a function that
 * sets the value.
 */
function linkControl(r, n, key, { log = false, fmt = v => +v.toPrecision(3) } = {}) {
  const set = v => {
    state[key] = v;
    n.value = fmt(v);
    r.value = log ? Math.log10(v) : v;
  };
  r.addEventListener('input', () => {
    const v = log ? 10 ** +r.value : +r.value;
    state[key] = v;
    n.value = fmt(v);
    draw();
  });
  n.addEventListener('change', () => {
    let v = parseFloat(n.value);
    if (!Number.isFinite(v) || (log && v <= 0)) {
      n.value = fmt(state[key]);
      return;
    }
    set(v);
    draw();
  });
  return set;
}
const setIntegralTime = linkControl($('rI'), $('nI'), 'Ti', { log: true }),
  setDerivativeTime = linkControl($('rD'), $('nD'), 'Td', { fmt: v => +v.toFixed(2) }),
  setSetpointStep = linkControl($('rS'), $('nS'), 'dsp', { fmt: v => +v.toFixed(1) }),
  setLoad = linkControl($('rL'), $('nL'), 'load', { fmt: v => +v.toFixed(1) }),
  setNoise = linkControl($('rR'), $('nR'), 'noise', { fmt: v => +v.toFixed(2) });

/** Show the gain or the proportional band. */
function updateGainControls() {
  const v = state.bp ? 100 / state.K : state.K;
  $('lK').innerHTML = state.bp ? tr('BP') : 'K<sub>P</sub>';
  $('rK').min = state.bp ? 0 : -2;
  $('rK').max = state.bp ? 4 : 2;
  $('rK').value = Math.log10(v);
  $('nK').value = +v.toPrecision(3);
}
$('rK').addEventListener('input', () => {
  const v = 10 ** +$('rK').value;
  state.K = state.bp ? 100 / v : v;
  $('nK').value = +v.toPrecision(3);
  draw();
});
$('nK').addEventListener('change', () => {
  const v = parseFloat($('nK').value);
  if (!(v > 0)) {
    updateGainControls();
    return;
  }
  state.K = state.bp ? 100 / v : v;
  updateGainControls();
  draw();
});
$('bp').addEventListener('change', e => {
  state.bp = e.target.checked;
  updateGainControls();
});

/** Change the load time and its controls. */
const setLoadTime = v => {
  state.tl = Math.min(0.9, Math.max(0.1, v / timeEnd));
  $('rT').value = state.tl;
  $('nT').value = +(state.tl * timeEnd).toPrecision(3);
};
$('rT').addEventListener('input', () => {
  state.tl = +$('rT').value;
  loadTime = state.tl * timeEnd;
  $('nT').value = +loadTime.toPrecision(3);
  draw();
});
$('nT').addEventListener('change', () => {
  const v = parseFloat($('nT').value);
  if (!(v > 0)) {
    setLoadTime(loadTime);
    return;
  }
  setLoadTime(v);
  loadTime = state.tl * timeEnd;
  draw();
});

/** Update the buttons and texts that depend on the state. */
function updateControls() {
  for (const b of $('str').children) b.setAttribute('aria-pressed', b.dataset.s === state.str);
  for (const b of $('wsc').children) b.setAttribute('aria-pressed', +b.dataset.w === state.wsc);
  markPressed($('ej'), 'k', state.ej);
  $('sdesc').innerHTML = tr('s_' + state.str);
  $('rI').disabled = $('nI').disabled = state.noI;
  $('rowI').classList.toggle('off', state.noI);
  $('rowN').classList.toggle('off', !state.filt);
  $('nN').disabled = !state.filt;
  $('clr').disabled = !state.ref;
  $('lTl').innerHTML = `t<sub>${tr('ld')}</sub>`;
  if (state.G) {
    const sg = controllerSign(state.G.n, state.G.d);
    $('pinfo').innerHTML =
      (state.ej && tr('d' + state.ej) !== 'd' + state.ej ? tr('d' + state.ej) + ' ' : '') +
      tr(sg > 0 ? 'actInv' : 'actDir') +
      (state.ti && state.ti.unstable ? ' ' + tr('unst') : '');
    $('tnote').innerHTML = tr('note')
      .split('{u}')
      .join(state.unit)
      .replace('{t1}', +stepTime.toPrecision(3))
      .replace('{w}', +timeEnd.toPrecision(3));
    $('rowI').firstElementChild.innerHTML = `T<sub>I</sub> (${state.unit})`;
    $('lTD').innerHTML = `T<sub>D</sub> (${state.unit})`;
  }
}

/** Read G(s) from its box. keepRef: keep the reference response and the time axis. */
function setG(keepRef) {
  try {
    const g = parseRational($('gin').value);
    if (g.n.length > g.d.length) throw Error(tr('eProp'));
    if (g.d.length - 1 > 8) throw Error(tr('eOrd'));
    if (g.d.length < 2) throw Error(tr('ePole'));
    state.G = g;
    $('err').textContent = '';
    if (keepRef && state.ref) {
      const ti = timeScales(state.G.d);
      state.dt = integrationStep(ti);
      state.ti = ti;
    } else {
      setTimes();
      if (!keepRef) state.ref = null;
    }
    const nt = state.tl * timeEnd;
    $('rT').value = state.tl;
    $('nT').value = +nt.toPrecision(3);
    updateControls();
    draw();
  } catch (e) {
    $('err').textContent = e.message;
  }
}

/** Load the example with key k. */
function loadExample(k) {
  const e = EXAMPLES.find(q => q[0] === k);
  state.ej = k;
  $('gin').value = e[1];
  state.Ld = e[2];
  $('nLd').value = e[2];
  state.unit = $('un').value = e[3];
  state.K = e[4];
  updateGainControls();
  setIntegralTime(e[5]);
  setDerivativeTime(0);
  state.noI = false;
  $('noI').checked = false;
  const neg = gainSign(parseRational(e[1]).n, parseRational(e[1]).d) < 0;
  setSetpointStep(neg ? -10 : 10);
  setLoad(neg ? 10 : -10);
  setG();
}
exampleButtons(EXAMPLES, e => loadExample(e[0]));
$('gin').addEventListener('change', () => {
  state.ej = null;
  setG(true);
});
// time unit of the example, in a hidden list, so that the Share button keeps it for a G(s) typed by the user
$('un').addEventListener('change', e => {
  state.unit = e.target.value;
  updateControls();
  draw();
});
$('nLd').addEventListener('change', () => {
  const v = parseFloat($('nLd').value);
  if (!(v >= 0)) {
    $('nLd').value = state.Ld;
    return;
  }
  if (v === state.Ld) return;
  state.Ld = v;
  state.ej = null;
  setG(true);
});
$('wsc').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  state.wsc = +b.dataset.w;
  state.ref = null;
  setG(true);
  state.ref = null;
  updateControls();
  draw();
});
$('str').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.str = b.dataset.s;
  updateControls();
  draw();
});
$('noI').addEventListener('change', e => {
  state.noI = e.target.checked;
  updateControls();
  draw();
});
$('filt').addEventListener('change', e => {
  state.filt = e.target.checked;
  updateControls();
  draw();
});
$('nN').addEventListener('change', e => {
  const v = parseFloat(e.target.value);
  if (v >= 1) {
    state.N = v;
    draw();
  } else e.target.value = state.N;
});
$('raw').addEventListener('change', e => {
  state.raw = e.target.checked;
  draw();
});
$('fix').addEventListener('click', () => {
  const d = simulate();
  d.met = stepMetrics(d);
  state.ref = d;
  updateControls();
  draw();
});
$('clr').addEventListener('click', () => {
  state.ref = null;
  updateControls();
  draw();
});
window.onLang = () => {
  updateGainControls();
  updateControls();
  if (state.G) draw();
  else setG();
};
applyI18n();
setNoise(0);
loadExample('h');
redrawOnResize([$('c1')], draw);

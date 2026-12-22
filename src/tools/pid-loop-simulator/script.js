/* @include dom canvas random polynomial transfer-function plant process */

/** Processes: gain K, time constants T1 and T2, dead time L, PV for OP = 0, time scale sc and unit. */
const PROCESSES = { h: { K: 0.8, T1: 6, T2: 2, L: 1, pv0: 10 }, f: { K: -0.8, T1: 6, T2: 2, L: 1, pv0: 90 } };
let samplePeriod = 0.02,
  timeScale = 1,
  timeUnit = 'min'; // sampling period of the controller, time scale and time unit

/**
 * Conical tank (vertex down, truncated): A(h)·dh/dt = c·(OP + load) − k·√h, with h the level in % and A(h) = Am·(r0 +
 * (1 − r0)·h/100)², r0 = 0.25. At half height K = 2 and τ = 10 min; at the bottom K/τ is about 4 times larger than at
 * the top.
 */
const TANK = { Am: 1.81019, r0: 0.25, c: 0.141421, k: 1 };
/** Area of the tank at level h. */
const tankArea = h => {
  const r = TANK.r0 + ((1 - TANK.r0) * h) / 100;
  return TANK.Am * r * r;
};
/** Steady level of the tank for an input u. */
const tankSteadyLevel = u => Math.min(100, Math.pow((TANK.c * Math.max(0, u)) / TANK.k, 2));
PROCESSES.t = { K: 1, L: 1, pv0: 0, sc: 1, unit: 'min' };
PROCESSES.c = { K: 1, L: 18, pv0: 50, sc: 10, unit: 's' };
PROCESSES.h.sc = PROCESSES.f.sc = 1;
PROCESSES.h.unit = PROCESSES.f.unit = 'min';

/** Custom process: plant and operating point. */
const customProcess = { pl: null, op0: 50, pv0: 50, minTau: 1 };

/** Take the process to the steady state with input u and return its PV. */
function initProcess(u) {
  const P = PROCESSES[state.proc];
  if (state.proc === 't') {
    state.h = tankSteadyLevel(u);
    return state.h;
  }
  if (state.proc === 'c') {
    const pl = customProcess.pl,
      du = u - customProcess.op0;
    pl.x = new Array(pl.N).fill(0);
    if (pl.N && Math.abs(pl.a[0]) > 1e-12) pl.x[0] = du / pl.a[0];
    return customProcess.pv0 + pl.out(pl.x, du);
  }
  state.x1 = P.K * u;
  state.x2 = P.K * u;
  return P.pv0 + P.K * u;
}

/** Advance the process one sample with input v and return its PV. */
function stepProcess(v) {
  const P = PROCESSES[state.proc];
  if (state.proc === 't') {
    const q = TANK.c * Math.max(0, v),
      n = 4,
      h = samplePeriod / n;
    for (let i = 0; i < n; i++)
      state.h = Math.min(
        100,
        Math.max(0, state.h + (h * (q - TANK.k * Math.sqrt(Math.max(state.h, 0)))) / tankArea(state.h))
      );
    return state.h;
  }
  if (state.proc === 'c') {
    const pl = customProcess.pl,
      du = v - customProcess.op0,
      n = Math.max(1, Math.ceil((5 * samplePeriod) / customProcess.minTau)),
      h = samplePeriod / n;
    for (let i = 0; i < n; i++) pl.step(du, h);
    return customProcess.pv0 + pl.out(pl.x, du);
  }
  state.x1 += (samplePeriod * (P.K * v - state.x1)) / P.T1;
  state.x2 += (samplePeriod * (state.x1 - state.x2)) / P.T2;
  return P.pv0 + state.x2;
}

/** Adapt the time scale and the controls to the process. */
function setTimeScale() {
  const P = PROCESSES[state.proc];
  timeScale = P.sc || 1;
  timeUnit = P.unit || 'min';
  samplePeriod = 0.02 * timeScale;
  const w = $('win'),
    opts = [20, 40, 80].map(v => v * timeScale);
  w.innerHTML = opts.map(v => `<option value="${v}">${v} ${timeUnit}</option>`).join('');
  state.win = 40 * timeScale;
  w.value = state.win;
  $('rI').min = -1 + Math.log10(timeScale);
  $('rI').max = 2 + Math.log10(timeScale);
  $('rD').max = 2 * timeScale;
  $('rD').step = 0.01 * timeScale;
  document.querySelectorAll('.tu').forEach(e => (e.textContent = timeUnit));
  $('cust').hidden = state.proc !== 'c';
  updateSpeedTip();
}

/** Tooltip of the speed. */
function updateSpeedTip() {
  $('spd').title = tr('spdT').replace(
    '{x}',
    timeScale + ' ' + (timeUnit === 'min' ? (timeScale === 1 ? tr('umin1') : tr('umin')) : tr('us'))
  );
}

/** Read the custom process. Returns false if it is not valid. */
function applyCustomProcess() {
  try {
    const g = parseRational($('cg').value);
    if (g.n.length > g.d.length) throw Error(tr('eProp'));
    if (g.d.length - 1 > 8) throw Error(tr('eOrd'));
    if (g.d.length < 2) throw Error(tr('ePole'));
    const L = parseFloat($('cL').value),
      op0 = parseFloat($('cOP').value),
      pv0 = parseFloat($('cPV').value);
    if (!(L >= 0) || !Number.isFinite(op0) || !Number.isFinite(pv0)) throw Error(tr('eNum'));
    const ti = timeScales(g.d);
    if (ti.unstable) throw Error(tr('eUns'));
    const pl = makePlant(g.n, g.d, true),
      kdc = Math.abs(g.d[0]) > 1e-12 ? g.n[0] / g.d[0] : gainSign(g.n, g.d);
    customProcess.pl = pl;
    customProcess.op0 = op0;
    customProcess.pv0 = pv0;
    customProcess.minTau = ti.minTau;
    const span = ti.sumTau + L,
      u = $('cU').value;
    PROCESSES.c = { K: kdc, L, pv0, unit: u, sc: Math.pow(10, Math.round(Math.log10(Math.max(span, 1e-3) / 9))) };
    $('cErr').textContent = '';
    return true;
  } catch (e) {
    $('cErr').textContent = e.message;
    return false;
  }
}

/** Start the selected process with default settings. */
function startProcess() {
  const P = PROCESSES[state.proc];
  setTimeScale();
  state.act = P.K > 0 ? 'inv' : 'dir';
  if (state.proc === 'c') {
    state.SP = customProcess.pv0;
    state.OP = Math.min(100, Math.max(0, customProcess.op0));
    state.K = Math.min(10, 0.5 / Math.max(Math.abs(P.K), 1e-3));
    setIntegralTime(
      Math.max(0.1 * timeScale, Math.min(100 * timeScale, timeScales(customDenominator()).sumTau || timeScale))
    );
    setDerivativeTime(0);
  } else if (state.proc === 't') {
    state.SP = 50;
    state.OP = 50;
    state.K = 2.5;
    setIntegralTime(8);
    setDerivativeTime(0);
  } else {
    state.SP = 50;
    state.OP = Math.min(100, Math.max(0, (state.SP - P.pv0) / P.K));
  }
  updateGainControls();
  setOutput(state.OP);
  setSetpoint(state.SP);
  reset();
  updateControls();
  draw();
}

/** Denominator of the custom process. */
function customDenominator() {
  try {
    return parseRational($('cg').value).d;
  } catch (e) {
    return [1, 1];
  }
}

/**
 * Current state. proc: process ('h' furnace, 'f' cold room, 't' conical tank, 'c' custom); mode: 'auto' or 'man'; act:
 * controller action ('inv' reverse, 'dir' direct); str: structure ('std' PID, else PI-D); K, Ti, Td: controller; noI,
 * bias: no integral action and its bias; filt, N: derivative filter; SP, OP, load, noise: signals; run, spd:
 * simulation running and its speed; win: time window; bp: use the proportional band; t: time; x1, x2, h: state of the
 * process; buf: dead time; I, prevX, Df: state of the controller; pv, pvm: PV and measured PV; uRaw: OP before
 * saturation; hist: data for the plots [t, SP, measured PV, PV, OP].
 */
const state = {
  proc: 'h',
  mode: 'auto',
  act: 'inv',
  str: 'std',
  K: 2,
  Ti: 6,
  noI: false,
  bias: 50,
  Td: 0,
  filt: false,
  N: 10,
  SP: 50,
  OP: 50,
  load: 0,
  noise: 0,
  run: true,
  spd: 1,
  win: 40,
  bp: false,
  t: 0,
  x1: 0,
  x2: 0,
  buf: [],
  I: 0,
  prevX: 0,
  Df: 0,
  pv: 0,
  pvm: 0,
  hist: []
};

/** Dead time in samples. */
function delaySteps() {
  return Math.max(1, Math.round(PROCESSES[state.proc].L / samplePeriod));
}

/** Restart the simulation at the steady state of the current OP. */
function reset() {
  state.t = 0;
  state.I = 0;
  state.Df = 0;
  state.hist = [];
  // steady state with the current OP
  const u = state.OP;
  state.buf = new Array(delaySteps()).fill(u);
  const y = initProcess(u);
  state.pv = y;
  state.pvm = y;
  state.prevX = derivativeInput();
  state.I = state.OP - proportionalTerm();
}

/** Control error with the sign of the controller action. */
function controlError() {
  const e = state.SP - state.pvm;
  return state.act === 'inv' ? e : -e;
}

/** Signal used by the derivative action: the error or, in PI-D, the measurement. */
function derivativeInput() {
  return state.str === 'std' ? controlError() : state.act === 'inv' ? -state.pvm : state.pvm;
}

/** Proportional action (with the bias if there is no integral action). */
function proportionalTerm() {
  return state.K * controlError() + (state.noI ? state.bias : 0);
}
const gaussianNoise = gaussian(Math.random);

/** Advance the loop one sample. */
function simulateStep() {
  // process, with dead time on the OP and the load added at its input
  const uin = state.buf.shift();
  state.buf.push(state.OP);
  const v = uin + state.load;
  state.pv = stepProcess(v);
  state.pvm = state.pv + state.noise * gaussianNoise();
  // controller
  if (state.mode === 'auto') {
    const e = controlError(),
      x = derivativeInput();
    let D = 0;
    if (state.Td > 0) {
      const dx = x - state.prevX;
      if (state.filt) {
        const a = state.Td / (state.Td + state.N * samplePeriod);
        state.Df = a * state.Df + ((state.K * state.Td * state.N) / (state.Td + state.N * samplePeriod)) * dx;
        D = state.Df;
      } else {
        D = (state.K * state.Td * dx) / samplePeriod;
        state.Df = D;
      }
    } else state.Df = 0;
    state.prevX = x;
    if (!state.noI) state.I += ((state.K * samplePeriod) / state.Ti) * e;
    let u = state.K * e + (state.noI ? state.bias : state.I) + D;
    state.OP = Math.min(100, Math.max(0, u));
    state.uRaw = u;
  } else {
    state.prevX = derivativeInput();
    state.Df = 0;
    state.I = state.OP - state.K * controlError();
    state.uRaw = state.OP;
  }
  state.t += samplePeriod;
  state.hist.push([state.t, state.SP, state.pvm, state.pv, state.OP]);
  const tmin = state.t - state.win - 1;
  while (state.hist.length && state.hist[0][0] < tmin) state.hist.shift();
}

// ---------- drawing
/** Curves shown in the plots (the check boxes of the legend). */
const visible = { sp: true, pvm: true, pv: true };

/** Draw a time plot. series: [column of state.hist, colour, width, dash]; lims: horizontal lines. */
function plotHistory(cv, series, ylo, yhi, ylab, lims) {
  const [x, W, H] = prepareCanvas(cv);
  const L = 44,
    R = 10,
    T = 8,
    B = 26,
    t1 = Math.max(state.t, state.win),
    t0 = t1 - state.win;
  const X = t => L + ((t - t0) / (t1 - t0)) * (W - L - R),
    Y = v => T + ((yhi - v) / (yhi - ylo)) * (H - T - B);
  x.font = '12px Geist,system-ui,sans-serif';
  const line = cssColor('--line'),
    mute = cssColor('--mute');
  const st = (state.win / timeScale <= 20 ? 2 : state.win / timeScale <= 40 ? 5 : 10) * timeScale;
  for (let t = Math.ceil(t0 / st) * st; t <= t1; t += st) {
    x.strokeStyle = line;
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(X(t), T);
    x.lineTo(X(t), H - B);
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'center';
    x.fillText(t.toFixed(0), X(t), H - B + 15);
  }
  const ys = yhi - ylo > 60 ? 20 : 10;
  for (let v = Math.ceil(ylo / ys) * ys; v <= yhi; v += ys) {
    x.strokeStyle = line;
    x.beginPath();
    x.moveTo(L, Y(v));
    x.lineTo(W - R, Y(v));
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(v, L - 5, Y(v) + 4);
  }
  if (lims) {
    x.strokeStyle = cssColor('--ink');
    x.setLineDash([4, 4]);
    for (const v of lims) {
      x.beginPath();
      x.moveTo(L, Y(v));
      x.lineTo(W - R, Y(v));
      x.stroke();
    }
    x.setLineDash([]);
  }
  x.save();
  x.translate(12, (T + H - B) / 2);
  x.rotate(-Math.PI / 2);
  x.textAlign = 'center';
  x.fillStyle = mute;
  x.fillText(ylab, 0, 0);
  x.restore();
  if (cv === $('c2')) {
    x.textAlign = 'right';
    x.fillText('t (' + timeUnit + ')', W - R, H - 2);
  }
  x.save();
  x.beginPath();
  x.rect(L, T, W - L - R, H - T - B);
  x.clip();
  for (const [i, c, w, dash] of series) {
    x.strokeStyle = c;
    x.lineWidth = w;
    x.setLineDash(dash || []);
    x.beginPath();
    let first = true;
    for (const h of state.hist) {
      if (h[0] < t0) continue;
      const px = X(h[0]),
        py = Y(h[i]);
      first ? x.moveTo(px, py) : x.lineTo(px, py);
      first = false;
    }
    x.stroke();
  }
  x.restore();
  x.setLineDash([]);
}

/** Redraw the plots and the readings. */
function draw() {
  const s = [];
  if (visible.sp) s.push([1, cssColor('--cS'), 1.6, [6, 4]]);
  if (visible.pvm) s.push([2, cssColor('--cB'), 1.3]);
  if (visible.pv) s.push([3, cssColor('--acc'), 2]);
  plotHistory($('c1'), s, 0, 100, tr('yPV'));
  plotHistory($('c2'), [[4, cssColor('--cG'), 2]], -5, 105, 'OP (%)', [0, 100]);
  const e = state.SP - state.pv;
  const f = v => {
    const t = Math.abs(v).toFixed(1);
    return (v < 0 && t !== '0.0' ? '−' : '') + t;
  };
  $('read').innerHTML =
    `<span>SP <b class="v">${f(state.SP)}</b> %</span><span>PV <b class="v">${f(state.pvm)}</b> %</span><span>OP <b class="v">${f(state.OP)}</b> %</span><span>${tr('err')} <b class="v" style="min-width:5.4ch">${f(e)}</b> %</span><b class="sat${state.mode === 'auto' && !state.noI && (state.uRaw > 100.5 || state.uRaw < -0.5) ? ' on' : ''}" style="color:var(--acc)">${tr('sat')}</b>`;
  $('tnow').textContent = `t = ${state.t.toFixed(1)} ${timeUnit}`;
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
    after && after();
  };
  r.addEventListener('input', () => {
    const v = log ? 10 ** +r.value : +r.value;
    state[key] = v;
    n.value = fmt(v);
    after && after();
  });
  n.addEventListener('change', () => {
    let v = parseFloat(n.value);
    if (!Number.isFinite(v)) {
      n.value = fmt(state[key]);
      return;
    }
    set(v);
  });
  return set;
}
const setSetpoint = linkControl($('rSP'), $('nSP'), 'SP', { fmt: v => +v.toFixed(1) });
const setOutput = linkControl($('rOP'), $('nOP'), 'OP', { fmt: v => +v.toFixed(1) });
const setBias = linkControl($('rB'), $('nB'), 'bias', { fmt: v => +v.toFixed(1) });
const setIntegralTime = linkControl($('rI'), $('nI'), 'Ti', { log: true });
const setDerivativeTime = linkControl($('rD'), $('nD'), 'Td', { fmt: v => +v.toFixed(2) });
const setLoad = linkControl($('rL'), $('nL'), 'load', { fmt: v => +v.toFixed(1) });
const setNoise = linkControl($('rR'), $('nR'), 'noise', { fmt: v => +v.toFixed(2) });
// gain or proportional band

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
});
$('nK').addEventListener('change', () => {
  const v = parseFloat($('nK').value);
  if (!(v > 0)) {
    updateGainControls();
    return;
  }
  state.K = state.bp ? 100 / v : v;
  updateGainControls();
});
$('bp').addEventListener('change', e => {
  state.bp = e.target.checked;
  updateGainControls();
});

/** Update the buttons and texts that depend on the state. */
function updateControls() {
  for (const b of $('mode').children) b.setAttribute('aria-pressed', b.dataset.m === state.mode);
  for (const b of $('act').children) b.setAttribute('aria-pressed', b.dataset.a === state.act);
  for (const b of $('str').children) b.setAttribute('aria-pressed', b.dataset.s === state.str);
  $('opRow').classList.toggle('off', state.mode === 'auto');
  $('rOP').disabled = $('nOP').disabled = state.mode === 'auto';
  $('rowB').style.display = state.noI ? 'grid' : 'none';
  $('rI').disabled = $('nI').disabled = state.noI;
  $('rI').parentElement.classList.toggle('off', state.noI);
  $('rowN').classList.toggle('off', !state.filt);
  $('nN').disabled = !state.filt;
  $('pdesc').textContent = tr('d' + state.proc);
}
$('mode').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.mode = b.dataset.m;
  if (state.mode === 'auto') {
    state.prevX = derivativeInput();
    state.I = state.OP - state.K * controlError();
    state.Df = 0;
  }
  updateControls();
});
$('act').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.act = b.dataset.a;
  state.prevX = derivativeInput();
  state.I = state.OP - state.K * controlError();
  updateControls();
});
$('str').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.str = b.dataset.s;
  state.prevX = derivativeInput();
  updateControls();
});
$('noI').addEventListener('change', e => {
  state.noI = e.target.checked;
  if (!state.noI) state.I = state.OP - state.K * controlError();
  updateControls();
});
$('filt').addEventListener('change', e => {
  state.filt = e.target.checked;
  updateControls();
});
$('nN').addEventListener('change', e => {
  const v = parseFloat(e.target.value);
  if (v >= 1) state.N = v;
  else e.target.value = state.N;
});
$('proc').addEventListener('change', e => {
  const v = e.target.value;
  if (v === 'c' && !applyCustomProcess()) {
    state.proc = 'c';
    setTimeScale();
    return;
  }
  state.proc = v;
  startProcess();
});
$('cAp').addEventListener('click', () => {
  if (applyCustomProcess()) {
    state.proc = 'c';
    startProcess();
  }
});
$('play').addEventListener('click', () => {
  state.run = !state.run;
  $('play').textContent = state.run ? tr('pause') : tr('cont');
});
$('reset').addEventListener('click', () => {
  reset();
  draw();
});
$('spd').addEventListener('change', e => (state.spd = +e.target.value));
$('win').addEventListener('change', e => {
  state.win = +e.target.value;
  draw();
});
setTimeScale();

/** Legend: [key, text, colour, dashed]. */
const LEGEND = [
  ['sp', 'lsp', '--cS', true],
  ['pvm', 'lpvm', '--cB'],
  ['pv', 'lpv', '--acc']
];
$('leg').innerHTML =
  LEGEND.map(
    ([k, tk, c, d]) =>
      `<label><input type="checkbox" data-k="${k}" checked><span class="sw" style="border-color:var(${c});${d ? 'border-top-style:dashed' : ''}"></span><span data-i18n="${tk}"></span></label>`
  ).join('') +
  `<span style="display:flex;gap:5px;align-items:center"><span class="sw" style="border-color:var(--cG)"></span><span data-i18n="lop"></span></span>`;
$('leg').addEventListener('change', e => {
  const k = e.target.dataset.k;
  if (k) {
    visible[k] = e.target.checked;
    draw();
  }
});
// start
setSetpoint(50);
setOutput(50);
setBias(50);
setIntegralTime(6);
setDerivativeTime(0);
setLoad(0);
setNoise(0);
state.K = 2;
updateGainControls();
window.onLang = () => {
  updateSpeedTip();
  $('play').textContent = state.run ? tr('pause') : tr('cont');
  updateGainControls();
  updateControls();
  draw();
};
applyI18n();
window.onLang();
reset();
updateControls();
let lastTime = performance.now(),
  pendingTime = 0;

/** Animation loop: advance the simulation according to the elapsed time and redraw. */
function animate(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (state.run) {
    pendingTime += dt * state.spd * timeScale;
    let n = 0;
    while (pendingTime >= samplePeriod && n < 2000) {
      simulateStep();
      pendingTime -= samplePeriod;
      n++;
    }
    if (state.mode === 'auto') {
      $('rOP').value = state.OP;
      $('nOP').value = state.OP.toFixed(1);
    }
  }
  draw();
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
redrawOnResize([$('c1')], draw);

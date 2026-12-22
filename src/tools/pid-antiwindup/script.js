/* @include dom examples canvas pointer polynomial transfer-function plant process time-plot */

/** Examples: [key, G(s), dead time, time unit, KP, TI]. */
const EXAMPLES = [
  ['h', '0.8/((6s+1)(2s+1))', 1, 'min', 1.5, 6],
  ['f', '-0.8/((6s+1)(2s+1))', 1, 'min', 1.5, 6],
  ['q', '1/((s+1)(0.5s+1))', 0, 's', 2, 1.2],
  ['r', '1/(2s+1)', 5, 's', 0.3, 2.5]
];

/**
 * INITIAL_OP: Operating point: OP and PV before the test (%).
 * FILTER_N: Derivative filter constant.
 */
const INITIAL_OP = 50,
  INITIAL_PV = 50,
  FILTER_N = 10;

/**
 * Current state. G: process {n, d}; Ld: dead time; unit: time unit; ej: example; K, Ti, Td: controller; mx, mn: OP
 * limits; rate, rt: rate limit (on/off and value); dsp: set-point step; tb: return time (fraction of the window); aw:
 * anti-windup on; m: method ('clamp' or 'bc'); Tt: tracking time constant; ttAuto: Tt has its usual value; ti: time
 * scales of the process.
 */
const state = {
  G: null,
  Ld: 1,
  unit: 'min',
  ej: 'h',
  K: 1.5,
  Ti: 6,
  Td: 0,
  mx: 80,
  mn: 0,
  rate: false,
  rt: 5,
  dsp: 20,
  tb: 0.5,
  aw: false,
  m: 'bc',
  Tt: 3,
  ttAuto: true
};
let timeEnd = 120,
  stepTime = 2,
  returnTime = 60,
  timeStep = 0.02;

/** Time window, step and return times and integration step, from the time scales of the process. */
function setTimes() {
  const ti = timeScales(state.G.d);
  let w = 15 * (ti.sumTau + state.Ld);
  if (ti.nint) w *= 6;
  if (!(w > 0)) w = 10;
  timeEnd = roundUp(w);
  stepTime = timeEnd / 60;
  returnTime = state.tb * timeEnd;
  timeStep = Math.min(timeEnd / 3000, 0.05 * ti.minTau);
  state.ti = ti;
}

/**
 * Response of the loop: rows [t, SP, PV, OP, requested OP, integral]. mode: 'ideal' (no limits), 'sat' (limits, no
 * anti-windup) or 'aw' (limits and anti-windup).
 */
function simulate(mode) {
  const sg = controllerSign(state.G.n, state.G.d),
    Ks = sg * state.K,
    pl = makePlant(state.G.n, state.G.d, true),
    dt = timeStep;
  const nd = Math.round(state.Ld / dt),
    buf = new Array(nd).fill(0);
  let y = 0,
    Df = 0,
    I = INITIAL_OP,
    xp = -INITIAL_PV,
    v = INITIAL_OP;
  const out = [];
  const n = Math.round(timeEnd / dt),
    every = Math.max(1, Math.round(n / 1500));
  const lim = mode !== 'ideal';
  for (let k = 0; k <= n; k++) {
    const t = k * dt,
      sp = t < stepTime || t >= returnTime ? INITIAL_PV : INITIAL_PV + state.dsp,
      pv = INITIAL_PV + y,
      e = sp - pv;
    const P = Ks * e,
      x = -pv;
    let D = 0;
    if (state.Td > 0) {
      const a = state.Td / (state.Td + FILTER_N * dt);
      Df = a * Df + ((Ks * state.Td * FILTER_N) / (state.Td + FILTER_N * dt)) * (x - xp);
      D = Df;
    }
    xp = x;
    const u = P + I + D;
    // actuator: amplitude saturation and, optionally, rate limit
    let vn = u;
    if (lim) {
      vn = Math.min(state.mx, Math.max(state.mn, vn));
      if (state.rate) {
        const dm = state.rt * dt;
        vn = Math.min(v + dm, Math.max(v - dm, vn));
      }
    }
    v = vn;
    // integral action
    let dI = ((Ks * dt) / state.Ti) * e;
    if (mode === 'aw') {
      if (state.m === 'clamp') {
        const gap = u - v;
        if (Math.abs(gap) > 1e-9 && Math.sign(gap) === Math.sign(dI)) dI = 0;
      } else dI += (1 - Math.exp(-dt / state.Tt)) * (v - u);
    } // exact solution of dI/dt = (v − u)/Tt: stable even if Tt is smaller than the step dt
    I += dI;
    if (k % every === 0) out.push([t, sp, pv, v, u, I]);
    let ui = v - INITIAL_OP;
    if (nd) {
      buf.push(ui);
      ui = buf.shift();
    }
    pl.step(ui, dt);
    y = pl.out(pl.x, ui);
    if (!Number.isFinite(y) || Math.abs(y) > 1e6) break;
  }
  return out;
}

// ---------- drawing
/** Axes of a plot of this tool. xlab: with time labels. */
const axes = (cv, y0, y1, ylab, xlab) => timeAxes(cv, y0, y1, ylab, timeEnd, xlab ? state.unit : null);

/** Curves shown in the plots (the check boxes of the legend). */
const visible = { ideal: true, raw: false };

/** Rounded range that contains the given columns of several data sets: sets = [[data, columns], ...]. */
function axisRange(sets, idx, clipLo, clipHi, minSpan) {
  let lo = 1e9,
    hi = -1e9;
  for (const [d, is] of sets)
    for (const q of d)
      for (const i of is) {
        const v = q[i];
        if (Number.isFinite(v)) {
          lo = Math.min(lo, v);
          hi = Math.max(hi, v);
        }
      }
  lo = Math.max(clipLo, lo);
  hi = Math.min(clipHi, hi);
  const sp = Math.max(hi - lo, minSpan);
  lo -= 0.08 * sp;
  hi += 0.08 * sp;
  const st = niceStep(sp / 6);
  return [Math.floor(lo / st) * st, Math.ceil(hi / st) * st];
}

/** Simulate the cases and redraw both plots. */
function draw() {
  if (!state.G) return;
  const di = simulate('ideal'),
    ds = simulate('sat'),
    da = state.aw ? simulate('aw') : null;
  const cS = cssColor('--cS'),
    acc = cssColor('--acc'),
    cR = cssColor('--cR'),
    cG = cssColor('--cG'),
    cA = cssColor('--cA'),
    ink = cssColor('--ink');
  const pvSets = [[ds, [1, 2]]];
  if (visible.ideal) pvSets.push([di, [2]]);
  if (da) pvSets.push([da, [2]]);
  const [lo, hi] = axisRange(pvSets, 0, -50, 150, 10);
  let f = axes($('c1'), lo, hi, tr('yPV'), false);
  if (visible.ideal) drawCurve(f, di, 2, cR, 2, [6, 4]);
  drawCurve(f, ds, 1, cS, 1.4, [3, 3]);
  drawCurve(f, ds, 2, acc, 2.2);
  if (da) drawCurve(f, da, 2, cA, 2.2);
  {
    const x = f.x,
      hx = f.X(returnTime),
      hy = f.Y(INITIAL_PV + state.dsp);
    x.fillStyle = ink;
    x.strokeStyle = cssColor('--bg') || '#fff';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(hx, hy, drag.k === 'pc' ? 8 : 6.5, 0, 7);
    x.fill();
    x.stroke();
    handles.pc = [hx, hy];
  }
  f.done();
  pvAxes = f;
  const opSets = [[ds, [3]]];
  if (visible.ideal) opSets.push([di, [3]]);
  if (da) opSets.push([da, [3]]);
  if (visible.raw) {
    opSets.push([ds, [4]]);
    if (da) opSets.push([da, [4]]);
  }
  opSets.push([[[0, 0, 0, state.mx, state.mn]], [3, 4]]);
  const [olo, ohi] = axisRange(opSets, 0, -100, 250, 20);
  f = axes($('c2'), olo, ohi, 'OP (%)', true);
  handles.mx = handles.mn = null;
  for (const v of [state.mn, state.mx]) if (v > olo && v < ohi) drawLevel(f, v, ink, [4, 4]);
  if (visible.ideal) drawCurve(f, di, 3, cR, 2, [6, 4]);
  if (visible.raw) {
    drawCurve(f, ds, 4, cG, 1.2, [2, 3]);
    if (da) drawCurve(f, da, 4, cA, 1.2, [2, 3]);
  }
  drawCurve(f, ds, 3, cG, 2.2);
  if (da) drawCurve(f, da, 3, cA, 2.2);
  drawLimitLabel(f, 'mx');
  drawLimitLabel(f, 'mn');
  f.done();
  opAxes = f;
  updateLegend();
}

// ---------- drag on the plots (corner of the set-point pulse and OP limits)
let pvAxes = null,
  opAxes = null;
/** Positions of the draggable elements in the last drawing, in canvas pixels. */
const handles = { pc: null, mx: null, mn: null };
/** Drag in progress: k is the element being dragged (null if none) and the other fields, its initial data. */
const drag = { k: null };

/** Draggable label of an OP limit. k: 'mx' or 'mn'. */
function drawLimitLabel(f, k) {
  const v = state[k],
    x = f.x,
    c = cssColor('--ink');
  if (!(f.Y(v) > f.T - 1 && f.Y(v) < f.H - f.B + 1)) return;
  const txt = `${tr(k === 'mx' ? 'opmax' : 'opmin')} ${+v.toFixed(1)} %`;
  x.font = '600 12px Geist,system-ui,sans-serif';
  const w = x.measureText(txt + ' ↕').width + 12,
    h = 20;
  const bx = f.W - f.R - w - 4;
  let by = k === 'mx' ? f.Y(v) - h - 3 : f.Y(v) + 3;
  by = Math.max(f.T + 1, Math.min(f.H - f.B - h - 1, by));
  x.fillStyle = cssColor('--bg') || '#fff';
  x.globalAlpha = 0.92;
  x.fillRect(bx, by, w, h);
  x.globalAlpha = 1;
  x.strokeStyle = drag.k === k ? cssColor('--acc') : c;
  x.lineWidth = 1;
  x.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
  x.fillStyle = c;
  x.textAlign = 'left';
  x.fillText(txt + ' ↕', bx + 6, by + 14.5);
  handles[k] = [bx, by, w, h];
}

/** True if the point is in the box b = [x, y, width, height], with some margin. */
const isInBox = (b, px, py) => b && px >= b[0] - 5 && px <= b[0] + b[2] + 5 && py >= b[1] - 5 && py <= b[1] + b[3] + 5;

/** Draggable element at a point: 'pc' (corner of the set-point pulse), 'mx', 'mn' or null. */
function draggableAt(cv, px, py) {
  if (cv.id === 'c1') {
    const h = handles.pc;
    return h && Math.hypot(px - h[0], py - h[1]) < 16 ? 'pc' : null;
  }
  return isInBox(handles.mx, px, py) ? 'mx' : isInBox(handles.mn, px, py) ? 'mn' : null;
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
    drag.px = px;
    drag.py = py;
    drag.v0 = k === 'pc' ? state.dsp : state[k];
    drag.t0 = state.tb;
    drag.ppu = (f.H - f.T - f.B) / (f.y1 - f.y0);
    drag.ppt = f.W - f.L - f.R;
    draw();
  });
  cv.addEventListener('pointermove', e => {
    const [px, py] = canvasPoint(cv, e);
    if (drag.k && drag.cv === cv) {
      const k = drag.k;
      if (k === 'pc') {
        let v = drag.v0 + (drag.py - py) / drag.ppu;
        v = Math.round(Math.min(50, Math.max(-50, v)) * 2) / 2;
        const tb = Math.round(Math.min(0.85, Math.max(0.15, drag.t0 + (px - drag.px) / drag.ppt)) * 100) / 100;
        if (v !== state.dsp || tb !== state.tb) {
          setSetpointStep(v);
          state.tb = tb;
          returnTime = tb * timeEnd;
          $('rTb').value = tb;
          $('nTb').value = +returnTime.toPrecision(3);
          draw();
        }
      } else {
        const lo = k === 'mx' ? 50 : 0,
          hi = k === 'mx' ? 100 : 50;
        let v = drag.v0 + (drag.py - py) / drag.ppu;
        v = Math.round(Math.min(hi, Math.max(lo, v)) * 2) / 2;
        if (v !== state[k]) {
          (k === 'mx' ? setMaxOutput : setMinOutput)(v);
          draw();
        }
      }
      return;
    }
    const k = draggableAt(cv, px, py);
    cv.style.cursor = k === 'pc' ? 'move' : k ? 'ns-resize' : '';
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

/** Legend with check boxes. */
function updateLegend() {
  let h = `<span class="it"><span class="sw" style="border-color:var(--cS);border-top-style:dotted"></span>${tr('lsp')}</span>`;
  h += `<label><input type="checkbox" data-k="ideal" ${visible.ideal ? 'checked' : ''}><span class="sw" style="border-color:var(--cR);border-top-style:dashed"></span>${tr('lideal')}</label>`;
  h += `<span class="it"><span class="sw" style="border-color:var(--acc)"></span><span class="sw" style="border-color:var(--cG);margin-left:-3px"></span>${tr('lsat')}</span>`;
  if (state.aw)
    h += `<span class="it"><span class="sw" style="border-color:var(--cA)"></span>${tr('law')} (${tr(state.m === 'bc' ? 'mBC' : 'mClamp')})</span>`;
  h += `<label><input type="checkbox" data-k="raw" ${visible.raw ? 'checked' : ''}><span class="sw" style="border-color:var(--cG);border-top-style:dotted"></span>${tr('lraw')}</label>`;
  $('leg').innerHTML = h;
}
$('leg').addEventListener('change', e => {
  const k = e.target.dataset.k;
  if (k) {
    visible[k] = e.target.checked;
    draw();
  }
});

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
    draw();
  });
  return set;
}

/** Give Tt its usual value, unless the user has changed it. */
const updateTrackingTime = () => {
  if (state.ttAuto) {
    state.Tt = state.Td > 0 ? Math.sqrt(state.Ti * state.Td) : state.Ti;
    $('rTt').value = Math.log10(state.Tt);
    $('nTt').value = +state.Tt.toPrecision(3);
  }
};
const setGain = linkControl($('rK'), $('nK'), 'K', { log: true }),
  setIntegralTime = linkControl($('rI'), $('nI'), 'Ti', {
    log: true,
    after: () => {
      updateTrackingTime();
      updateControls();
    }
  }),
  setDerivativeTime = linkControl($('rD'), $('nD'), 'Td', {
    fmt: v => +v.toFixed(2),
    after: () => {
      updateTrackingTime();
      updateControls();
    }
  }),
  setMaxOutput = linkControl($('rMx'), $('nMx'), 'mx', { fmt: v => +v.toFixed(1) }),
  setMinOutput = linkControl($('rMn'), $('nMn'), 'mn', { fmt: v => +v.toFixed(1) }),
  setRateLimit = linkControl($('rRt'), $('nRt'), 'rt', { log: true }),
  setSetpointStep = linkControl($('rS'), $('nS'), 'dsp', { fmt: v => +v.toFixed(1) }),
  setTrackingTime = linkControl($('rTt'), $('nTt'), 'Tt', {
    log: true,
    after: () => {
      state.ttAuto = false;
      updateControls();
    }
  });
$('rTb').addEventListener('input', () => {
  state.tb = +$('rTb').value;
  returnTime = state.tb * timeEnd;
  $('nTb').value = +returnTime.toPrecision(3);
  draw();
});
$('nTb').addEventListener('change', () => {
  const v = parseFloat($('nTb').value);
  if (v > 0) {
    state.tb = Math.min(0.85, Math.max(0.15, v / timeEnd));
    returnTime = state.tb * timeEnd;
  }
  $('rTb').value = state.tb;
  $('nTb').value = +returnTime.toPrecision(3);
  draw();
});

/** Update the buttons and texts that depend on the state. */
function updateControls() {
  markPressed($('ej'), 'k', state.ej);
  for (const b of $('awM').children) b.setAttribute('aria-pressed', b.dataset.m === state.m);
  $('awOn').textContent = tr(state.aw ? 'awOff' : 'awOn');
  $('awOn').setAttribute('aria-pressed', state.aw);
  $('awM').style.opacity = state.aw ? 1 : 0.45;
  $('rowTt').style.display = state.m === 'bc' ? 'grid' : 'none';
  $('ttnote').style.display = state.m === 'bc' ? 'block' : 'none';
  $('rowTt').classList.toggle('off', !state.aw);
  $('awdesc').innerHTML = tr(state.m === 'bc' ? 'dBC' : 'dClamp');
  $('ttnote').innerHTML =
    tr('ttnote').split('{u}').join(state.unit) +
    (state.ttAuto
      ? ''
      : ` <button type="button" class="btn" id="ttAuto" style="min-height:24px;padding:1px 6px">${tr('ttReset')}</button>`);
  $('rowRt').classList.toggle('off', !state.rate);
  $('rRt').disabled = $('nRt').disabled = !state.rate;
  $('lrate').innerHTML = tr('rate').replace('{u}', state.unit);
  $('lTI').innerHTML = `T<sub>I</sub> (${state.unit})`;
  $('lTt').innerHTML = `T<sub>t</sub> (${state.unit})`;
  $('lTD').innerHTML = `T<sub>D</sub> (${state.unit})`;
  $('lTb').innerHTML = `t<sub>${tr('back')}</sub>`;
  if (state.G) {
    const sg = controllerSign(state.G.n, state.G.d);
    $('pinfo').innerHTML =
      (state.ej ? tr('d' + state.ej) + ' ' : '') +
      tr(sg > 0 ? 'actInv' : 'actDir') +
      (state.ti && state.ti.unstable ? ' ' + tr('unst') : '');
    $('tnote').innerHTML = tr('note')
      .split('{u}')
      .join(state.unit)
      .replace('{t1}', +stepTime.toPrecision(3))
      .replace('{w}', +timeEnd.toPrecision(3));
  }
}
$('ttnote').addEventListener('click', e => {
  if (e.target.id === 'ttAuto') {
    state.ttAuto = true;
    updateTrackingTime();
    updateControls();
    draw();
  }
});

/** Read G(s) from its box. */
function setG() {
  try {
    const g = parseRational($('gin').value);
    if (g.n.length > g.d.length) throw Error(tr('eProp'));
    if (g.d.length - 1 > 8) throw Error(tr('eOrd'));
    if (g.d.length < 2) throw Error(tr('ePole'));
    state.G = g;
    $('err').textContent = '';
    setTimes();
    $('rTb').value = state.tb;
    $('nTb').value = +returnTime.toPrecision(3);
    const r = state.rt;
    $('rRt').min = Math.log10(100 / timeEnd) - 1;
    $('rRt').max = Math.log10(100 / timeEnd) + 2;
    if (!state.rtSet) {
      setRateLimit(+(2000 / timeEnd).toPrecision(2));
    }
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
  state.unit = e[3];
  setGain(e[4]);
  setIntegralTime(e[5]);
  setDerivativeTime(0);
  state.ttAuto = true;
  updateTrackingTime();
  const g = parseRational(e[1]);
  setSetpointStep(controllerSign(g.n, g.d) < 0 ? -20 : 20);
  state.rtSet = false;
  setG();
}
exampleButtons(EXAMPLES, e => loadExample(e[0]));
$('gin').addEventListener('change', () => {
  state.ej = null;
  setG();
});
$('nLd').addEventListener('change', () => {
  const v = parseFloat($('nLd').value);
  if (!(v >= 0)) {
    $('nLd').value = state.Ld;
    return;
  }
  state.Ld = v;
  state.ej = null;
  setG();
});
$('rRt').addEventListener('input', () => {
  state.rtSet = true;
});
$('nRt').addEventListener('change', () => {
  state.rtSet = true;
});
$('rate').addEventListener('change', e => {
  state.rate = e.target.checked;
  updateControls();
  draw();
});
$('awOn').addEventListener('click', () => {
  state.aw = !state.aw;
  updateControls();
  draw();
});
$('awM').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  state.m = b.dataset.m;
  if (!state.aw) state.aw = true;
  updateControls();
  draw();
});
window.onLang = () => {
  updateControls();
  if (state.G) draw();
  else setG();
};
applyI18n();
setMaxOutput(80);
setMinOutput(0);
loadExample('h');
redrawOnResize([$('c1')], draw);

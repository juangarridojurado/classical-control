/* @include dom examples format canvas pointer polynomial complex transfer-function specs */

/** Examples: [key, G(s)]. */
const EXAMPLES = [
  ['a', '1/(s(s+2))'],
  ['b', '1/(s(s+1)(s+3))'],
  ['c', '(s+2)/(s(s+1))'],
  ['d', '(s+3)/((s+1)(s^2+2s+5))']
];

/**
 * Current state. G: transfer function {n, d}; s: test point s₀; ej: example; dom: visible area of the plane; loc:
 * points of the root locus [re, im, K]; k0: leading gain; P, Z: poles and zeros.
 */
const state = { G: null, s: [-1, 1], ej: 'a', dom: null, loc: null, k0: 1, P: [], Z: [] };

/** Number as shown in the texts of this tool. */
const formatValue = v => formatNumber(v, 4);

/** Radians to degrees. */
const toDegrees = r => (r * 180) / Math.PI;

/** Angle of the vector from p to s, measured from the horizontal, in (−180°, 180°]. */
const angleFrom = (s, p) => Math.atan2(s[1] - p[1], s[0] - p[0]);

/**
 * Angle and magnitude conditions at s: vectors (rows), total angle sa, nearest odd multiple of 180° tgt, error err and
 * gain K. at: 'z' or 'p' if s is a zero or a pole of G(s), where the angle is not defined and the locus ends or starts.
 */
function evaluateConditions(s) {
  let sa = 0,
    pl = 1,
    zl = 1;
  const rows = [];
  for (const z of state.Z) {
    const a = angleFrom(s, z),
      l = Math.hypot(s[0] - z[0], s[1] - z[1]);
    sa += a;
    zl *= l;
    rows.push({ t: 'z', p: z, a, l });
  }
  for (const p of state.P) {
    const a = angleFrom(s, p),
      l = Math.hypot(s[0] - p[0], s[1] - p[1]);
    sa -= a;
    pl *= l;
    rows.push({ t: 'p', p, a, l });
  }
  if (state.k0 < 0) sa += Math.PI;
  const zero = rows.some(r => r.t === 'z' && r.l < 1e-9),
    pole = rows.some(r => r.t === 'p' && r.l < 1e-9);
  if (zero !== pole) return { rows, sa, tgt: sa, err: 0, K: zero ? Infinity : 0, at: zero ? 'z' : 'p' };
  // error with respect to the nearest odd multiple of 180°
  const k = Math.round((sa / Math.PI - 1) / 2),
    tgt = (2 * k + 1) * Math.PI,
    err = sa - tgt;
  return { rows, sa, tgt, err, K: pl / (Math.abs(state.k0) * zl) };
}

/**
 * Decades [low, high] of the gains of the locus: those that take the poles from their open-loop position to one far from
 * all the poles and zeros.
 */
function gainDecades() {
  const { n, d } = state.G,
    sizes = state.P.concat(state.Z)
      .map(([re, im]) => Math.hypot(re, im))
      .filter(m => m > 1e-9);
  if (!sizes.length) return [-3, 4];
  // gain of a point of the plane that is not on the axes, at the distance r
  const gainAt = r => {
    const s = [-0.6 * r, 0.8 * r],
      [a, b] = [polyEval(d, s), polyEval(n, s)];
    return Math.log10(Math.hypot(...a) / Math.hypot(...b));
  };
  const mean = Math.log10(
      (sizes.reduce((a, b) => a + b) / sizes.length) ** (d.length - n.length) / Math.abs(state.k0)
    ),
    decade = Math.floor(mean);
  return [
    Math.max(decade - 14, Math.min(decade - 3, Math.floor(gainAt(0.01 * Math.min(...sizes))))),
    Math.min(decade + 10, Math.max(decade + 4, Math.ceil(gainAt(3 * Math.max(...sizes)))))
  ];
}

/** Points of the root locus for a logarithmic grid of gains. */
function rootLocus() {
  const pts = [];
  const ks = [],
    [low, high] = gainDecades(),
    steps = Math.round((1500 * (high - low)) / 7);
  for (let i = 0; i <= steps; i++) ks.push(10 ** (low + ((high - low) * i) / steps));
  for (const K of ks) for (const r of polyRoots(polyAdd(state.G.d, polyScale(state.G.n, K)))) pts.push([r[0], r[1], K]);
  return pts;
}

// ---------- drawing
/** Scale of the last drawing of the plane. */
let planeScale = null;

/**
 * Enlarge the visible area to include the active specifications and, if withS, s₀ when it is close to the edge. It
 * only grows; it restarts when G changes.
 */
function growPlane(withS) {
  const SP = readSpecs();
  let { x0, x1, y } = state.dom;
  if (SP.wd != null) y = Math.max(y, SP.wd * 1.2);
  if (SP.wn != null) {
    x0 = Math.min(x0, -SP.wn * 1.15);
    y = Math.max(y, SP.wn * 1.15);
  }
  if (SP.sg != null) x0 = Math.min(x0, -SP.sg * 1.2);
  if (withS && planeScale) {
    const s = state.s,
      vx0 = -planeScale.cx / planeScale.sc,
      vx1 = (planeScale.W - planeScale.cx) / planeScale.sc,
      vy = planeScale.cy / planeScale.sc,
      wx = vx1 - vx0;
    if (s[0] < vx0 + 0.08 * wx) x0 = Math.min(x0, s[0] - 0.25 * wx);
    if (s[0] > vx1 - 0.08 * wx) x1 = Math.max(x1, s[0] + 0.25 * wx);
    if (Math.abs(s[1]) > 0.92 * vy) y = Math.max(y, Math.abs(s[1]) + 0.25 * vy);
  }
  state.dom = { x0, x1, y };
}

/** Redraw the plane and update the tables. */
function draw() {
  if (!state.G) return;
  const [x, W, H] = prepareCanvas($('cs'));
  const D = state.dom,
    p = 10,
    sc = Math.min((W - 2 * p) / (D.x1 - D.x0), (H - 2 * p) / (2 * D.y)),
    cx = W / 2 - ((D.x0 + D.x1) / 2) * sc,
    cy = H / 2,
    X = v => cx + v * sc,
    Y = v => cy - v * sc;
  planeScale = { cx, cy, sc, W, H };
  const line2 = cssColor('--line2'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB'),
    cA = cssColor('--cA'),
    cR = cssColor('--cR');
  x.fillStyle = cssColor('--bg');
  x.fillRect(0, 0, W, H);
  const xr0 = -cx / sc,
    xr1 = (W - cx) / sc,
    yr = H / 2 / sc,
    st = niceStep((xr1 - xr0) / 8);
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
    if (Math.abs(v) > st / 2) x.fillText(String(+v.toPrecision(6)).replace('-', '−'), X(v), Y(0) + 13);
  x.textAlign = 'left';
  for (let v = Math.ceil(-yr / st) * st; v <= yr; v += st)
    if (Math.abs(v) > st / 2 && Y(v) > 20)
      x.fillText((v < 0 ? '−j' : 'j') + +Math.abs(v).toPrecision(6), X(0) + 4, Y(v) + 4);
  x.textAlign = 'right';
  x.fillText('σ', W - 4, Y(0) - 5);
  x.textAlign = 'left';
  x.fillText('jω', X(0) + 5, 12);
  // specifications: shaded area that does not meet them, and dashed lines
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
      const th = Math.acos(Math.min(1, SP.xi)),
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
    x.globalAlpha = 0.1;
    x.drawImage(oc, 0, 0, oc.width, oc.height, 0, 0, W, H);
    x.restore();
    x.strokeStyle = acc;
    x.fillStyle = acc;
    x.lineWidth = 1.3;
    x.setLineDash([6, 4]);
    x.font = '11.5px Geist,system-ui,sans-serif';
    if (SP.xi != null) {
      const th = Math.acos(Math.min(1, SP.xi)),
        R = (2 * Math.max(W, H)) / sc;
      for (const sg of [1, -1]) {
        x.beginPath();
        x.moveTo(X(0), Y(0));
        x.lineTo(X(-R * Math.cos(th)), Y(sg * R * Math.sin(th)));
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
      for (const sg of [1, -1]) {
        x.beginPath();
        x.moveTo(0, Y(sg * SP.wd));
        x.lineTo(X(0), Y(sg * SP.wd));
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
  if ($('lr').checked) {
    x.fillStyle = cR;
    for (const [re, im] of state.loc) {
      x.fillRect(X(re) - 1, Y(im) - 1, 2, 2);
    }
  }
  const E = evaluateConditions(state.s),
    s = state.s;
  // vectors and angles
  E.rows.forEach((r, i) => {
    const c = r.t === 'z' ? cA : cB,
      a = X(r.p[0]),
      b = Y(r.p[1]);
    x.strokeStyle = c;
    x.fillStyle = c;
    x.lineWidth = 1.6;
    x.beginPath();
    x.moveTo(a, b);
    x.lineTo(X(s[0]), Y(s[1]));
    x.stroke();
    x.setLineDash([3, 3]);
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(a, b);
    x.lineTo(a + 34, b);
    x.stroke();
    x.setLineDash([]);
    const ra = 16 + 6 * (i % 3);
    x.lineWidth = 1.4;
    x.beginPath();
    x.arc(a, b, ra, 0, -r.a, r.a > 0);
    x.stroke();
    x.font = '11.5px Geist,system-ui,sans-serif';
    x.textAlign = 'left';
    const am = -r.a / 2;
    x.fillText(
      `${formatValue(toDegrees(r.a))}°`,
      a + (ra + 4) * Math.cos(am),
      b + (ra + 4) * Math.sin(am) + (r.a >= 0 ? -2 : 10)
    );
  });
  // poles and zeros
  for (const [re, im] of state.Z) {
    x.strokeStyle = cA;
    x.lineWidth = 2.4;
    x.beginPath();
    x.arc(X(re), Y(im), 6, 0, 7);
    x.stroke();
  }
  for (const [re, im] of state.P) {
    x.strokeStyle = ink;
    x.lineWidth = 2.6;
    const a = X(re),
      b = Y(im);
    x.beginPath();
    x.moveTo(a - 6, b - 6);
    x.lineTo(a + 6, b + 6);
    x.moveTo(a + 6, b - 6);
    x.lineTo(a - 6, b + 6);
    x.stroke();
  }
  // test point
  const ok = Math.abs(toDegrees(E.err)) < 0.5;
  x.fillStyle = ok ? cA : acc;
  x.strokeStyle = cssColor('--card');
  x.lineWidth = 2;
  x.beginPath();
  x.arc(X(s[0]), Y(s[1]), 7, 0, 7);
  x.fill();
  x.stroke();
  x.fillStyle = ink;
  x.font = '600 12.5px Geist,system-ui,sans-serif';
  x.textAlign = 'left';
  x.fillText('s₀', X(s[0]) + 10, Y(s[1]) - 8);
  updateResults(E);
}

/** Table that compares s₀ with the specifications. */
function updateSpecTable() {
  const s = state.s,
    sg = -s[0],
    wd = Math.abs(s[1]),
    wn = Math.hypot(s[0], s[1]),
    xi = wn > 0 ? sg / wn : 0,
    SP = readSpecs();
  const Mp = xi > 0 && xi < 1 ? 100 * Math.exp((-Math.PI * xi) / Math.sqrt(1 - xi * xi)) : xi >= 1 ? 0 : null,
    tp = wd > 1e-9 ? Math.PI / wd : null,
    tr = wn > 0 ? 1.8 / wn : null,
    ts = sg > 0 ? 4 / sg : null;
  const c = (on, ok) => (on ? `<td class="${ok ? 'ok' : 'ko'}">${ok ? '✓' : '✗'}</td>` : '<td>—</td>');
  let h = `<tr><th></th><th>s₀</th><th></th></tr>`;
  h += `<tr><td>M<sub>p</sub> · ξ</td><td>${Mp != null ? formatValue(Mp) + ' %' : '—'} · ${formatValue(xi)}</td>${c(SP.xi != null, xi >= SP.xi)}</tr>`;
  h += `<tr><td>t<sub>p</sub> · ω<sub>d</sub></td><td>${tp != null ? formatValue(tp) + ' s' : '—'} · ${formatValue(wd)} rad/s</td>${c(SP.wd != null, wd >= SP.wd)}</tr>`;
  h += `<tr><td>t<sub>r</sub> · ω<sub>n</sub></td><td>${formatValue(tr)} s · ${formatValue(wn)} rad/s</td>${c(SP.wn != null, wn >= SP.wn)}</tr>`;
  h += `<tr><td>t<sub>s</sub> · σ</td><td>${ts != null ? formatValue(ts) + ' s' : '—'} · ${formatValue(sg)} s⁻¹</td>${c(SP.sg != null, sg >= SP.sg)}</tr>`;
  $('st').innerHTML = h;
}

/** Tables and texts with the angle and magnitude conditions. */
function updateResults(E) {
  const s = state.s,
    angle = r => (r.l < 1e-9 ? '—' : formatValue(toDegrees(r.a)) + '°');
  updateSpecTable();
  let h = `<tr><th></th><th>${tr('ang')}</th><th>${tr('len')}</th></tr>`;
  for (const r of E.rows) {
    const lab =
      (r.t === 'z' ? 'z' : 'p') +
      ` = ${formatValue(r.p[0])}${Math.abs(r.p[1]) > 1e-9 ? (r.p[1] > 0 ? ' + j' : ' − j') + formatValue(Math.abs(r.p[1])) : ''}`;
    h += `<tr class="${r.t}"><td>${r.t === 'z' ? '○' : '×'} ${lab}</td><td>${r.t === 'z' ? 'θ' : 'φ'} = ${angle(r)}</td><td>${formatValue(r.l)}</td></tr>`;
  }
  $('tb').innerHTML = h;
  const zs = E.rows.filter(r => r.t === 'z').map(angle),
    ps = E.rows.filter(r => r.t === 'p').map(angle);
  $('ar').innerHTML =
    `<b>${tr('argC')}</b><br>∠G(s₀) = ${zs.length ? '(' + zs.join(' + ') + ')' : '0'} − (${ps.join(' + ')})${state.k0 < 0 ? ' + 180°' : ''} = ` +
    (E.at ? `<b>—</b><br>${tr('undef')}` : `<b>${formatValue(toDegrees(E.sa))}°</b><br>${tr('tgt')} ${formatValue(toDegrees(E.tgt))}° &nbsp;→&nbsp; ${tr('errL')} ${Math.abs(toDegrees(E.err)) < 0.005 ? '0' : (+toDegrees(E.err).toFixed(2)).toString().replace('-', '−')}°`);
  const ok = Math.abs(toDegrees(E.err)) < 0.5,
    vd = $('vd');
  vd.className = 'verd ' + (ok ? 'ok' : 'no');
  vd.textContent = E.at ? tr(E.at === 'z' ? 'atZ' : 'atP') : ok ? tr('yes') : tr('no');
  const pl = E.rows.filter(r => r.t === 'p').map(r => formatValue(r.l)),
    zl = E.rows.filter(r => r.t === 'z').map(r => formatValue(r.l));
  $('md').innerHTML =
    `<b>${tr('modC')}</b><br>K = ${Math.abs(state.k0 - 1) > 1e-12 ? '1/|' + formatValue(state.k0) + '| · ' : ''}(${pl.join(' · ')})${zl.length ? ' / (' + zl.join(' · ') + ')' : ''} ${E.at === 'z' ? '→' : '='} <b>${formatValue(E.K)}</b>` +
    (ok ? '' : `<p class="note">${tr('modN')}</p>`);
  // check: closed-loop poles with that K
  let ck = '';
  if (ok && E.at !== 'z') {
    const rs = polyRoots(polyAdd(state.G.d, polyScale(state.G.n, E.K)));
    let best = Infinity;
    for (const r of rs) best = Math.min(best, Math.hypot(r[0] - s[0], r[1] - s[1]));
    ck = `<p class="note">${tr('chk').replace('{k}', formatValue(E.K))}: ${rs.map(r => formatValue(r[0]) + (Math.abs(r[1]) > 1e-6 ? (r[1] > 0 ? ' + j' : ' − j') + formatValue(Math.abs(r[1])) : '')).join(' · ')} ${best < 1e-2 * (1 + Math.hypot(...s)) ? '✓' : ''}</p>`;
  }
  $('ck').innerHTML = ck;
  $('nS').value = +s[0].toPrecision(4);
  $('nW').value = +s[1].toPrecision(4);
}

// ---------- controls
/** Read a new G(s). ej: key of the example, if it is one. */
function setG(txt, ej) {
  try {
    const g = parseTransferFunction(txt);
    state.G = g;
    state.ej = ej || null;
    $('gin').value = txt;
    $('err').textContent = '';
    markPressed($('ej'), 'k', state.ej);
    state.P = polyRoots(g.d).map(r => (Math.abs(r[1]) < 1e-9 ? [r[0], 0] : r));
    state.Z = g.n.length > 1 ? polyRoots(g.n).map(r => (Math.abs(r[1]) < 1e-9 ? [r[0], 0] : r)) : [];
    state.k0 = g.n[g.n.length - 1] / g.d[g.d.length - 1];
    state.loc = rootLocus();
    let x0 = 0,
      x1 = 0,
      y = 0;
    for (const [re, im] of state.P.concat(state.Z)) {
      x0 = Math.min(x0, re);
      x1 = Math.max(x1, re);
      y = Math.max(y, Math.abs(im));
    }
    const sp = Math.max(x1 - x0, 2 * y, 2);
    state.dom = { x0: x0 - 0.35 * sp, x1: Math.max(x1, 0) + 0.35 * sp, y: Math.max(y, 0.4 * sp) + 0.25 * sp };
    growPlane(false);
    state.s = [(x0 + x1) / 2 + 0.17 * sp, Math.max(y, 0.3 * sp) + 0.15 * sp];
    draw();
  } catch (e) {
    $('err').textContent = e.message;
  }
}
exampleButtons(EXAMPLES, e => setG(e[1], e[0]));
$('gin').addEventListener('change', () => setG($('gin').value));
$('lr').addEventListener('change', draw);
linkSpecs(() => {
  growPlane(false);
  draw();
});
for (const id of ['nS', 'nW'])
  $(id).addEventListener('change', () => {
    const a = parseFloat($('nS').value),
      b = parseFloat($('nW').value);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      state.s = [a, b];
      growPlane(true);
      draw();
    }
  });
$('sn').addEventListener('click', () => {
  let best = null,
    bd = Infinity;
  for (const [re, im] of state.loc) {
    const d = Math.hypot(re - state.s[0], im - state.s[1]);
    if (d < bd) {
      bd = d;
      best = [re, im];
    }
  }
  if (best) {
    state.s = best;
    growPlane(true);
    draw();
  }
});
{
  const cv = $('cs');
  let dn = false;
  const mv = e => {
    if (!planeScale) return;
    const [px, py] = canvasPoint(cv, e);
    state.s = [(px - planeScale.cx) / planeScale.sc, (planeScale.cy - py) / planeScale.sc];
    draw();
  };
  const near = (px, py) =>
    !!planeScale &&
    Math.hypot(px - (planeScale.cx + state.s[0] * planeScale.sc), py - (planeScale.cy - state.s[1] * planeScale.sc)) <=
      24;
  keepScrollUnless(cv, near);
  cv.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' && !near(...canvasPoint(cv, e))) return;
    dn = true;
    cv.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') mv(e);
  });
  cv.addEventListener('pointermove', e => {
    if (dn) mv(e);
  });
  cv.addEventListener('pointerup', () => {
    if (dn) {
      dn = false;
      growPlane(true);
      draw();
    }
  });
  cv.addEventListener('pointercancel', () => (dn = false));
}
window.onLang = () => draw();
applyI18n();
setG(EXAMPLES[0][1], 'a');
redrawOnResize([$('cs')], draw);

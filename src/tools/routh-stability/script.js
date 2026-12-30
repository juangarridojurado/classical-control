/* @include dom examples canvas polynomial transfer-function plant jw-axis */

/** Exponent k as HTML (nothing for 1). */
const superscriptTag = k => (k === 1 ? '' : `<sup>${k}</sup>`);

/** Copy without the zero coefficients of highest degree. */
const dropZeros = p => p.slice(0, Math.max(1, p.length - [...p].reverse().findIndex(c => c)));

/** Real roots of a polynomial. */
function realRoots(p) {
  p = dropZeros(p);
  if (p.length < 2) return [];
  return polyRoots(p)
    .filter(([re, im]) => Math.abs(im) <= 1e-6 * Math.abs(re))
    .map(([re]) => re);
}

// ---------- rational functions {n, d} in one variable (K or ε), with ascending coefficients
/** Monic polynomial with the given roots. */
function polyFromRoots(rs) {
  let p = [1];
  for (const [re, im] of rs) {
    if (Math.abs(im) <= 1e-9 * (1 + Math.abs(re))) p = polyMul(p, [-re, 1]);
    else if (im > 0) p = polyMul(p, [re * re + im * im, -2 * re, 1]);
  }
  return p;
}

/** Cancel common factors of a rational function. */
function simplify(r) {
  if (r.n.every(c => !c)) return { n: [0], d: [1] };
  let n = dropZeros(r.n),
    d = dropZeros(r.d);
  if (n.length > 1 && d.length > 1) {
    const rn = polyRoots(n),
      rd = polyRoots(d);
    let cut = false;
    for (let i = rn.length - 1; i >= 0; i--) {
      const j = rd.findIndex(
        q => Math.hypot(q[0] - rn[i][0], q[1] - rn[i][1]) <= 1e-6 * Math.hypot(rn[i][0], rn[i][1])
      );
      if (j >= 0) {
        rn.splice(i, 1);
        rd.splice(j, 1);
        cut = true;
      }
    }
    if (cut) {
      n = polyScale(polyFromRoots(rn), n[n.length - 1]);
      d = polyScale(polyFromRoots(rd), d[d.length - 1]);
    }
  }
  if (d.length === 1) {
    n = polyScale(n, 1 / d[0]);
    d = [1];
  }
  return { n, d };
}

/**
 * rationalZero: The rational function 0.
 * rationalConst: A constant as a rational function.
 */
const rationalZero = () => ({ n: [0], d: [1] }),
  rationalConst = v => ({ n: [v], d: [1] });

/**
 * Difference of rational functions in one variable. A coefficient is zero if both terms cancel, whatever their size:
 * the array may have elements of very different sizes.
 */
const rationalSub = (a, b) =>
  simplify({ n: polyCancel(polyMul(a.n, b.d), polyMul(b.n, a.d), 1e-9), d: polyMul(a.d, b.d) });

/** Product. */
const rationalProduct = (a, b) => simplify({ n: polyMul(a.n, b.n), d: polyMul(a.d, b.d) });

/** Quotient. */
const rationalQuotient = (a, b) => simplify({ n: polyMul(a.n, b.d), d: polyMul(a.d, b.n) });

/** Product by a number. */
const rationalScale = (a, k) => ({ n: polyScale(a.n, k), d: a.d });

/** True if it is zero. */
const isZero = a => a.n.every(c => !c);

/** Value of a rational function at v. */
const rationalValue = (a, v) => {
  const ev = p => p.reduceRight((s, c) => s * v + c, 0);
  return ev(a.n) / ev(a.d);
};

/** Sign of the first non-zero coefficient. */
const lowestSign = p => Math.sign(p.find(c => c) || 0);

/** Sign when ε → 0⁺. */
const signForSmallEpsilon = a => lowestSign(a.n) * lowestSign(a.d);

// ---------- Routh array
/**
 * Routh array over rational functions. c: coefficients in descending powers of s; eps: a zero in the first column may
 * be replaced by ε. Returns rows, info of each row (aux: auxiliary polynomial, eps) and fail, the row where it could
 * not continue.
 */
function routhArray(c, eps) {
  const n = c.length - 1,
    w = Math.floor(n / 2) + 1,
    rows = [],
    info = [];
  const r0 = [],
    r1 = [];
  for (let j = 0; j < w; j++) {
    r0.push(c[2 * j] || rationalZero());
    r1.push(c[2 * j + 1] || rationalZero());
  }
  rows.push(r0);
  info.push({});
  if (n === 0) return { rows, info, n };
  rows.push(r1);
  info.push({});
  const fix = i => {
    const row = rows[i],
      m = n - i,
      cnt = Math.floor(m / 2) + 1;
    if (row.slice(0, cnt).every(isZero)) {
      const pp = rows[i - 1],
        A = [];
      for (let j = 0; j <= Math.floor((m + 1) / 2); j++) A.push(pp[j]);
      info[i].aux = { A, p: m + 1 };
      for (let j = 0; j < w; j++) row[j] = j < cnt ? rationalScale(pp[j], m + 1 - 2 * j) : rationalZero();
    }
    if (isZero(row[0])) {
      if (!eps) return false;
      row[0] = { n: [0, 1], d: [1] };
      info[i].eps = true;
    }
    return true;
  };
  if (!fix(1)) return { rows, info, n, fail: 1 };
  for (let i = 2; i <= n; i++) {
    const p = rows[i - 1],
      pp = rows[i - 2],
      row = [];
    for (let j = 0; j < w; j++)
      row.push(
        rationalQuotient(
          rationalSub(
            rationalProduct(p[0], pp[j + 1] || rationalZero()),
            rationalProduct(pp[0], p[j + 1] || rationalZero())
          ),
          p[0]
        )
      );
    rows.push(row);
    info.push({});
    if (!fix(i)) return { rows, info, n, fail: i };
  }
  return { rows, info, n };
}

// ---------- format
/** Number as shown in the texts of this tool. */
const formatValue = v => {
  if (Math.abs(v) < 1e-12) return '0';
  const r = Math.round(v);
  if (Math.abs(v - r) < 1e-9 * Math.max(1, Math.abs(v))) return String(r).replace('-', '−');
  return String(+v.toPrecision(4)).replace('-', '−');
};

/** Polynomial p in the variable v as text. desc: from the highest to the lowest power. */
function formatPolynomial(p, v, desc) {
  const ts = [];
  p.forEach((c, k) => {
    if (Math.abs(c) > 1e-12) ts.push([c, k]);
  });
  if (!ts.length) return '0';
  if (desc || (ts[0][0] < 0 && ts.some(t => t[0] > 0))) ts.reverse();
  return ts
    .map(([c, k], i) => {
      const a = Math.abs(c),
        s = c < 0 ? (i ? ' − ' : '−') : i ? ' + ' : '';
      const body = k === 0 ? formatValue(a) : (Math.abs(a - 1) < 1e-12 ? '' : formatValue(a)) + v + superscriptTag(k);
      return s + body;
    })
    .join('');
}

/** Number of non-zero terms. */
const countTerms = p => p.filter(c => Math.abs(c) > 1e-12).length;

/** Greatest common divisor. */
const gcd = (a, b) => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a;
};

/** Scale numerator and denominator to get integers, if possible. */
function withIntegers(r) {
  const all = r.n.concat(r.d);
  for (let m = 1; m <= 120; m++) {
    if (all.every(c => Math.abs(c * m - Math.round(c * m)) < 1e-7 * Math.abs(c * m) || !c)) {
      let n = r.n.map(c => Math.round(c * m)),
        d = r.d.map(c => Math.round(c * m));
      let g = 0;
      for (const c of n.concat(d)) if (c) g = gcd(g, c);
      if (g > 1) {
        n = n.map(c => c / g);
        d = d.map(c => c / g);
      }
      const ld =
        d
          .slice()
          .reverse()
          .find(c => c) || 1;
      if (ld < 0) {
        n = n.map(c => -c);
        d = d.map(c => -c);
      }
      return { n, d };
    }
  }
  return r;
}

/** Rational function in the variable v as text. */
function formatRational(r, v, desc) {
  if (isZero(r)) return '0';
  const f = withIntegers(r);
  if (f.d.length === 1 && f.d[0] === 1) return formatPolynomial(f.n, v, desc);
  const ns = formatPolynomial(f.n, v, desc),
    ds = formatPolynomial(f.d, v, desc);
  return (countTerms(f.n) > 1 ? `(${ns})` : ns) + '/' + (countTerms(f.d) > 1 ? `(${ds})` : ds);
}

/** Simple fraction {p, q, v} equal to a number, or null. */
function toFraction(v) {
  for (let q = 1; q <= 60; q++) {
    const p = Math.round(v * q);
    if (Math.abs(v - p / q) <= Math.max(1e-9 * Math.min(1, Math.abs(v)), 1e-13 * Math.abs(v))) return { p, q, v: p / q };
  }
  return null;
}

/** Critical gain as text, with its fraction if it has one. */
function formatGain(v) {
  const f = toFraction(v);
  if (f && f.q > 1) return `${formatValue(f.p)}/${f.q} ≈ ${formatValue(v)}`;
  return formatValue(f ? f.v : v);
}

/** Number as text. */
const formatNumberText = v => formatValue(v);

/** Complex number as text. */
const formatComplex = ([re, im]) => {
  if (Math.abs(im) < 1e-9 * (1 + Math.abs(re))) return formatNumberText(re);
  return `${formatNumberText(re)} ± j${formatNumberText(Math.abs(im))}`;
};

// ---------- state
/** Examples: [key, G(s), initial K]. */
const EXAMPLES = [
  ['a', '1/(s(s+1)(s+2))', 2],
  ['b', '1/(s+1)^3', 4],
  ['c', '1/(s(s^2+s+1)(s+2))', 1],
  ['d', '(s+3)/(s(s-1))', 0.5],
  ['e', '1/(s(s+1)(s^2+2))', 1],
  ['f', '(s+1)/(s^2(s+4))', 2]
];

/**
 * Current state. G: transfer function {n, d}; txt: its text; K: gain; ej: example; Kmin, Kmax: range of the slider;
 * dom: visible area of the plane; T: time window.
 */
const state = { G: null, txt: EXAMPLES[0][1], K: 2, ej: 'a', Kmin: 0, Kmax: 10, dom: null };

/** Coefficients of D(s) + K·N(s): [d_i, n_i] in ascending powers. */
function characteristicParts() {
  const { n, d } = state.G,
    L = d.length,
    out = [];
  for (let i = 0; i < L; i++) out.push([d[i] || 0, n[i] || 0]);
  return out;
}

/** Characteristic polynomial for a value of K. */
const characteristicPolynomial = K =>
  polyCancel(
    state.G.d,
    state.G.n.map(b => -K * b),
    1e-12
  );

/** Closed-loop poles for a value of K. */
function closedLoopPoles(K) {
  return polyRoots(characteristicPolynomial(K));
}

/**
 * Position of a pole: −1 in the left half-plane, 0 on the jω axis and 1 in the right half-plane. tolerance: real part of
 * the poles taken as on the axis, relative to their modulus.
 */
const poleSide = ([re, im], tolerance = 1e-9) => (Math.abs(re) <= tolerance * Math.hypot(re, im) ? 0 : Math.sign(re));

/** True if the closed loop is stable for a value of K. */
function isStableAt(K, tolerance) {
  const c = characteristicPolynomial(K);
  return c[c.length - 1] !== 0 && polyRoots(c).every(p => poleSide(p, tolerance) < 0);
}

/**
 * Gains for which some closed-loop pole may change of half-plane: with a pole at s = 0, at infinity or at ±jω. Some of
 * them do not change the stability.
 */
function candidateGains() {
  const { n, d } = state.G,
    out = [],
    order = d.length - 1;
  if (n[0]) out.push(-d[0] / n[0]);
  if (n.length > order) out.push(-d[order] / n[order]);
  const g = axisPolynomial(n, d);
  let points = realRoots(g)
    .filter(u => u > 0)
    .map(u => [0, Math.sqrt(u)]);
  if (g.every(v => !v)) {
    // the poles move along the jω axis: they enter and leave it at breakaway points
    const slope = p => p.slice(1).map((v, i) => v * (i + 1)),
      times = (a, b) => (a.length && b.length ? polyMul(a, b) : [0]);
    points = polyRoots(polyCancel(times(slope(d), n), times(d, slope(n)))).filter(p => p[1] > 0 && poleSide(p) === 0);
  }
  for (const [, w] of points) {
    const value = p => [0, 1].map(k => p.reduce((sum, v, i) => (i % 2 === k ? sum + v * (i & 2 ? -1 : 1) * w ** i : sum), 0)),
      [a, b] = value(d),
      [c, e] = value(n),
      size = c * c + e * e;
    if (size) out.push(-(a * c + b * e) / size);
  }
  return out.filter(Number.isFinite);
}

/** Intervals iv of K with a stable closed loop, critical gains crit and all the candidate limits B. */
function stableIntervals() {
  let B = candidateGains()
    .map(v => (v ? snapToFraction(v) : 0))
    .sort((x, y) => x - y);
  B = B.filter((v, i) => i === 0 || Math.abs(v - B[i - 1]) > 1e-8 * Math.max(Math.abs(v), Math.abs(B[i - 1])));
  const iv = [];
  if (!B.length) {
    if (isStableAt(0)) iv.push([-Infinity, Infinity]);
  } else {
    const pts = [[-Infinity, B[0], B[0] - 1 - Math.abs(B[0])]];
    for (let i = 0; i < B.length - 1; i++) pts.push([B[i], B[i + 1], (B[i] + B[i + 1]) / 2]);
    pts.push([B[B.length - 1], Infinity, B[B.length - 1] + 1 + Math.abs(B[B.length - 1])]);
    for (const [lo, hi, mid] of pts)
      if (isStableAt(mid)) {
        // two intervals are only one if the loop is also stable between them, and not just marginally stable
        if (iv.length && iv[iv.length - 1][1] === lo && isStableAt(lo, 1e-6)) iv[iv.length - 1][1] = hi;
        else iv.push([lo, hi]);
      }
  }
  const crit = [];
  for (const [lo, hi] of iv) for (const v of [lo, hi]) if (Number.isFinite(v) && !crit.includes(v)) crit.push(v);
  return { iv, crit, B };
}
let analysis = null;

// ---------- HTML of the array
/** HTML of a Routh array and number of sign changes. mode: 'n' (numbers, variable ε) or 's' (symbols, variable K). */
function arrayHtml(T, mode, Kv) {
  let h = '';
  const n = T.n;
  let prevS = null,
    changes = 0;
  for (let i = 0; i < T.rows.length; i++) {
    const m = n - i,
      cnt = Math.floor(m / 2) + 1,
      row = T.rows[i];
    if (T.fail != null && i > T.fail) break;
    const failed = T.fail === i;
    let cells = '';
    for (let j = 0; j < cnt; j++) {
      const x = row[j];
      let txt,
        cls = j === 0 ? 'c1' : '';
      if (failed && j === 0) txt = '0';
      else
        txt =
          mode === 'n'
            ? x.n.length > 1 || x.d.length > 1
              ? formatRational(x, 'ε', true)
              : formatNumberText(rationalValue(x, 0))
            : formatRational(x, 'K', false);
      let sg = 0;
      if (mode === 'n' && j === 0 && !failed) {
        sg = signForSmallEpsilon(x);
        if (sg < 0) cls += ' neg';
      }
      cells += `<td class="${cls}">${txt}</td>`;
    }
    let ch = '';
    if (mode === 'n' && !failed) {
      const sg = signForSmallEpsilon(row[0]);
      if (prevS !== null && sg && prevS && sg !== prevS) {
        changes++;
        ch = tr('chg');
      }
      if (sg) prevS = sg;
    }
    h += `<tr class="${T.info[i].aux ? 'aux' : ''}"><td class="p">s${superscriptTag(m) || ''}${m === 1 ? '' : ''}</td>${cells}${'<td></td>'.repeat(Math.floor(n / 2) + 1 - cnt)}<td class="ch">${ch}</td></tr>`;
  }
  return { h, changes };
}

/** Notes about the special cases of the array (zero row or zero in the first column). */
function specialCaseNotes(T, mode) {
  let o = '';
  T.info.forEach((f, i) => {
    const m = T.n - i,
      v = mode === 'n' ? 'ε' : 'K';
    const fx = x =>
      mode === 'n'
        ? x.n.length > 1 || x.d.length > 1
          ? formatRational(x, 'ε', true)
          : formatNumberText(rationalValue(x, 0))
        : formatRational(x, 'K', false);
    if (f.aux) {
      const A = f.aux.A.map((x, j) => {
        const p = f.aux.p - 2 * j,
          c = fx(x);
        const cc = /[+−]/.test(c.slice(1)) ? `(${c})` : c;
        return p === 0 ? c : (c === '1' ? '' : c === '−1' ? '−' : cc) + 's' + superscriptTag(p);
      })
        .join(' + ')
        .replace(/\+ −/g, '− ');
      o += `<p class="note">${tr('auxN')
        .replace('{p}', 's' + superscriptTag(m))
        .replace('{A}', A)}</p>`;
    }
    if (f.eps) o += `<p class="note">${tr('epsN').replace('{p}', 's' + superscriptTag(m))}</p>`;
  });
  return o;
}

/** Interval of K as text. */
function formatInterval([lo, hi]) {
  const K = 'K';
  if (lo === -Infinity && hi === Infinity) return tr('anyK');
  if (lo === -Infinity) return `${K} &lt; ${formatGain(hi)}`;
  if (hi === Infinity) return `${K} &gt; ${formatGain(lo)}`;
  return `${formatGain(lo)} &lt; ${K} &lt; ${formatGain(hi)}`;
}

/** Intervals of K where r(K) > 0. */
function positiveIntervals(r) {
  const pts = [...realRoots(r.n), ...realRoots(r.d)]
    .sort((a, b) => a - b)
    .filter((v, i, all) => !i || Math.abs(v - all[i - 1]) > 1e-9 * Math.abs(v));
  const iv = [];
  const test = v => rationalValue(r, v) > 0;
  if (!pts.length) return test(0) ? [[-Infinity, Infinity]] : [];
  const seg = [[-Infinity, pts[0], pts[0] - 1 - Math.abs(pts[0])]];
  for (let i = 0; i < pts.length - 1; i++) seg.push([pts[i], pts[i + 1], (pts[i] + pts[i + 1]) / 2]);
  seg.push([pts[pts.length - 1], Infinity, pts[pts.length - 1] + 1 + Math.abs(pts[pts.length - 1])]);
  for (const [lo, hi, mid] of seg)
    if (test(mid)) {
      iv.push([lo, hi]); // the limits are not included, even between two consecutive intervals
    }
  return iv.map(([lo, hi]) => [snapToFraction(lo), snapToFraction(hi)]);
}

/** Replace a number by its simple fraction, if it has one. */
const snapToFraction = v => {
  if (!Number.isFinite(v)) return v;
  const f = toFraction(v);
  return f ? f.v : v;
};

// ---------- s-plane
/** Area of the plane that contains the poles for the whole range of K. */
function planeArea() {
  let r0 = 0,
    r1 = 0,
    im = 0;
  const zs = polyRoots(state.G.n);
  for (let k = 0; k <= 40; k++) {
    const K = state.Kmin + ((state.Kmax - state.Kmin) * k) / 40;
    for (const [re, i] of closedLoopPoles(K)) {
      r0 = Math.min(r0, re);
      r1 = Math.max(r1, re);
      im = Math.max(im, Math.abs(i));
    }
  }
  for (const [re, i] of zs) {
    r0 = Math.min(r0, re);
    r1 = Math.max(r1, re);
    im = Math.max(im, Math.abs(i));
  }
  const span = Math.max(r1 - r0, 2 * im, 1);
  return { re0: r0 - 0.12 * span, re1: Math.max(r1, 0) + 0.12 * span, im: Math.max(im, 0.25 * span) * 1.12 };
}

/** Draw the closed-loop poles. */
function drawPoles(roots_) {
  const [x, W, H] = prepareCanvas($('cp'));
  let D = state.dom;
  for (const [re, im] of roots_)
    if (re < D.re0 || re > D.re1 || Math.abs(im) > D.im) {
      state.dom = D = planeArea();
      break;
    }
  const pad = 8,
    sc = Math.min((W - 2 * pad) / (D.re1 - D.re0), (H - 2 * pad) / (2 * D.im)),
    cx = W / 2 - ((D.re0 + D.re1) / 2) * sc,
    cy = H / 2,
    X = v => cx + v * sc,
    Y = v => cy - v * sc;
  const xr0 = (0 - cx) / sc,
    xr1 = (W - cx) / sc,
    yr = H / 2 / sc;
  const line2 = cssColor('--line2'),
    mute = cssColor('--mute'),
    ink = cssColor('--ink'),
    acc = cssColor('--acc'),
    cB = cssColor('--cB'),
    cA = cssColor('--cA');
  x.fillStyle = cssColor('--bg');
  x.fillRect(0, 0, W, H);
  x.fillStyle = acc;
  x.globalAlpha = 0.07;
  x.fillRect(X(0), 0, W - X(0), H);
  x.globalAlpha = 1;
  const st = niceStep((xr1 - xr0) / 6);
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
  x.font = '11.5px Geist,system-ui,sans-serif';
  x.textAlign = 'center';
  for (let v = Math.ceil(xr0 / st) * st; v <= xr1; v += st)
    if (Math.abs(v) > st / 2) x.fillText(String(+v.toPrecision(6)).replace('-', '−'), X(v), Y(0) + 13);
  x.textAlign = 'left';
  x.fillText('jω', X(0) + 5, 12);
  x.textAlign = 'right';
  x.fillText('σ', W - 4, Y(0) - 5);
  for (let v = Math.ceil(-yr / st) * st; v <= yr; v += st)
    if (Math.abs(v) > st / 2 && Y(v) > 22) {
      x.textAlign = 'left';
      x.fillText((v < 0 ? '−j' : 'j') + +Math.abs(v).toPrecision(6), X(0) + 4, Y(v) + 4);
    }
  for (const [re, im] of polyRoots(state.G.n)) {
    x.strokeStyle = cA;
    x.lineWidth = 2.2;
    x.beginPath();
    x.arc(X(re), Y(im), 6, 0, 7);
    x.stroke();
  }
  for (const [re, im] of roots_) {
    const t = 1e-6 * (1 + Math.hypot(re, im)),
      c = re > t ? acc : re < -t ? ink : cB,
      a = X(re),
      b = Y(im);
    x.strokeStyle = c;
    x.lineWidth = 2.4;
    x.beginPath();
    x.moveTo(a - 6, b - 6);
    x.lineTo(a + 6, b + 6);
    x.moveTo(a + 6, b - 6);
    x.lineTo(a - 6, b + 6);
    x.stroke();
  }
}

// ---------- closed-loop step response
/** Closed-loop step response with gain K in [0, T], or null if the loop is not proper. */
function stepResponse(K, T) {
  const n = polyScale(state.G.n, K),
    d = polyAdd(state.G.d, n);
  if (Math.abs(polyTrim(d)[polyTrim(d).length - 1]) < 1e-12 || polyTrim(d).length < state.G.d.length) return null;
  const fast = Math.max(1e-3, ...polyRoots(d).map(([re, im]) => Math.hypot(re, im)));
  const pl = makePlant(n, d),
    M = 1500,
    dt = T / M,
    sub = Math.max(1, Math.ceil((dt * fast) / 0.3)),
    h = dt / sub;
  const out = [[0, pl.out(pl.x, 1)]];
  for (let k = 1; k <= M; k++) {
    if (sub > 50) pl.jump(1, 1, dt);
    else for (let j = 0; j < sub; j++) pl.step(1, h);
    const y = pl.out(pl.x, 1);
    out.push([k * dt, y]);
    if (!Number.isFinite(y) || Math.abs(y) > 1e8) break;
  }
  return out;
}

/** Fixed time window of each system, from the closed-loop poles for a stable K (or from the open-loop ones). */
function timeWindow() {
  let Kr = null;
  for (const [lo, hi] of analysis.iv) {
    if (lo <= state.K && state.K <= hi) {
      Kr = state.K;
      break;
    }
  }
  if (Kr == null && analysis.iv.length) {
    const [lo, hi] = analysis.iv[0];
    Kr =
      Number.isFinite(lo) && Number.isFinite(hi)
        ? (lo + hi) / 2
        : Number.isFinite(lo)
          ? lo + 1 + Math.abs(lo)
          : hi - 1 - Math.abs(hi);
  }
  let slow = Infinity;
  if (Kr != null) for (const [re] of closedLoopPoles(Kr)) slow = Math.min(slow, Math.abs(re));
  if (!Number.isFinite(slow) || slow < 1e-6) {
    slow = Infinity;
    for (const [re, im] of polyRoots(state.G.d)) {
      const m = Math.hypot(re, im);
      if (m > 1e-6) slow = Math.min(slow, m);
    }
    if (!Number.isFinite(slow)) slow = 1;
    slow *= 0.5;
  }
  return Math.min(roundUp(7.5 / slow), 1e4);
}
let outputAxis = null;

/** Draw the step response. marg: the loop is marginally stable. */
function drawStep(stable, marg) {
  const [x, W, H] = prepareCanvas($('cy'));
  if (!state.T) state.T = timeWindow();
  const T = state.T,
    d = stepResponse(state.K, T);
  const L = 44,
    Rr = 10,
    Tp = 8,
    B = 24;
  const line = cssColor('--line'),
    mute = cssColor('--mute'),
    acc = cssColor('--acc'),
    ink = cssColor('--ink');
  if (d) {
    let lo = 0,
      hi = 0;
    for (const [, y] of d) {
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    if (
      stable &&
      (!outputAxis || lo < outputAxis[0] || hi > outputAxis[1] || hi - lo < 0.3 * (outputAxis[1] - outputAxis[0]))
    ) {
      const sp = Math.max(hi - lo, 1e-3);
      outputAxis = [lo - (lo < -1e-9 ? 0.15 : 0.05) * sp, hi + (hi > 1e-9 ? 0.15 : 0.05) * sp];
    }
  }
  if (!outputAxis) outputAxis = [-0.2, 1.5];
  let [lo, hi] = outputAxis;
  // unstable: the axis opens up to 3 times the stable range, to see how the response grows
  if (!stable && d) {
    const sp = outputAxis[1] - outputAxis[0];
    let a = Infinity,
      b = -Infinity;
    for (const [, y] of d) {
      if (Number.isFinite(y)) {
        a = Math.min(a, y);
        b = Math.max(b, y);
      }
    }
    lo = Math.min(outputAxis[0], Math.max(a, outputAxis[0] - 3 * sp));
    hi = Math.max(outputAxis[1], Math.min(b, outputAxis[1] + 3 * sp));
  }
  const X = t => L + (t / T) * (W - L - Rr),
    Y = v => Tp + ((hi - v) / (hi - lo)) * (H - Tp - B);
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
    x.fillText(+t.toPrecision(6), X(t), H - B + 15);
  }
  const sy = niceStep((hi - lo) / 5);
  for (let v = Math.ceil(lo / sy) * sy; v <= hi + 1e-9; v += sy) {
    x.strokeStyle = line;
    x.beginPath();
    x.moveTo(L, Y(v));
    x.lineTo(W - Rr, Y(v));
    x.stroke();
    x.fillStyle = mute;
    x.textAlign = 'right';
    x.fillText(String(+v.toPrecision(6)).replace('-', '−'), L - 5, Y(v) + 4);
  }
  x.textAlign = 'right';
  x.fillText('t (s)', W - Rr, H - 2);
  x.textAlign = 'left';
  x.fillText('y(t)', L + 4, Tp + 12);
  if (!d) return;
  x.save();
  x.beginPath();
  x.rect(L, Tp, W - L - Rr, H - Tp - B);
  x.clip();
  x.strokeStyle = stable ? ink : marg ? cssColor('--cB') : acc;
  x.lineWidth = 2.2;
  x.beginPath();
  for (let i = 0; i < d.length; i++) {
    const [t, y] = d[i],
      yy = Y(y);
    i ? x.lineTo(X(t), yy) : x.moveTo(X(t), yy);
    if (!(yy > -2 * H && yy < 3 * H)) break;
  }
  x.stroke();
  x.restore();
}

// ---------- update
/** Show everything for the current K. */
function update() {
  const K = state.K;
  let c = characteristicPolynomial(K);
  while (c.length > 2 && !c[c.length - 1]) c.pop();
  const N = c.length - 1;
  // characteristic equation with K
  const P = characteristicParts();
  const terms = [];
  for (let i = N; i >= 0; i--) {
    const [a, b] = P[i];
    if (Math.abs(a) < 1e-12 && Math.abs(b) < 1e-12) continue;
    let co;
    if (Math.abs(b) < 1e-12) co = formatValue(a);
    else if (Math.abs(a) < 1e-12)
      co = (Math.abs(b - 1) < 1e-12 ? '' : Math.abs(b + 1) < 1e-12 ? '−' : formatValue(b)) + 'K';
    else co = `(${formatPolynomial([a, b], 'K', false)})`;
    terms.push(i === 0 ? co : (co === '1' ? '' : co === '−1' ? '−' : co) + 's' + superscriptTag(i));
  }
  $('ce').innerHTML = `1 + K·G(s) = 0 &nbsp;⇒&nbsp; ${terms.join(' + ').replace(/\+ −/g, '− ')} = 0`;
  $('cek').innerHTML = `K = ${formatNumberText(K)}: &nbsp;${formatPolynomial(c, 's', true)} = 0`;
  // numerical array
  const Tn = routhArray(c.slice().reverse().map(rationalConst), true);
  const tn = arrayHtml(Tn, 'n');
  $('tnT').innerHTML = tr('tnT') + formatNumberText(K);
  $('tn').innerHTML = tn.h;
  // imaginary axis: roots of the auxiliary polynomials
  let jw = [];
  Tn.info.forEach(f => {
    if (f.aux) {
      const A = [];
      f.aux.A.forEach((x, j) => {
        const p = f.aux.p - 2 * j;
        A[p] = rationalValue(x, 0);
      });
      for (let p = 0; p < A.length; p++) A[p] = A[p] || 0;
      for (const [re, im] of polyRoots(A))
        if (Math.abs(re) <= 1e-6 * Math.abs(im) && im >= 0) jw.push(im);
    }
  });
  jw = jw.filter((v, i) => jw.findIndex(u => Math.abs(u - v) <= 1e-6 * v) === i);
  let note = specialCaseNotes(Tn, 'n');
  const ch = tn.changes;
  note += `<p class="note">${ch === 0 ? tr('ch0') : ch === 1 ? tr('ch1') : tr('chN').replace(/\{n\}/g, ch)}</p>`;
  $('tnN').innerHTML = note;
  // the verdict is that of the poles shown; the array gives the same one, except for rounding errors
  const rs = closedLoopPoles(K),
    unstable = rs.some(p => poleSide(p) > 0),
    marginal = !unstable && rs.some(p => poleSide(p) === 0);
  if (marginal && !jw.length) jw = rs.filter(p => poleSide(p) === 0 && p[1] >= 0).map(([, im]) => im);
  const vd = $('vd');
  if (unstable) {
    vd.className = 'verd un';
    vd.textContent = tr('vUn');
  } else if (marginal) {
    vd.className = 'verd cr';
    vd.textContent = tr('vCr');
  } else {
    vd.className = 'verd st';
    vd.textContent = tr('vSt');
  }
  drawStep(!unstable && !marginal, marginal);
  $('vn').innerHTML = jw.length
    ? tr('jw') + jw.map(w => (w < 1e-9 ? 's = 0' : `±j${formatNumberText(w)}`)).join(', ')
    : '';
  // poles
  drawPoles(rs);
  const shown = [];
  for (const r of rs) {
    if (r[1] < -1e-9 * (1 + Math.abs(r[0]))) continue;
    shown.push(formatComplex(r));
  }
  $('pl').innerHTML = tr('clp') + shown.join(' &nbsp;·&nbsp; ');
}

/** Show what depends only on G(s): array as a function of K, conditions and stable range. */
function updateSymbolic() {
  const P = characteristicParts(),
    N = P.length - 1;
  const c = [];
  for (let i = N; i >= 0; i--) c.push(simplify({ n: [P[i][0], P[i][1]], d: [1] }));
  const T = routhArray(c, false);
  $('ts').innerHTML = arrayHtml(T, 's').h;
  let o = specialCaseNotes(T, 's');
  if (T.fail != null) o += `<p class="note">${tr('symFail').replace('{p}', 's' + superscriptTag(N - T.fail))}</p>`;
  else {
    const it = [];
    T.rows.forEach(r => {
      const x = r[0];
      if (x.n.length > 1 || x.d.length > 1) {
        const e = formatRational(x, 'K', false),
          ps = positiveIntervals(x),
          r = ps.length ? ps.map(formatInterval).join(` ${tr('or')} `) : tr('never');
        it.push(`<li>${e} &gt; 0${r === e + ' &gt; 0' ? '' : ' &nbsp;⇒&nbsp; ' + r}</li>`);
      }
    });
    if (it.length) o += `<p class="note">${tr('cond')}</p><ul class="cond">${it.join('')}</ul>`;
    else o += `<p class="note">${tr('noK')}</p>`;
  }
  $('tsN').innerHTML = o;
  analysis = stableIntervals();
  $('rg').innerHTML = analysis.iv.length
    ? tr('stFor') + ' ' + analysis.iv.map(formatInterval).join(` ${tr('or')} `)
    : tr('stNone');
  $('cr').innerHTML = analysis.crit.length
    ? analysis.crit
        .map(v => {
          const rs = closedLoopPoles(v).filter(
            ([re, im]) => Math.abs(re) <= 1e-5 * Math.hypot(re, im) && im >= -1e-9
          );
          const ws = [...new Set(rs.map(([, im]) => +Math.abs(im).toPrecision(6)))];
          const desc = ws.map(w => (w < 1e-6 ? tr('pole0') : `ω = ${formatNumberText(w)} rad/s`)).join(', ');
          return `<button type="button" class="chip" data-k="${v}">K = ${formatGain(v)}${desc ? ' · ' + desc : ''}</button>`;
        })
        .join('')
    : `<small>${tr('noCrit')}</small>`;
}

/** Range of the K slider. */
function setSliderRange() {
  const pos = analysis.crit.filter(v => v > 0),
    neg = analysis.crit.filter(v => v < 0);
  state.Kmax = pos.length ? roundUp(2.5 * Math.max(...pos)) : 10;
  state.Kmin = -state.Kmax / 5;
  if (neg.length) state.Kmin = Math.min(state.Kmin, -roundUp(1.5 * Math.abs(Math.min(...neg))));
  const r = $('rK');
  r.min = state.Kmin;
  r.max = state.Kmax;
  r.step = (state.Kmax - state.Kmin) / 1000;
  state.dom = planeArea();
}

/** Change the gain and update the controls. */
function setK(v, fromSlider) {
  state.K = v;
  if (!fromSlider) $('rK').value = v;
  $('nK').value = +(+v).toPrecision(6);
  update();
}

/** Read a new G(s). ej: key of the example, if it is one. */
function setG(txt, ej) {
  try {
    state.G = parseTransferFunction(txt);
    state.txt = txt;
    $('err').textContent = '';
    state.ej = ej || null;
    $('gin').value = txt;
    markPressed($('ej'), 'k', state.ej);
    updateSymbolic();
    setSliderRange();
    state.T = null;
    outputAxis = null;
    const e = EXAMPLES.find(x => x[0] === ej),
      pos = analysis.crit.filter(v => v > 0);
    setK(e ? e[2] : pos.length ? +(Math.max(...pos) / 2).toPrecision(2) : 1);
  } catch (e) {
    $('err').textContent = e.message;
  }
}
exampleButtons(EXAMPLES, e => setG(e[1], e[0]));
$('gin').addEventListener('change', () => setG($('gin').value));
$('rK').addEventListener('input', () => setK(+(+$('rK').value).toPrecision(3), true));
$('nK').addEventListener('change', () => {
  const v = parseFloat($('nK').value);
  if (Number.isFinite(v)) setK(v);
  else $('nK').value = state.K;
});
$('cr').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) setK(+b.dataset.k);
});
window.onLang = () => {
  if (state.G) {
    updateSymbolic();
    update();
  }
};
applyI18n();
setG(EXAMPLES[0][1], 'a');
redrawOnResize([$('cp'), $('cy')], () => state.G && update());

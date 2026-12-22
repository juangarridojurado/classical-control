// ---------------------------------------------------------------- shared/js/specs.js
// Specification panel: each row has a check box (c + key) and two linked boxes (v + key), one for the
// time response and one for the s-plane: Mp <-> ξ, tp <-> ωd, tr <-> ωn, ts <-> σ. Needs dom.js.

/** Active specifications: {xi, wd, wn, sg, mp, tp, tr, ts} (null if inactive) and any. */
function readSpecs() {
  const on = key => $('c' + key).checked;
  const value = key => { const n = parseFloat($('v' + key).value); return n > 0 ? n : null; };
  const xi = on('Xi') ? value('Xi') : null, wd = on('Wd') ? value('Wd') : null;
  const wn = on('Wn') ? value('Wn') : null, sg = on('Sg') ? value('Sg') : null;
  return {
    xi: xi != null ? Math.min(xi, 0.999) : null, wd, wn, sg,
    mp: xi != null ? value('Mp') : null, tp: wd != null ? value('Tp') : null,
    tr: wn != null ? value('Tr') : null, ts: sg != null ? value('Ts') : null,
    any: [xi, wd, wn, sg].some(q => q != null)
  };
}

/** Set the initial values and keep the two boxes of each row in agreement; onChange() after every change. */
function linkSpecs(onChange) {
  const round3 = v => +v.toPrecision(3);
  const rows = [                                       // [time key, s-plane key, time -> plane, plane -> time]
    ['Mp', 'Xi', m => { const l = Math.log(m / 100); return Math.min(0.999, -l / Math.sqrt(Math.PI ** 2 + l * l)); },
      x => 100 * Math.exp(-Math.PI * x / Math.sqrt(1 - Math.min(x, 0.999) ** 2))],
    ['Tp', 'Wd', t => Math.PI / t, w => Math.PI / w],
    ['Tr', 'Wn', t => 1.8 / t, w => 1.8 / w],
    ['Ts', 'Sg', t => 4 / t, g => 4 / g]
  ];
  for (const [time, plane, toPlane, toTime] of rows) {
    $('v' + time).addEventListener('input', () => {
      const v = parseFloat($('v' + time).value);
      if (v > 0 && (time !== 'Mp' || v < 100)) { $('v' + plane).value = round3(toPlane(v)); onChange(); }
    });
    $('v' + plane).addEventListener('input', () => {
      const v = parseFloat($('v' + plane).value);
      if (v > 0 && (plane !== 'Xi' || v < 1)) { $('v' + time).value = round3(toTime(v)); onChange(); }
    });
  }
  for (const [key, v] of [['Xi', 0.5], ['Wd', 1.57], ['Wn', 1.8], ['Sg', 1]]) {
    $('v' + key).value = v;
    $('c' + key).addEventListener('change', onChange);
  }
  for (const [time, plane, , toTime] of rows) $('v' + time).value = round3(toTime(+$('v' + plane).value));
}

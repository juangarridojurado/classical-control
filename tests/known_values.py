#!/usr/bin/env python3
"""Cases with known results: multiple poles, large coefficients, fast processes and other limits.

    python3 tests/known_values.py              # exit code 1 if some case fails
    python3 tests/known_values.py --html DIR   # another version of the tools
    python3 tests/known_values.py --random 60  # random systems of each kind (300 by default)

The expected values come from theory or from numpy, never from the tools. It needs numpy, playwright and Google Chrome
(or CHROME=/path/to/chrome). The functions run inside the script of each tool, as in accuracy.py.
"""
import argparse
import os
import sys
import time

import numpy as np
from playwright.sync_api import Error, sync_playwright

from accuracy import CHROME, HERE, run_tool

TOO_SLOW = 2.0        # seconds; longest time to read and draw a process

results = []


def check(name, correct, shown):
    """Store and print the result of a case."""
    results.append(bool(correct))
    if not correct or '--all' in sys.argv:
        print(f"{'ok  ' if correct else 'FAIL'} {name}: {shown}")


def close(a, b, tolerance=2e-3):
    """True if two numbers, or two lists of numbers, are equal with a relative tolerance."""
    if a is None or b is None or np.shape(a) != np.shape(b):
        return a is b
    return bool(np.allclose(a, b, rtol=tolerance, atol=tolerance * 1e-3))


# ---------------------------------------------------------------- root locus
LOCUS = '''q => {
  $('cerr').textContent = ''; loadController('1'); loadProcess(q.G, 1, null);
  if (q.C) loadController(q.C);
  const a = asymptotes();
  return { error: $('err').textContent + $('cerr').textContent, poles: rootsOfType('p').length,
    branches: state.br.length, zeros: rootsOfType('z').length, angles: a && a.ang, centroid: a && a.sa,
    crossings: axisCrossings().map(c => [c.w, c.K]), breakaway: breakawayPoints().map(b => [b.s, b.im, b.K]) };
}'''


def check_root_locus(run):
    j3 = 3 ** 0.5
    cases = [  # G(s), poles, angles, centroid, crossings [w, K]
        ('1/(s+1)^3', 3, [60, 180, 300], -1, [[j3, 8]]),
        ('1/(s(s+2)^2)', 3, [60, 180, 300], -4 / 3, [[2, 16]]),
        ('1/(s+2)^2', 2, [90, 270], -2, []),
        ('(s+2)^2/(s(s+1)(s+5))', 3, [180], -2, None),
        ('1/((s^2+2s+5)^2)', 4, [45, 135, 225, 315], -1, None),
        ('1/((s+1)(s+1.01))', 2, [90, 270], -1.005, []),
        ('1/(s^2-4)', 2, [90, 270], 0, [[0, 4]]),
        ('1/(s^2+1)', 2, [90, 270], 0, []),
    ]
    for (g, n, angles, centroid, crossings), r in zip(cases, run('root-locus', LOCUS, [{'G': c[0]} for c in cases])):
        check(f'root locus of {g}', r['poles'] == r['branches'] == n and close(r['angles'], angles)
              and close(r['centroid'], centroid, 1e-6)
              and (crossings is None or close(r['crossings'], crossings, 1e-5)), r)
    cases, orders = [], []
    for a in (0.1, 0.5, 1, 2, 3, 4, 5, 10):
        for m in range(2, 6):
            cases += [{'G': f'1/(s+{a})^{m}'}, {'G': f'1/(s(s+{a})^{m})'}, {'G': f'(s+{a})^{m}/(s(s+20)^{m})'},
                      {'G': '1/(s(s+7))', 'C': f'(s+{a})^2/(s+{a + 1})^{m}'}]
            orders += [(m, 0), (m + 1, 0), (m + 1, m), (m + 2, 2)]
    for case, (poles, zeros), r in zip(cases, orders, run('root-locus', LOCUS, cases)):
        check(f'branches of {case}', (r['poles'], r['branches'], r['zeros']) == (poles, poles, zeros), r)


# ---------------------------------------------------------------- Bode plot, 3D surface and angle condition
BODE = '''q => {
  $('gin').value = q.G; $('gin').dispatchEvent(new Event('change'));
  state.tipo = 'P'; state.v.Kp = q.K || 1; setFrequencies(); draw(true);
  const g = curves.g, n = g.mA.length - 1;
  return { phase: [g.fA[n], g.fR[n]], difference: g.mA[n] - g.mR[n], xi: $('xirow').style.display !== 'none',
    crossover: curves.Mr.MF && curves.Mr.MF.w, margin: curves.Mr.MF && curves.Mr.MF.MF, last: state.w[n] };
}'''
SURFACE = 'q => { $("gin").value = q.G; setFromText(); return evaluateG(q.s[0], q.s[1])[0]; }'
ANGLE = '''q => {
  setG(q.G);
  const crossing = state.loc.filter(p => p[1] > q.w / 100).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[0];
  return { crossing: crossing || null, points: state.loc.length };
}'''


def check_multiple_roots(run):
    cases = [('1/(s+1)^3', -270, False), ('1/(s+3)^5', -450, False), ('(s+2)^2/(s(s+30)^4)', -270, False),
             ('1/((s^2+0.4s+1)^2)', -360, True)]
    for (g, phase, xi), r in zip(cases, run('bode-controller-design', BODE, [{'G': c[0]} for c in cases])):
        check(f'asymptotic Bode plot of {g}', close(r['phase'][0], phase, 1e-6) and abs(r['difference']) < 0.5
              and r['xi'] == xi, r)
    cases = [('1/(s+1)^3', [0, 3]), ('1/(s+2)^5', [0, 1]), ('(s+1)^2/(s+3)^4', [1, 2])]
    for (g, s), r in zip(cases, run('laplace-3d-surface', SURFACE, [{'G': g, 's': s} for g, s in cases])):
        exact = 20 * np.log10(abs(eval(g.replace('^', '**').replace(')(', ')*('), {'s': complex(*s)})))
        check(f'|G({s})| of {g}', close(r, exact, 1e-5), (r, exact))
    r = run('angle-magnitude-conditions', ANGLE, [{'G': '1/(s(s+50)(s+200))', 'w': 100}])[0]['crossing']
    check('locus of 1/(s(s+50)(s+200)) near ±j100', r and abs(r[0]) < 1 and close(r[1], 100, 0.01)
          and close(r[2], 2.5e6, 0.02), r)


# ---------------------------------------------------------------- Routh
ROUTH = '''q => {
  state.K = q.K === undefined ? 1 : q.K;
  $('gin').value = q.G; $('gin').dispatchEvent(new Event('change'));
  setK(q.K === undefined ? 1 : q.K);
  return { intervals: analysis.iv.map(i => i.map(v => Number.isFinite(v) ? v : Math.sign(v) * 1e300)),
    verdict: $('vd').className.split(' ')[1], error: $('err').textContent };
}'''


def stable_gains(num, den):
    """Verdict function: stability of the closed loop with gain K, from its poles."""
    return lambda k: bool((np.roots(np.polyadd(den, k * np.asarray(num))).real < 0).all())


def check_routh(run, count):
    big = 1e300
    cases = [
        ('1/((s+1000)^3)', [[-1e9, 8e9]]), ('1/((s+1000)(s+2000)(s-500))', [[1e9, 2.25e9]]),
        ('1/(s(s+50)(s+200)(s+1000))', [[0, 2.016e9]]), ('1/(s(s+1000)(s+2000)(s+3000))', [[0, 1e13]]),
        ('1e12/(s(s+1000)(s+2000)(s+3000))', [[0, 10]]), ('1/((s+10)^5)', [[-1e5, 288540]]),
        ('1/((s+10)^6)', [[-1e6, 2.3704e6]]), ('1/(s+1)^3', [[-1, 8]]), ('(s+3)/(s(s-1))', [[1, big]]),
        ('1/((0.001s+1)^3)', [[-1, 8]]),
    ]
    for (g, intervals), r in zip(cases, run('routh-stability', ROUTH, [{'G': c[0]} for c in cases])):
        check(f'stable range of {g}', close(r['intervals'], intervals, 1e-4), r)
    cases = ['4.20932e+08/((s^2+72s+5184)(s+77)(s-195)(s+50)(s+49))',
             '6.35178e+06*(s+165)/((s+5)(s+45)(s+5)(s+5)(s-17))']
    for g, r in zip(cases, run('routh-stability', ROUTH, [{'G': g} for g in cases])):
        check(f'verdict of {g}', r['verdict'] == 'un', r)
    # random systems with poles from 0.1 to 10000: verdict and limits of the range, compared with the poles
    rng = np.random.default_rng(2027)
    cases, systems = [], []
    for _ in range(count):
        size = 10 ** rng.uniform(-1, 4)
        roots, order = [], rng.integers(2, 7)
        while len(roots) < order:
            m = min(1e4, max(0.1, size * 10 ** rng.uniform(-1, 1)))
            if rng.random() < 0.3 and order - len(roots) > 1:
                angle = rng.uniform(1.7, 2.9)
                roots += [m * np.exp(1j * angle), m * np.exp(-1j * angle)]
            else:
                roots.append(0 if rng.random() < 0.15 else m if rng.random() < 0.15 else -m)
        den = np.poly(roots).real
        num = [1.0, size * rng.uniform(0.2, 3)] if rng.random() < 0.3 else [1.0]
        gain = size ** (order - len(num) + 1) * 10 ** rng.uniform(-2, 2)
        text = lambda p: '(' + '+'.join(f'({v:.17g})*s^{len(p) - 1 - i}' if i < len(p) - 1 else f'({v:.17g})'
                                        for i, v in enumerate(p)) + ')'
        cases.append({'G': (text(num) + '/' + text(den)).replace('e+', 'e'), 'K': gain})
        systems.append((num, den, gain))
    wrong_verdicts = wrong_ranges = 0
    for (num, den, gain), r in zip(systems, run('routh-stability', ROUTH, cases)):
        stable = stable_gains(num, den)
        poles = np.roots(np.polyadd(den, gain * np.asarray(num)))
        near_axis = (np.abs(poles.real) < 1e-6 * np.abs(poles).max()).any()
        wrong_verdicts += not near_axis and (r['verdict'] == 'st') != stable(gain)
        inside = lambda k: any(low < k < high for low, high in r['intervals'])
        limits = [v for i in r['intervals'] for v in i if abs(v) < big and v]
        probes = [v * f for v in limits for f in (0.99, 1.01)] + [gain * f for f in (-1, 0.01, 0.1, 1, 10, 100)]
        wrong_ranges += any(inside(k) != stable(k) for k in probes
                            if not (np.abs(np.roots(np.polyadd(den, k * np.asarray(num))).real) <
                                    1e-7 * np.abs(poles).max()).any())
    check(f'{count} random systems: Routh verdict', wrong_verdicts == 0, f'{wrong_verdicts} wrong')
    check(f'{count} random systems: stable range', wrong_ranges == 0, f'{wrong_ranges} wrong')


# ---------------------------------------------------------------- fast processes
def check_fast_processes(browser, folder):
    """Time to change G(s) in the page, with the same boxes as the user."""
    processes = ['1/(1e-5s+1)', '1/((1e-5s+1)(1e-6s+1))', '1/((s+1)(1e-6s+1))', '1/(s(1e-6s+1))']
    for tool, box in (('pid-response-explorer', 'nLd'), ('pid-antiwindup', 'nLd'), ('phase-margin-response', 'nL')):
        for g in processes:
            for delay in (1, 0):
                page = browser.new_page()
                page.set_default_timeout(15000)
                page.goto(f'file://{os.path.abspath(folder)}/{tool}.html')
                page.wait_for_timeout(300)
                change = '''([id, value]) => { const e = document.getElementById(id); e.value = value;
                  e.dispatchEvent(new Event('change', { bubbles: true })); }'''
                start = time.time()
                try:
                    # evaluate has no timeout of its own: the title is read after the change
                    page.evaluate('([f, a]) => { setTimeout(() => { const run = eval(f); a.forEach(run); '
                                  'document.title = "done"; }, 0); }', [change, [['gin', g], [box, delay]]])
                    page.wait_for_function('document.title === "done"')
                    seconds = time.time() - start
                except Error:
                    seconds = float('inf')
                check(f'{tool}, {g} with L = {delay}', seconds < 2 * TOO_SLOW, f'{seconds:.1f} s for two changes')
                try:
                    page.close()
                except Error:
                    pass


# ---------------------------------------------------------------- crossover frequency far from the poles
PHASE_MARGIN = '''q => {
  setG(q.G, q.L || 0, q.K, null);
  const a = analyseLoop(), d = simulate(state.T);
  return { w: a.pm && a.pm.wc, margin: a.pm && a.pm.pm, final: state.G.fin, end: d[d.length - 1][1] };
}'''
NYQUIST = '''q => {
  setG(q.G, q.L || 0, q.K, null);
  const m = stabilityMargins(q.K);
  return { w: m.pm && m.pm.w, margin: m.pm && m.pm.pm, ms: 1 / m.ms.d, note: $('nn').textContent };
}'''


def check_crossover(run):
    def exact(k):
        w = (k * k - 1) ** 0.5
        return w, 180 - np.degrees(np.arctan(w))
    for k in (500, 5e4):
        w, margin = exact(k)
        r = run('phase-margin-response', PHASE_MARGIN, [{'G': '1/(s+1)', 'K': k}])[0]
        check(f'phase margin of {k:g}/(s+1)', close(r['w'], w) and close(r['margin'], margin), r)
        r = run('nyquist-stability', NYQUIST, [{'G': '1/(s+1)', 'K': k}])[0]
        check(f'Nyquist margins of {k:g}/(s+1)', close(r['w'], w) and close(r['margin'], margin)
              and close(r['ms'], 1, 0.01), r)
        r = run('bode-controller-design', BODE, [{'G': '1/(s+1)', 'K': k}])[0]
        check(f'Bode crossover of {k:g}/(s+1)', close(r['crossover'], w, 0.01), r)
    # low gain with an integrator: the crossover is far below the corners
    k = 1e-5
    r = run('phase-margin-response', PHASE_MARGIN, [{'G': '1/(s(s+1))', 'K': k}])[0]
    check('phase margin of 1e-5/(s(s+1))', close(r['w'], k) and close(r['margin'], 90, 1e-3), r)
    r = run('nyquist-stability', NYQUIST, [{'G': '1/(s(s+1))', 'K': k}])[0]
    check('Nyquist margins of 1e-5/(s(s+1))', close(r['w'], k) and close(r['margin'], 90, 1e-3), r)
    r = run('bode-controller-design', BODE, [{'G': '1/(s(s+1))', 'K': k}])[0]
    check('Bode crossover of 1e-5/(s(s+1))', close(r['crossover'], k, 0.01), r)
    r = run('phase-margin-response', PHASE_MARGIN, [{'G': 's/(s+1)^2', 'K': 5}])[0]
    check('final value of 5s/(s+1)^2', r['final'] == 0 and abs(r['end']) < 0.02, r)
    r = run('nyquist-stability', NYQUIST, [{'G': '1/(s+1)', 'L': 1, 'K': 50}, {'G': '1/(s+1)', 'L': 1, 'K': 1}])
    check('Nyquist check with dead time', '✗' not in r[0]['note'] and '✓' in r[1]['note'], r)


# ---------------------------------------------------------------- unstable, marginal and biproper processes
FREQUENCY = '''q => {
  const change = (id, v) => { $(id).value = v; $(id).dispatchEvent(new Event('change', { bubbles: true })); };
  change('gin', q.G); change('nL', q.L || 0); change('nW', q.w);
  return { box: +$('nW').value, w: state.w, phase: phaseAt(state.w) * 180 / Math.PI, table: $('kt').textContent };
}'''
BODE_MARGINS = '''q => {
  $('gin').value = q.G; $('gin').dispatchEvent(new Event('change'));
  state.tipo = 'P'; state.v.Kp = q.K; setFrequencies(); draw(true);
  return [curves.Mr.MG && curves.Mr.MG.MG, curves.Mr.MF && curves.Mr.MF.MF];
}'''
GAIN_BOX = '''q => {
  loadController('1'); loadProcess(q[0], 1, null);
  $('nK').value = q[1]; $('nK').dispatchEvent(new Event('change', { bubbles: true }));
  return [+$('nK').value, state.K];
}'''
CLOSED_LOOP = '''q => {
  setG(q.G, 0, q.K, null); if (q.L) setDelay(q.L);
  $('cc').checked = true; draw();
  return { mr: analyseLoop().Mr, warning: $('wr').textContent, end: state.cur.d[state.cur.d.length - 1][1] };
}'''


def check_special_processes(run):
    g = '(s^2+s+4)/(s^3+s^2+s)'
    r = run('routh-stability', ROUTH, [{'G': g}])[0]
    check(f'stable range of {g}, marginal for K = 1', close(r['intervals'], [[0, 1], [1, 1e300]]), r)
    # negative leading gain in the root locus
    cases = [('-1/(s+1)', '1', [0]), ('-1/((s+1)(s+2)(s+3))', '1', [0, 120, 240]), ('-1/(s+1)', '-1', [180]),
             ('1/(s+1)', '-1', [0])]
    for (g, c, angles), r in zip(cases, run('root-locus', LOCUS, [{'G': c[0], 'C': c[1]} for c in cases])):
        check(f'asymptotes of {g} with C = {c}', close(r['angles'], angles), r)
    box, used = run('root-locus', GAIN_BOX, [['1/(s+1)', -2]])[0]
    check('root locus: K shown and used', box == used == 2, (box, used))
    # margins of a process with two unstable poles
    g = '(s+1)/(s-1)^2'
    for k, margin in ((3, 31.586), (2, 0)):
        gain_margin = 20 * np.log10(2 / k)
        r = run('bode-controller-design', BODE_MARGINS, [{'G': g, 'K': k}])[0]
        check(f'Bode margins of {g} with K = {k}', r[0] is not None and abs(r[0] - gain_margin) < 0.01
              and abs(r[1] - margin) < 0.01, r)
        for tool, function in (('nyquist-stability', NYQUIST), ('phase-margin-response', PHASE_MARGIN)):
            r = run(tool, function, [{'G': g, 'K': k}])[0]
            check(f'{tool}: phase margin of {g} with K = {k}', abs(r['margin'] - margin) < 0.01, r)
    # phase drawn factor by factor: −180° at low frequencies for each unstable pole
    for g, start, end in (('(s+1)/(s-1)^2', -360, -90), ('1/(s-1)', -180, -90), ('1/((s-1)(s-2)(s-3))', -540, -270),
                          ('1/(s+1)^2', 0, -180), ('1/(s^2-s+1)', -360, -180), ('1/(s(s-1)^2)', -450, -270),
                          ('1/(1-s)', 0, 90), ('1/((1-s)(s-1))', -180, 0), ('1/((1-s)(s-1)^2)', -360, -90)):
        phases = [run('nyquist-stability', 'g => { setG(g, 0, 1, null); const p = state.grid.pts; '
                      'return [p[0].ph, p[p.length - 1].ph].map(v => v * 180 / Math.PI); }', [g])[0],
                  run('frequency-response', 'g => { setG(g, 0); const p = state.grid.pts; '
                      'return [p[0].ph, p[p.length - 1].ph].map(v => v * 180 / Math.PI); }', [g])[0],
                  run('phase-margin-response', 'g => { setG(g, 0, 1, null); const p = analyseLoop().ph; '
                      'return [p[0], p[p.length - 1]].map(v => v * 180 / Math.PI); }', [g])[0]]
        phases += run('bode-controller-design', """g => { $('gin').value = g; $('gin').dispatchEvent(new Event('change'));
            const { fA, fR } = processCurves(), n = fA.length - 1; return [fA, fR].map(f => [f[0], f[n]]); }""", [g])[0]
        check(f'phase of {g}', all(abs(a - start) < 12 and abs(b - end) < 12 for a, b in phases), phases)
    # frequency response
    r = run('frequency-response', FREQUENCY, [{'G': '1/(s^2+1)', 'w': 1}])[0]
    check('frequency response at the resonance', '∞' in r['table'], r)
    r = run('frequency-response', FREQUENCY, [{'G': '1/(s+1)', 'L': 10, 'w': 100}])[0]
    check('frequency response: ω shown and used', close(r['box'], r['w']), r)
    for w in (5, 50):
        r = run('frequency-response', FREQUENCY, [{'G': '1/(0.1s+1)', 'L': 10, 'w': w}])[0]
        check(f'phase with a long dead time, ω = {w}', close(r['phase'], -np.degrees(np.arctan(0.1 * w) + 10 * w)), r)
    # as many zeros as poles with dead time, and no static gain
    for k, stable in ((0.8, True), (1.5, False)):
        r = run('phase-margin-response', CLOSED_LOOP, [{'G': '(s+1)/(s+2)', 'K': k, 'L': 1}])[0]
        check(f'(s+1)/(s+2) with dead time and K = {k}', (not r['warning'].strip()) == stable
              and (not stable or close(r['end'], 0.4 / 1.4, 0.03)), r)
    r = run('phase-margin-response', CLOSED_LOOP, [{'G': 's/(s+1)^2', 'K': 1}])[0]
    check('no resonance peak without static gain', r['mr'] is None, r)


# ---------------------------------------------------------------- pendulum
PENDULUM = '''q => {
  Object.assign(state, { sys: 'pen', th0: q[0], dT: q[1] });
  const d = simulatePendulum();
  updateResults(d);
  return { end: d.NL[d.NL.length - 1], final: d.yf, text: $('res').textContent };
}'''


def check_pendulum(run):
    cases = [(30, 4.75), (26, 5), (34, 4.2), (30, 1), (45, 2.5), (0, 5), (10, -5)]
    for case, r in zip(cases, run('nonlinear-vs-linearized', PENDULUM, cases)):
        turns = abs(r['end'] - case[0]) > 180
        check(f'pendulum {case}', turns or r['final'] is None or close(r['end'], r['final'], 0.05), r)
        check(f'pendulum {case}, table', ('%' in r['text']) != turns, r)


# ---------------------------------------------------------------- expressions
PARSER = '''q => {
  $('gin').value = q; setG(q, 0, 1, null);
  return [$('err').textContent, state.G && polyEval(state.G.n, [1, 0])[0] / polyEval(state.G.d, [1, 0])[0],
    !!document.querySelector('.fml').textContent];
}'''


def check_parser(run):
    for text in ('1.2.3/(s+1)', '2 3/(s+1)', '1..2/(s+1)', '1/(s+1 2)'):
        error, _, formula = run('nyquist-stability', PARSER, [text])[0]
        check(f'«{text}» is rejected', error and not formula, (error, formula))
    for text, value in (('1/(s+1) − 0.2/(s+2)', 1 / 2 - 0.2 / 3), ('(2 − s)/(s+1)^2', 1 / 4), ('2 s/(s+1)^2', 0.5),
                        ('1.5e-1/(s + 1)', 0.075), ('.5/(s+1)', 0.25), ('1,5/(s+1)', 0.75)):
        error, result, formula = run('nyquist-stability', PARSER, [text])[0]
        check(f'«{text}» is accepted', not error and formula and close(result, value, 1e-9), (error, result))


# ---------------------------------------------------------------- share button of the 3D surface
def check_share(browser, folder):
    page = browser.new_page()
    page.goto(f'file://{os.path.abspath(folder)}/laplace-3d-surface.html')
    page.wait_for_timeout(400)
    page.click('#views button:nth-child(3)')
    page.click('#half')
    page.click('#sbtn')
    page.wait_for_timeout(200)
    query = page.input_value('#shu').split('?')[-1]
    page.goto(f'file://{os.path.abspath(folder)}/laplace-3d-surface.html?{query}')
    page.wait_for_timeout(500)
    check('3D surface: shared view without the cut', not page.is_checked('#half'), query)
    page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--html', default=os.path.dirname(HERE), help='folder of the tools')
    parser.add_argument('--random', type=int, default=300, help='number of random systems')
    parser.add_argument('--all', action='store_true', help='show the correct cases too')
    args = parser.parse_args()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])

        def run(tool, function, cases):
            return run_tool(browser, args.html, tool, function, cases)
        for test in (check_root_locus, check_multiple_roots, check_crossover, check_special_processes,
                     check_pendulum, check_parser):
            test(run)
        check_routh(run, args.random)
        check_share(browser, args.html)
        check_fast_processes(browser, args.html)
        browser.close()
    print(f'{sum(results)} of {len(results)} cases are correct')
    sys.exit(0 if all(results) else 1)


if __name__ == '__main__':
    main()

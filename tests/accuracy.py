#!/usr/bin/env python3
"""Accuracy of the closed-loop calculations with random processes.

    python3 tests/accuracy.py                  # 420 processes, always the same ones
    python3 tests/accuracy.py --cases 70 --seed 5 --html DIR
    python3 tests/accuracy.py --convergence    # also repeats the reference with half the steps
    python3 tests/accuracy.py --plot FILE.png  # also draws the case with the largest error (it needs matplotlib)

It needs numpy, playwright, Google Chrome (or CHROME=/path/to/chrome) and a C compiler (or CC=/path/to/cc).

Three kinds of checks:
- Responses: the curves of pid-response-explorer, pid-antiwindup and phase-margin-response are compared with those of
  reference.c, an independent simulation with a very short step. The error of a case is the largest difference between
  both curves, in % of the set-point step. The responses that settle are also shown apart from those that still
  oscillate at the end, in which a small shift in time gives a large difference.
- Stability with dead time: the message of phase-margin-response is compared with the Nyquist criterion calculated here.
- Critical gains: every change of stability of the loops without dead time must be in the list of nyquist-stability.

The processes include very demanding loops: resonant, unstable, saturated or close to the stability limit. The responses
that diverge are not compared. Conditional integration is not combined with the rate limit: the integral action is then
connected and disconnected all the time, and the result depends on the sampling of each controller.
"""
import argparse
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
REFERENCE_STEPS = 1_500_000
REFERENCE_VALUES = 3000
DIVERGED = 5          # a response that exceeds this number of set-point steps is not compared
END_PART = 0.15       # last part of the response, used to see if it has settled
SETTLED = 20          # a response has settled if it varies less than this % of the step in the last part
NEVER = 1e9           # time of the events that do not happen
NO_LIMIT = 1e18

FAMILIES = ('lags', 'dominant dead time', 'resonant', 'integrator', 'unstable', 'non-minimum phase', 'zero')


# ---------------------------------------------------------------- random cases
def random_process(rng, family):
    """Numerator and denominator (descending powers), dead time and main time constant of a random process."""
    def log_uniform(low, high):
        return float(np.exp(rng.uniform(np.log(low), np.log(high))))

    def lag(low, high):
        return [scale * log_uniform(low, high), 1]

    def dead_time(probability, low, high):
        return scale * log_uniform(low, high) if rng.random() < probability else 0.0

    scale, num, delay = log_uniform(0.1, 100), [1.0], 0.0
    if family == 'lags':
        den = [1.0]
        for _ in range(rng.integers(1, 5)):
            den = np.polymul(den, lag(0.1, 1))
        delay = dead_time(0.5, 0.02, 0.5)
    elif family == 'dominant dead time':
        den = np.polymul([scale, 1], lag(0.1, 1)) if rng.random() < 0.5 else [scale, 1]
        delay = dead_time(1, 1, 6)
    elif family == 'resonant':
        den = [scale ** 2, 2 * log_uniform(0.03, 0.5) * scale, 1]
        if rng.random() < 0.5:
            den = np.polymul(den, lag(0.1, 1))
        delay = dead_time(0.4, 0.05, 0.5)
    elif family == 'integrator':
        den = np.polymul([scale, 0], lag(0.1, 1))
        delay = dead_time(0.5, 0.05, 0.5)
    elif family == 'unstable':
        den = np.polymul([scale, -1], lag(0.02, 0.2))
    elif family == 'non-minimum phase':
        num = [-scale * log_uniform(0.1, 1), 1]
        den = np.polymul(np.polymul([scale, 1], lag(0.3, 1)), lag(0.1, 1))
    else:
        num = [scale * log_uniform(0.1, 3), 1]
        den = np.polymul(np.polymul([scale, 1], lag(0.1, 1)), lag(0.1, 0.5))
        delay = dead_time(0.4, 0.05, 0.5)
    negative = family != 'unstable' and rng.random() < 0.2
    gain = log_uniform(0.2, 5) * (-1 if negative else 1)
    return gain * np.asarray(num, float), np.asarray(den, float), delay, scale


def ultimate_gain(num, den, delay):
    """Smallest gain of a P controller, with the sign of the process, that takes the loop to the stability limit."""
    sizes = np.abs(np.roots(den))
    sizes = sizes[sizes > 1e-12]
    w = np.logspace(np.log10(sizes.min()) - 2, np.log10(sizes.max()) + 3, 40000)
    g = np.polyval(num, 1j * w) / np.polyval(den, 1j * w) * np.exp(-1j * w * delay) * np.sign(num[-1])
    crossing = np.where((g.imag[:-1] * g.imag[1:] < 0) & (g.real[:-1] < 0))[0]
    if len(crossing):
        return 1 / np.abs(g[crossing]).max()
    return 20 / abs(np.polyval(num, 1j * sizes.max()) / np.polyval(den, 1j * sizes.max()))


def expression(num, den):
    """Transfer function as text for the boxes of the tools."""
    def polynomial(p):
        return '(' + '+'.join(f'({c:.17g})*s^{len(p) - 1 - i}' if i < len(p) - 1 else f'({c:.17g})'
                              for i, c in enumerate(p)) + ')'
    return (polynomial(num) + '/' + polynomial(den)).replace('e+', 'e')


def random_case(rng, family):
    """Random process with a random controller."""
    num, den, delay, scale = random_process(rng, family)
    if family == 'unstable':
        limit = 1 / abs(num[-1])
        gain = p_gain = limit * rng.uniform(2, 8)
        ti = scale * rng.uniform(2, 8)
    else:
        limit = ultimate_gain(num, den, delay)
        gain, p_gain = limit * rng.uniform(0.1, 0.9), limit * rng.uniform(0.1, 0.9)
        ti = float(np.exp(rng.uniform(np.log(0.5), np.log(3)))) * (scale + delay) * (4 if family == 'integrator' else 1)
    case = {
        'family': family, 'num': num.tolist(), 'den': den.tolist(), 'G': expression(num, den), 'delay': float(delay),
        'gain': float(gain), 'pGain': float(p_gain), 'ti': float(ti),
        'td': float(rng.uniform(0.05, 0.25) * ti) if rng.random() < 0.5 else 0.0,
        'structure': str(rng.choice(['pid', 'pi_d', 'i_pd'])), 'antiWindup': str(rng.choice(['none', 'clamp', 'bc'])),
        'tt': float(ti * rng.uniform(0.1, 1)), 'high': float(rng.uniform(55, 90)), 'low': float(rng.uniform(0, 45)),
        'rate': bool(rng.random() < 0.3),
    }
    if case['antiWindup'] == 'clamp':
        case['rate'] = False
    return case


# ---------------------------------------------------------------- results of the tools
RUN_EXPLORER = '''q => {
  Object.assign(state, { G: parseRational(q.G), Ld: q.delay, K: q.gain, Ti: q.ti, Td: q.td, filt: true, N: 10,
    str: q.structure, dsp: 10, load: -10, tl: 1 / 3, noI: false, noise: 0, wsc: 1 });
  setTimes();
  const d = simulate();
  return { end: timeEnd, step: stepTime, load: loadTime, sign: controllerSign(state.G.n, state.G.d),
    t: d.map(r => r[0]), y: d.map(r => r[3] - INITIAL_PV) };
}'''
RUN_WINDUP = '''q => {
  Object.assign(state, { G: parseRational(q.G), Ld: q.delay, K: q.gain, Ti: q.ti, Td: q.td, mx: q.high, mn: q.low,
    dsp: 20, tb: 0.5, m: q.antiWindup === 'clamp' ? 'clamp' : 'bc', Tt: q.tt, rate: q.rate });
  setTimes();
  state.rt = 1200 / timeEnd;
  const d = simulate(q.antiWindup === 'none' ? 'sat' : 'aw');
  return { end: timeEnd, step: stepTime, back: returnTime, rate: q.rate ? state.rt : 0,
    sign: controllerSign(state.G.n, state.G.d), t: d.map(r => r[0]), y: d.map(r => r[2] - INITIAL_PV) };
}'''
RUN_PHASE_MARGIN = '''q => {
  state.Ld = 0;
  setG(q.G, q.delay, q.pGain, null);
  const d = simulate(state.T);
  return { end: state.T, stable: $('wr').textContent === '', t: d.map(r => r[0]), y: d.map(r => r[1]) };
}'''
RUN_NYQUIST = '''q => {
  setG(q.G, q.delay, q.pGain, null);
  return { critical: state.info.kcr };
}'''


def run_tool(browser, folder, tool, function, cases):
    """Results of a function executed inside the script of a tool, for each case."""
    with open(os.path.join(folder, tool + '.html'), encoding='utf-8') as f:
        html = f.read()
    # the scripts of the tools are blocks: their variables can only be used from inside
    end = html.index('\n}\n</script>', html.index('\nconst state = {'))
    html = html[:end] + '\nwindow.runInside = code => eval(code);' + html[end:]
    with tempfile.TemporaryDirectory() as temporary:
        path = os.path.join(temporary, tool + '.html')
        with open(path, 'w', encoding='utf-8') as f:
            f.write(html)
        page = browser.new_page()
        page.goto('file://' + path)
        page.wait_for_timeout(500)
        results = page.evaluate('([code, cases]) => cases.map(window.runInside(code))', [function, cases])
        page.close()
    return results


# ---------------------------------------------------------------- reference
def compile_reference(folder):
    program = os.path.join(folder, 'reference')
    subprocess.run([os.environ.get('CC', 'cc'), '-O3', os.path.join(HERE, 'reference.c'), '-o', program, '-lm'],
                   check=True)
    return program


def reference_response(program, tool, case, result, steps=REFERENCE_STEPS):
    """Times and output of the reference for the same case and events as the result of the tool."""
    den = np.array(case['den'])
    order = len(den) - 1
    num = np.concatenate([np.zeros(order - len(case['num'])), case['num']]) / den[0]
    process = [order, *(den[1:] / den[0])[::-1], *num[::-1], case['delay']]
    if tool == 'phase-margin-response':
        controller = [case['pGain'], 0, 0, 10, 1, 1]
        events = [1, 0, 0, NEVER, 0, NEVER]
        actuator = [-NO_LIMIT, NO_LIMIT, 0, 0, 1]
    else:
        gain = result['sign'] * case['gain']
        if tool == 'pid-response-explorer':
            weights = [case['structure'] != 'i_pd', case['structure'] == 'pid']
            events = [10, result['step'], 0, NEVER, -10, result['load']]
            actuator = [-50, 50, 0, 0, 1]
        else:
            weights = [1, 0]
            events = [20, result['step'], -20, result['back'], 0, NEVER]
            method = {'none': 0, 'clamp': 1, 'bc': 2}[case['antiWindup']]
            actuator = [case['low'] - 50, case['high'] - 50, result['rate'], method, case['tt']]
        controller = [gain, case['ti'], case['td'], 10, *weights]
    numbers = [*process, *controller, result['end'], *events, *actuator, steps, REFERENCE_VALUES]
    text = ' '.join(f'{float(v):.17g}' for v in numbers)
    output = subprocess.run([program], input=text, capture_output=True, text=True, check=True).stdout
    y = np.array(output.split(), float)
    return np.linspace(0, result['end'], len(y)), y


def compare_response(program, tool, case, result, convergence=False):
    """Error of a response and its variation at the end, all in % of the set-point step (None if it diverges).

    With convergence, the reference is compared with itself, calculated with half the steps."""
    step = {'pid-response-explorer': 10, 'pid-antiwindup': 20, 'phase-margin-response': 1}[tool]
    t, y = reference_response(program, tool, case, result)
    if np.abs(y).max() > DIVERGED * step:
        return None
    if convergence:
        times, values = t, reference_response(program, tool, case, result, REFERENCE_STEPS // 2)[1]
    else:
        times, values = np.array(result['t']), np.array([np.nan if v is None else v for v in result['y']], float)
    reference = np.interp(times, t, y)
    last = times > (1 - END_PART) * result['end']
    return {'error': 100 / step * np.abs(reference - values).max(),
            'variation': 100 / step * np.ptp(reference[last]), 'tool variation': 100 / step * np.ptp(values[last]),
            'case': case, 'curves': (times, 100 / step * reference, 100 / step * values)}


def plot_case(row, path):
    """Both curves of a case: the complete response and its last part."""
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    times, reference, values = row['curves']
    _, axes = plt.subplots(2, 1, figsize=(10, 7))
    for ax, start, title in ((axes[0], 0, 'Complete response'), (axes[1], 1 - 2 * END_PART, 'Last part')):
        shown = times >= start * times[-1]
        ax.plot(times[shown], reference[shown], 'k', lw=1.4, label='reference')
        ax.plot(times[shown], values[shown], 'r--', lw=1.4, label='tool')
        ax.set(title=title, xlabel='Time', ylabel='Deviation of the PV (% of the step)')
        ax.grid(alpha=0.3)
        ax.legend(loc='upper left')
    plt.tight_layout()
    plt.savefig(path, dpi=110)


def is_stable(case, gain):
    """Stability of the loop with a P controller: poles or, with dead time, the angle of 1 + K·G near the jω axis."""
    num, den, delay = np.array(case['num']), np.array(case['den']), case['delay']
    if not delay:
        return bool((np.roots(np.polyadd(den, gain * num)).real < 0).all())
    poles = np.roots(den)
    sizes = np.abs(poles)[np.abs(poles) > 0]
    low, high = sizes.min(), max(sizes.max(), 1 / delay)
    shift = 1e-7 * low
    w = np.concatenate([np.linspace(0, 1e-3 * low, 20000),
                        np.logspace(np.log10(1e-3 * low), np.log10(300 * high), 300000)])
    s = shift + 1j * w
    angle = np.unwrap(np.angle(1 + gain * np.polyval(num, s) / np.polyval(den, s) * np.exp(-delay * s)))
    return round((poles.real > shift).sum() - (angle[-1] - angle[0]) / np.pi) == 0


def missing_critical_gains(case, critical):
    """Number of changes of stability when the gain grows, and how many of them are not in the list."""
    gains = case['pGain'] * np.logspace(-3, 3, 61)
    stable = [is_stable(case, k) for k in gains]
    changes = [(a, b) for a, b, before, after in zip(gains, gains[1:], stable, stable[1:]) if before != after]
    return len(changes), sum(not any(0.999 * a <= k <= 1.001 * b for k in critical) for a, b in changes)


# ---------------------------------------------------------------- main program
def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--cases', type=int, default=420)
    parser.add_argument('--seed', type=int, default=2027)
    parser.add_argument('--html', default=os.path.dirname(HERE), help='folder of the tools')
    parser.add_argument('--convergence', action='store_true', help='also repeat the reference with half the steps')
    parser.add_argument('--plot', metavar='FILE', help='draw the case with the largest error')
    args = parser.parse_args()

    rng = np.random.default_rng(args.seed)
    cases = [random_case(rng, FAMILIES[i % len(FAMILIES)]) for i in range(args.cases)]
    tools = {'pid-response-explorer': RUN_EXPLORER, 'pid-antiwindup': RUN_WINDUP,
             'phase-margin-response': RUN_PHASE_MARGIN, 'nyquist-stability': RUN_NYQUIST}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        results = {tool: run_tool(browser, args.html, tool, function, cases) for tool, function in tools.items()}
        browser.close()

    print(f'{"Responses: error in % of the step":38s}{"compared":>9s}{"median":>9s}{"95 %":>9s}{"max":>9s}{"> 1 %":>7s}')
    with tempfile.TemporaryDirectory() as folder, ThreadPoolExecutor() as pool:
        program = compile_reference(folder)
        rows = [(tool, False) for tool in list(tools)[:3]]
        if args.convergence:
            rows += [(tool, True) for tool in list(tools)[:3]]
        worst = None
        for tool, convergence in rows:
            compared = pool.map(lambda pair: compare_response(program, tool, *pair, convergence),
                                zip(cases, results[tool]))
            compared = [row for row in compared if row]
            settled = [row for row in compared if row['variation'] <= SETTLED]
            unsettled = [row for row in compared if row['variation'] > SETTLED]
            name = 'reference, ' + tool if convergence else tool
            for label, group in ((name, compared), ('  settled', settled), ('  not settled', unsettled)):
                errors = np.array([row['error'] for row in group] or [np.nan])
                print(f'{label:38s}{len(group):9d}{np.median(errors):9.4f}{np.percentile(errors, 95):9.3f}'
                      f'{errors.max():9.2f}{(errors > 1).sum():7d}')
            if not convergence and compared:
                largest = max(compared, key=lambda row: row['error'])
                print(f"    largest error: {largest['error']:.1f} %, with a final amplitude of "
                      f"{largest['tool variation']:.1f} % in the tool and {largest['variation']:.1f} % in the reference")
                large = [row for row in unsettled if row['error'] > 1]
                if large:
                    ratio = [abs(row['tool variation'] / row['variation'] - 1) * 100 for row in large]
                    print(f'    {len(large)} not settled over 1 %: their final amplitude differs by {np.median(ratio):.2f} % '
                          f'in the median and {max(ratio):.2f} % at most')
                if worst is None or largest['error'] > worst['error']:
                    worst = largest
        if args.plot and worst:
            plot_case(worst, args.plot)

    wrong = sum(r['stable'] != is_stable(c, c['pGain']) for c, r in zip(cases, results['phase-margin-response']))
    print(f'Stability shown by phase-margin-response: {wrong} wrong of {len(cases)}')
    changes = [missing_critical_gains(c, r['critical'])
               for c, r in zip(cases, results['nyquist-stability']) if not c['delay']]
    print(f'Critical gains of nyquist-stability: {sum(m for _, m in changes)} missing of {sum(n for n, _ in changes)}')


if __name__ == '__main__':
    main()

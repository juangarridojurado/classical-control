# Tests

## Regression

The regression tests check that a change in the source code does not change what the tools do.

```
pip install playwright pillow            # Google Chrome must be installed (or set CHROME=/path/to/chrome)
python3 tests/regression.py record       # before the change: store the current behaviour
python3 src/build_all.py                 # after the change: rebuild the tools
python3 tests/regression.py check        # compare with the stored behaviour
```

`--tool root-locus` tests only one tool. A complete run takes about half an hour.

- `regression.py` opens each tool at desktop and phone sizes and exercises every example, control, drag
  (mouse and touch), share link and language. After each step it stores the texts, the state of the
  controls and every drawing operation of the plots, plus some screenshots.
- `instrument.js` makes the pages repeatable (fake clock, seeded random numbers) and records the drawings.
- `reference/` is not in the repository: it is large and can be recorded again from any version.

Web fonts are blocked, so the results do not depend on the network.

Regression shows that the behaviour has not changed, not that it is correct. Correctness is checked by the tests below.

## Accuracy

The accuracy test checks the closed-loop calculations of the tools with random processes.

```
pip install playwright numpy             # it also needs Google Chrome and a C compiler
python3 tests/accuracy.py                # 420 processes, always the same ones; a few minutes
python3 tests/accuracy.py --convergence  # also repeats the reference with half the steps
python3 tests/accuracy.py --plot FILE    # also draws the case with the largest error (it needs matplotlib)
```

- `accuracy.py` generates the processes and controllers, with very demanding cases (resonant, unstable, saturated or
  close to the stability limit), and compares the responses, the stability and the critical gains of the tools with
  independent calculations. `--seed` changes the processes and `--html` tests another version of the tools.
- `reference.c` is the reference simulation: a different method, with 1.5 million steps in each response.

**Cases.** There are 60 processes of each of seven families: lags, dominant dead time, resonant, with integrator,
unstable, non-minimum phase and with a zero. The order goes from 1 to 4, the main time constant from 0.1 to 100, the
static gain from 0.2 to 5 (negative in some of them), the damping ratio of the resonant ones from 0.03 to 0.5 and the dead
time up to 6 times the main time constant (165 processes have dead time). The gain of the controller is between 10 % and
90 % of the one that takes the loop with a P controller to the stability limit. All the ranges are in `random_process` and
`random_case`.

**Methods.** The tools simulate the loop with a second-order method (`src/shared/js/loop.js`). The reference integrates
the process with a 4th-order Runge-Kutta method, with constant input in each step, and the controller with a first-order
method. They share no code.

**Error.** Largest difference between both curves, in % of the set-point step. The responses that exceed five set-point
steps are considered divergent and are not compared: 38, 50 and 52 of 420. A response has settled if the reference varies
less than 20 % of the step in the last 15 % of the simulation.

**Stability.** The reference does not observe the response. Without dead time it calculates the closed-loop poles; with
dead time it applies the Nyquist criterion to the exact delay, next to the imaginary axis.

**Results** (version 1.0.1, error in % of the step):

| Tool | Responses | Compared | Median | 95 % | Maximum | Over 1 % |
|---|---|---|---|---|---|---|
| `pid-response-explorer` | all | 382 | 0.007 | 0.49 | 9.2 | 8 |
| | settled | 303 | 0.005 | 0.10 | 5.9 | 1 |
| | not settled | 79 | 0.08 | 1.2 | 9.2 | 7 |
| `pid-antiwindup` | all | 370 | 0.009 | 3.3 | 92.9 | 31 |
| | settled | 269 | 0.005 | 0.16 | 5.4 | 2 |
| | not settled | 101 | 0.14 | 13.4 | 92.9 | 29 |
| `phase-margin-response` | all | 368 | 0.0007 | 0.016 | 0.74 | 0 |

The stability shown was correct in the 420 loops, and none of the 171 critical gains was missing.

**Largest errors.** Almost all of them are in loops that keep oscillating, where a small difference in the period accumulates
as a time shift. 25 of the 31 cases of `pid-antiwindup` over 1 % have the rate limit active. In the 29 of them that had not
settled, the final peak-to-peak amplitude differs from the reference by 0.1 % in the median and 2.8 % at most. In the worst
case, a limit cycle, it is 532 % of the step in the tool and 539 % in the reference, although the shifted curves differ by
up to 93 %:

![Worst case: reference and tool](worst_case.png)

**Other seeds.** The errors depend on the cases. With `--seed 991` the maximum of `pid-response-explorer` is 88 %, also in a
loop that has not settled: a resonant process almost at the stability limit whose OP saturates in each oscillation. Its final
amplitude is 116 % of the step in the tool and 241 % in the reference. With 16 times more steps the tool gives 232 %. The tool
does not use so many steps because the plots have to follow the pointer.

**Precision of the reference.** With half the steps, the reference changes by 0.002 % to 0.003 % in the median, 0.4 % in the
95th percentile and up to 8.0 % in `pid-response-explorer` and 4.7 % in `pid-antiwindup`, always in responses that had not
settled. In the worst case shown above it changes by 0.4 %, so that error is not due to the reference.

## Known values

```
python3 tests/known_values.py            # about 5 minutes; the exit code is 1 if some case fails
```

`known_values.py` checks more than 200 cases with results known from theory or calculated with numpy, in the conditions where a
numerical method is more likely to fail:

- multiple poles and zeros in `root-locus`, `bode-controller-design` and `laplace-3d-surface`;
- coefficients of very different sizes in `routh-stability`, also with 300 random systems with poles from 0.1 to 10 000;
- very fast processes in `pid-response-explorer`, `pid-antiwindup` and `phase-margin-response`: time to calculate them;
- crossover frequencies far from the poles, poles that move along the jω axis and the limit cases of the pendulum;
- processes with a negative gain, two unstable poles, poles on the jω axis, as many zeros as poles or a zero at the origin;
- expressions that must be accepted or rejected.

## Comparison with MATLAB

`matlab/matlab_reference.m` calculates 93 cases with the Control System Toolbox and Simulink, and
`matlab/matlab_results.mat` holds the results obtained with R2024a (Update 2) on 25 December 2026. They are mostly the
examples of 13 of the 15 tools (all except `frequency-response` and `laplace-3d-surface`).

| Cases (`id`) | Tools | Compared | Largest difference |
|---|---|---|---|
| `margen_*` (16) | `nyquist-stability`, `phase-margin-response`, `bode-controller-design` | crossover, phase margin, maximum sensitivity | 0.003 %, 0.004°, 0.03 % |
| `escalon_*` (13) | `s-plane-time-response`, `phase-margin-response`, `root-locus` | step responses | 0.0001 of a final value of 1 |
| `rl_*`, `routh_*` (12) | `root-locus`, `routh-stability` | closed-loop poles, breakaway points, critical gains | none in the figures shown |
| `eval_*` (5) | `angle-magnitude-conditions` | magnitude and angle | none in the figures shown |
| `error_*` (3) | `steady-state-error` | steady-state errors | none in the figures shown |
| `deposito_*`, `pendulo_*` (7) | `nonlinear-vs-linearized` | responses of both models | 2.4 mm, 0.08° |
| `pid_*`, `windup_*`, `sintonia_*` (26) | `pid-response-explorer`, `pid-antiwindup`, `pid-tuning-rules` | controlled variable | 0.07 percentage points |
| `Ms_*` (8) | `pid-tuning-rules` | maximum sensitivity | 0.03 % |
| `conico_*` (3) | `pid-loop-simulator` | level of the conical tank | 0.24 percentage points |

The real-time simulator works with a sampled controller, hence its larger difference.

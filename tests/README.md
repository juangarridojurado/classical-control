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

## Accuracy

The accuracy test checks the closed-loop calculations of the tools with random processes.

```
pip install playwright numpy             # it also needs Google Chrome and a C compiler
python3 tests/accuracy.py                # 420 processes, always the same ones; a few minutes
```

- `accuracy.py` generates the processes and controllers, with very demanding cases (resonant, unstable, saturated or
  close to the stability limit), and compares the responses, the stability and the critical gains of the tools with
  independent calculations. `--seed` changes the processes and `--html` tests another version of the tools.
- `reference.c` is the reference simulation: a different method, with 1.5 million steps in each response.

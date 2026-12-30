# Guide for developers

## How it works

Each tool is published as one self-contained HTML file in the root of the repository. **Do not edit those files**: they are generated from `src/`. To change a tool, edit its sources and build it:

```
python3 src/build_all.py               # all the tools
python3 src/build_all.py root-locus    # only one
```

The build script only needs Python 3. The tools are plain HTML, CSS and JavaScript, without frameworks.

## Structure of `src/`

| Path | Content |
|---|---|
| `build_all.py` | List of tools; builds them |
| `page.py` | Puts together one HTML page: styles, texts, scripts, language buttons, help and share panels, footer |
| `diagrams.py` | Block diagrams of the help panels (SVG) |
| `references.py` | Books and chapters of the «Further reading» of each help panel |
| `tools/<name>/page.html` | Content of the page (header and main) |
| `tools/<name>/style.css` | Styles of the tool, including the order of the blocks on phones |
| `tools/<name>/script.js` | Code of the tool |
| `tools/<name>/texts/*.json` | Texts of the tool in Spanish, English and Chinese |
| `tools/portal/` | The portal (`index.html`) |
| `shared/js/` | Library shared by the tools |
| `shared/css/`, `shared/images/`, `shared/fonts/` | Common styles, logos, icons and font |
| `shared/texts/*.json` | Texts shared by all the tools |

## Shared library

The first line of each `script.js` lists the files of `shared/js/` that it uses, and the build script inserts them there:

```js
/* @include dom examples format canvas polynomial transfer-function plant */
```

A file must be listed after those it needs.

| File | Content |
|---|---|
| `dom` | `$()`, colours of the theme, redraw on resize |
| `examples` | Example buttons and groups of buttons |
| `format` | Numbers as text |
| `canvas` | Canvas preparation, rounded steps for the axes |
| `pointer` | Pointer position; page scrolling and dragging on touch screens |
| `random` | Repeatable random numbers |
| `polynomial`, `complex` | Polynomials and their roots, complex numbers |
| `transfer-function` | Parser of expressions in *s* |
| `plant` | Simulation of a transfer function |
| `jw-axis` | Gains with a closed-loop pole on the jω axis |
| `loop` | Closed-loop simulation with dead time, accurate with few steps |
| `unstable` | Time window and axis of the response of an unstable loop |
| `process` | Gain sign and time scales of a process |
| `time-plot` | Axes and curves of a time plot |
| `specs` | Panel of linked specifications |

`i18n`, `limits`, `help`, `share`, `stats` and `qrlib` are added to the pages by `page.py`, and `formula`, which shows as a fraction the transfer function typed in a box, to those with a box `gin`, `cg` or `cin`. `qrlib.min.js` is the minified version of `qrlib.js`.

## Numerical methods

The calculations use double precision (about 16 digits). The tests include processes of up to order 7.

| Calculation | Method | Tolerances | Limits |
|---|---|---|---|
| Roots of a polynomial (`polynomial.js`) | Durand–Kerner, up to 800 iterations. Close roots are joined as a multiple root, refined with Newton's method on a derivative | Roots are only joined if the resulting polynomial equals the original one within 1e-11 (relative). A real part or an imaginary part that is only rounding error is set to zero | Six or more equal roots, or five with another one closer than 10 %, may be shown as close but different roots |
| Closed-loop stability without dead time | Closed-loop poles | A pole is on the jω axis if its real part is below 1e-9 of its modulus | Loops whose characteristic polynomial loses degree, such as (s+2)/(s+1) with K = −1, are not reported as improper |
| Routh array | Elements as rational functions of K, or of ε in the special cases | An element is zero if its two terms cancel within 1e-9 (relative) | The verdict is always that of the poles |
| Range of K for stability (`jw-axis.js`) | Gains with a pole at 0, at infinity or at ±jω, from the roots of a polynomial in ω²; stability is checked between them | A limit is shown as a fraction if they agree within 1e-9 | |
| Crossover frequencies and margins | Change of sign in a logarithmic grid (700 to 1,200 points), refined by bisection or interpolation. The grid is extended by decades if the crossover is out of it. The phase of the dead time is added exactly | | A curve that touches the unit circle or the negative real axis without crossing it is not detected. If there are as many zeros as poles the grid is not extended, and a crossover far from the poles and zeros may be missed |
| Encirclements of −1 (`nyquist-stability`) | Change of angle along the contour, divided while it is large; the contour goes from 1e-4 of the slowest pole or zero to 1e4 times the fastest one | | With extreme gains a pole may be outside the contour. The page compares the result with the closed-loop poles and shows ✗ if they differ. With dead time the comparison uses a Padé approximation, and it is not shown where it is not valid |
| Closed-loop stability with dead time (`phase-margin-response`) | Nyquist criterion with the exact dead time | | |
| Closed-loop response (`loop.js`) | Second-order method with the exact dead time; the process is integrated with fourth-order Runge–Kutta, or with the matrix exponential if a pole is much faster than the step | At most 120,000 steps in the PID tools | Loops with a crossover faster than the step show a warning. See the errors in [tests/README.md](tests/README.md) |
| Transfer function typed by the user (`transfer-function.js`) | Recursive parser; the result is one quotient of polynomials | Coefficients below 1e-14 that would give a root above 1e7 or below 1e-7 are taken as rounding errors | Processes with time constants of about 1e-8 s may lose an order: use other time units. The asymptotic Bode plot is wrong if the first coefficient is below 1e-14, as in (s+0.001)^5 |

## Conventions

- Each tool keeps its data in the object `state`, described at the beginning of its script, and has a function (`draw` or `update`) that shows everything again from it.
- **Do not change the names of the HTML files or the `id` of the controls.** The links and QR codes of the Share button use them, and those already shared would stop working.
- On a touch screen, the page must keep scrolling when the finger moves over a plot, unless it starts on something that can be dragged (`keepScrollUnless`).
- Colours are defined as `light-dark(light, dark)` in `:root` rules; the build script translates them for old browsers. Avoid very recent JavaScript or CSS features: the tools must work on old computers (Chrome 109 on Windows 7).

## Texts and languages

The elements with `data-i18n="key"` are filled with the text of that key; `data-i18n-title` and `data-i18n-aria` do the same with the tooltip and the accessible name. In the code, use `tr('key')`. The key `help` contains the help panel: `purpose`, `steps` and `tasks`. The build fails if a text is missing in some language.

To add a language: add its code to `LANGS` and its button to `LANG_BUTTONS` in `page.py`, its flag to `shared/images/`, its labels to `diagrams.py`, and one `<code>.json` file in `shared/texts/` and in each `texts/` folder.

## Adding a tool

1. Create `src/tools/<name>/` with the same files as another tool (`steady-state-error` is the simplest one).
2. Add its name to `TOOLS` in `build_all.py`, with its block diagram if it has one.
3. Add it to `SECTIONS` in `src/tools/portal/script.js`, and its title (`<name>_t`) and description (`<name>_d`) to the texts of the portal.
4. Build, and add it to the table of the README.

## Tests

`tests/` checks that a change in the code does not change what the tools do, and the accuracy of the calculations. See [tests/README.md](tests/README.md).

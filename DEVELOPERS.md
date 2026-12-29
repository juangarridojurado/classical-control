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
| `loop` | Closed-loop simulation with dead time, accurate with few steps |
| `unstable` | Time window and axis of the response of an unstable loop |
| `process` | Gain sign and time scales of a process |
| `time-plot` | Axes and curves of a time plot |
| `specs` | Panel of linked specifications |

`i18n`, `limits`, `help`, `share`, `stats` and `qrlib` are added to the pages by `page.py`, and `formula`, which shows as a fraction the transfer function typed in a box, to those with a box `gin`, `cg` or `cin`. `qrlib.min.js` is the minified version of `qrlib.js`.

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

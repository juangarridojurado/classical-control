# UCOntrol: interactive web tools for classical control education

**UCOntrol** is a collection of 15 interactive web tools for teaching and learning classical control engineering: PID control, system modelling, time response, frequency response and root locus. Change a parameter and see at once what happens.

**Open the tools:** https://juangarridojurado.github.io/classical-control/

- Available in **Spanish, English and Chinese**. They open in the language of the browser, or in English if it is another one.
- Each tool has a **«?»** help button with its purpose, how to use it and suggested exercises.
- **Share** button: generates a link and a QR code that reopen the tool with the same settings.
- Each tool is a single, self-contained HTML file: it works offline and on phones, with no installation, server or external dependency.

## Tools

| Topic | Tool |
|---|---|
| PID controllers | [Real-time PID loop](pid-loop-simulator.html) · [PID loop response](pid-response-explorer.html) · [Windup and anti-windup](pid-antiwindup.html) · [Identification and tuning rules](pid-tuning-rules.html) |
| System modelling | [3D surface of \|G(s)\|](laplace-3d-surface.html) · [Nonlinear versus linearized model](nonlinear-vs-linearized.html) |
| Time response of linear systems | [s-plane and time response](s-plane-time-response.html) · [Routh–Hurwitz stability](routh-stability.html) · [Steady-state error](steady-state-error.html) |
| Frequency response | [Frequency response](frequency-response.html) · [Nyquist stability](nyquist-stability.html) · [Phase margin and time response](phase-margin-response.html) · [Controller design on the Bode plot](bode-controller-design.html) |
| Root locus | [Magnitude and angle conditions](angle-magnitude-conditions.html) · [Root locus](root-locus.html) |

## Use without connection

Each tool is a single HTML file with everything it needs. Download the file of the tool, open it with any browser and it works, without installation or connection. To have the whole collection with its portal, keep `index.html` and the 15 HTML files in the same folder; the `src` folder is not needed. (The links and QR codes of the Share button only work for other people from the website.)

## Repository structure

- `*.html` (root): the ready-to-use tools; `index.html` is the portal.
- `src/`: sources of the tools and build script.
- `tests/`: regression and accuracy tests.
- `EXAMPLES.md`: links to the examples of the article.

The HTML files are generated from `src/`. To rebuild them (Python 3, standard library only):

```
python3 src/build_all.py
```

See [DEVELOPERS.md](DEVELOPERS.md) for the structure of the code and how to add a tool or a language.

## Usage statistics

The website counts visits with [GoatCounter](https://www.goatcounter.com), without cookies: [public statistics](https://ucontrol.goatcounter.com). The downloaded files do not send anything.

## How to cite

If you use these tools in your teaching or research, please cite them. GitHub shows the citation under **«Cite this repository»** (file `CITATION.cff`):

> Garrido Jurado, J. (2027). UCOntrol: interactive web tools for classical control education (Version 1.0.1) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25592994

This DOI always leads to the latest version; each version also has its own DOI in [Zenodo](https://doi.org/10.5281/zenodo.25592994).

## Author

Juan Garrido Jurado ([ORCID 0000-0001-5122-4803](https://orcid.org/0000-0001-5122-4803)), Universidad de Córdoba, Spain.

## License

The code is released under the [MIT License](LICENSE.txt).

The QR code generator embedded in the tools is by Kazuhiko Arase (MIT License). The embedded [Geist](https://github.com/vercel/geist-font) font is distributed under the SIL Open Font License 1.1 (`src/shared/fonts/OFL.txt`). The Universidad de Córdoba and GID54-UCO logos are the property of their owners and are not covered by the MIT License.

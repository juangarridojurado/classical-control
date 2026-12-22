# UCOntrol: interactive tools for classical control education

**UCOntrol** is a collection of 15 interactive web tools for teaching and learning classical control engineering: PID control, system modelling, time response, frequency response and root locus. Change a parameter and see at once what happens.

**Open the tools:** https://juangarridojurado.github.io/classical-control/

- Available in **Spanish, English and Chinese**.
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

## Repository structure

- `*.html` (root): the ready-to-use tools; `index.html` is the portal.
- `src/`: source files and build scripts. `common.py` adds the shared interface (languages, help panel, share button, block diagrams); each folder holds one tool.

To rebuild all the tools (Python 3, standard library only):

```
python3 src/build_all.py
```

## How to cite

If you use these tools in your teaching or research, please cite them. GitHub shows the citation under **«Cite this repository»** (file `CITATION.cff`).

## Author

Juan Garrido Jurado ([ORCID 0000-0001-5122-4803](https://orcid.org/0000-0001-5122-4803)), Universidad de Córdoba, Spain.

## License

The code is released under the [MIT License](LICENSE).

The QR code generator embedded in the tools is by Kazuhiko Arase (MIT License). The Universidad de Córdoba and GID54-UCO logos are the property of their owners and are not covered by the MIT License.

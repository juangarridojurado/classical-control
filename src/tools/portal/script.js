const byId = id => document.getElementById(id);

/**
 * Sections of the page and their tools. The texts are in texts/*.json: <tool>_t (title) and <tool>_d (description).
 */
const SECTIONS = [
  ['s1', ['pid-loop-simulator', 'pid-response-explorer', 'pid-antiwindup', 'pid-tuning-rules']],
  ['s2', ['laplace-3d-surface', 'nonlinear-vs-linearized']],
  ['s3', ['s-plane-time-response', 'routh-stability', 'steady-state-error']],
  ['s4', ['frequency-response', 'nyquist-stability', 'phase-margin-response', 'bode-controller-design']],
  ['s5', ['angle-magnitude-conditions', 'root-locus']]
];

/** Write the sections in the current language. */
function render() {
  byId('m').innerHTML = SECTIONS.map(
    ([k, fs]) =>
      `<section><h2>${tr(k)}</h2><div class="grid">${fs.map(f => `<a class="card" href="${f}.html"><b>${tr(f + '_t')}</b><span>${tr(f + '_d')}</span></a>`).join('')}</div></section>`
  ).join('');
}

const BIBTEX = `@software{garrido_ucontrol,
  author    = {Garrido Jurado, Juan},
  title     = {{UCOntrol}: interactive web tools for classical control education},
  year      = {2027},
  version   = {1.0.1},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.25592994}
}`;

/** Copy a text and say so in the button for a moment. */
function copyText(text, button) {
  const done = () => {
    button.textContent = tr('ctOk');
    setTimeout(() => (button.textContent = tr(button.id)), 1500);
  };
  const oldWay = () => {                               // pages opened from a file or without https
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    if (document.execCommand('copy')) done();
    area.remove();
  };
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, oldWay);
  else oldWay();
}
byId('ctC').addEventListener('click', e => copyText(byId('ref').textContent, e.currentTarget));
byId('ctB').addEventListener('click', e => copyText(BIBTEX, e.currentTarget));

window.onLang = render;
applyI18n();
render();
